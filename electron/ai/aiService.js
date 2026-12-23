'use strict'

const { getMainWindow } = require('../windows/createWindow')
const { addHistory } = require('../services/historyService')
const { readSettings } = require('../services/settingsService')
const { PUBLIC_DIR } = require('../constants/paths')
const { Notification } = require('electron')
const AudioSeparatorEngine = require('./engines/AudioSeparatorEngine')
const { getModelById, getModels } = require('./models/registry')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')

class AIService {
  constructor() {
    this.engine = new AudioSeparatorEngine()
    this.queue = []
    this.activeJobId = null
    this.isProcessing = false
  }

  async getEngineStatus(modelId = null) {
    const status = await this.engine.getStatus()
    
    let modelInstalled = false
    if (modelId) {
      const modelInfo = getModelById(modelId)
      if (modelInfo && modelInfo.filename) {
        const modelsDir = this.engine.modelsDir
        const hasCkpt = fs.existsSync(path.join(modelsDir, modelInfo.filename))
        const hasYaml = !modelInfo.customDownload?.yamlFilename || fs.existsSync(path.join(modelsDir, modelInfo.customDownload.yamlFilename))
        modelInstalled = hasCkpt && hasYaml
      }
    }

    return {
      ...status,
      modelInstalled
    }
  }

  async installEngine() {
    const win = getMainWindow()
    try {
      await this.engine.install((stage, percent) => {
        if (win) win.webContents.send('ai-engine-install-progress', { stage, percent })
      })
      if (win) win.webContents.send('ai-engine-install-completed')
      return { success: true }
    } catch (err) {
      if (win) win.webContents.send('ai-engine-install-failed', { error: err.message })
      return { success: false, error: err.message }
    }
  }

  async downloadModel(modelId) {
    const win = getMainWindow()
    try {
      console.log('downloadModel called with modelId:', modelId)
      this.isProcessing = true
      const modelInfo = getModelById(modelId)
      console.log('Found modelInfo:', modelInfo)
      if (!modelInfo) throw new Error(`Model not found in registry: ${modelId}`)
      
      await this.engine.downloadModel(modelInfo, (stage, percent) => {
        if (win) win.webContents.send('ai-model-install-progress', { stage, percent, modelId })
      })
      if (win) win.webContents.send('ai-model-install-completed', { modelId })
      return { success: true }
    } catch (err) {
      if (win) win.webContents.send('ai-model-install-failed', { error: err.message, modelId })
      return { success: false, error: err.message }
    } finally {
      this.isProcessing = false
      this.processNextJob()
    }
  }

  async getHardwareInfo() {
    return await this.engine.detectGPU()
  }

  getAvailableModels() {
    return getModels()
  }

  async addJob(jobData) {
    // === PREFLIGHT CHECKS ===
    const fs = require('fs')
    const os = require('os')
    
    // 1. File Size Check (Max 150MB)
    const stat = fs.statSync(jobData.inputPath)
    const fileSizeMB = stat.size / (1024 * 1024)
    if (fileSizeMB > 150) {
      throw new Error(`Ukuran file terlalu besar (${fileSizeMB.toFixed(1)} MB).\nMaksimal ukuran file yang diizinkan adalah 150 MB untuk mencegah komputer kehabisan memori.`)
    }

    // 2. Hardware Memory Check
    const hw = await this.getHardwareInfo()
    const freeRAM = os.freemem() / (1024 * 1024 * 1024) // in GB

    if (hw.available && hw.vram) {
      // GPU Mode: Check VRAM (Batas diturunkan jadi ~2GB)
      const vramGB = hw.vram / (1024 * 1024 * 1024)
      if (vramGB < 1.8) {
        throw new Error(`VRAM VGA kamu tidak mencukupi (${vramGB.toFixed(1)} GB).\nProses AI Separator membutuhkan minimal 2GB VRAM agar tidak crash.`)
      }
    } else {
      // CPU Mode: Check System RAM (Batas diturunkan jadi 2GB)
      if (freeRAM < 2) {
        throw new Error(`Sisa RAM komputer tidak mencukupi (${freeRAM.toFixed(1)} GB free).\nProses AI Separator Mode CPU membutuhkan sisa RAM kosong minimal 2GB agar tidak crash. Harap tutup beberapa aplikasi lain.`)
      }
    }
    // ========================

    const job = {
      id: crypto.randomUUID(),
      status: 'queued',
      progress: 0,
      stage: 'Waiting in queue',
      inputPath: jobData.inputPath,
      filename: path.basename(jobData.inputPath),
      outputDir: jobData.outputDir,
      modelId: jobData.modelId,
      outputFormat: jobData.outputFormat || 'MP3',
      createdAt: Date.now()
    }
    this.queue.push(job)
    this.broadcastQueueUpdate()
    this.processNextJob()
    return job.id
  }

  cancelJob(jobId) {
    const job = this.queue.find(j => j.id === jobId)
    if (!job) return

    if (job.status === 'processing') {
      this.engine.cancel()
      job.status = 'cancelled'
      job.stage = 'Cancelled'
      this.activeJobId = null
      this.isProcessing = false
      this.broadcastQueueUpdate()
      this.processNextJob()
    } else if (job.status === 'queued') {
      job.status = 'cancelled'
      job.stage = 'Cancelled'
      this.broadcastQueueUpdate()
    }
  }

  removeJob(jobId) {
    if (this.activeJobId === jobId) return // Cannot remove active
    this.queue = this.queue.filter(j => j.id !== jobId)
    this.broadcastQueueUpdate()
  }

  getQueue() {
    return this.queue
  }

  broadcastQueueUpdate() {
    const win = getMainWindow()
    if (win) {
      win.webContents.send('ai-queue-update', this.queue)
    }
  }

  async processNextJob() {
    if (this.isProcessing) return
    const nextJob = this.queue.find(j => j.status === 'queued')
    if (!nextJob) return

    this.isProcessing = true
    this.activeJobId = nextJob.id
    nextJob.status = 'processing'
    nextJob.stage = 'Preparing'
    this.broadcastQueueUpdate()

    const modelInfo = getModelById(nextJob.modelId)
    const startTime = Date.now()
    
    const { app } = require('electron')
    const tempDir = path.join(app.getPath('temp'), 'mediaflow-ai', nextJob.id)
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true })
    }

    try {
      const result = await this.engine.separate(
        nextJob.inputPath,
        tempDir,
        modelInfo,
        nextJob.outputFormat,
        ({ stage, percent }) => {
          nextJob.stage = stage
          nextJob.progress = percent
          this.broadcastQueueUpdate()
        }
      )

      nextJob.status = 'completed'
      nextJob.stage = 'Completed'
      nextJob.progress = 100
      nextJob.resultFiles = result

      // Add to history
      addHistory({
        type: 'AI_SEPARATION',
        jobId: nextJob.id,
        filename: nextJob.filename,
        modelId: nextJob.modelId,
        outputFormat: nextJob.outputFormat,
        engine: 'audio-separator',
        status: 'completed',
        outputFiles: result,
        createdAt: nextJob.createdAt,
        processingTimeMs: Date.now() - startTime
      })

      // Desktop notification
      const cfg = readSettings()
      if (cfg.notifications !== false && Notification.isSupported()) {
        new Notification({
          title: 'MediaFlow – Pemisahan AI Selesai',
          body: nextJob.filename,
          icon: path.join(PUBLIC_DIR, 'icon.ico'),
        }).show()
      }

    } catch (err) {
      if (nextJob.status !== 'cancelled') {
        nextJob.status = 'failed'
        nextJob.stage = 'Error'
        nextJob.error = err.message
        
        addHistory({
          type: 'AI_SEPARATION',
          jobId: nextJob.id,
          filename: nextJob.filename,
          status: 'failed',
          error: err.message,
          createdAt: nextJob.createdAt
        })
      }
    } finally {
      this.isProcessing = false
      this.activeJobId = null
      this.broadcastQueueUpdate()
      this.processNextJob()
    }
  }
  async saveStem(tempPath, destDir, newFilename) {
    try {
      if (!fs.existsSync(tempPath)) throw new Error(`Source file not found: ${tempPath}`)
      
      const os = require('os')
      const finalDestDir = destDir || path.join(os.homedir(), 'Downloads', 'MediaFlow')
      
      if (!fs.existsSync(finalDestDir)) {
        fs.mkdirSync(finalDestDir, { recursive: true })
      }
      
      const destPath = path.join(finalDestDir, newFilename || path.basename(tempPath))
      fs.copyFileSync(tempPath, destPath)
      return destPath
    } catch (err) {
      console.error('[saveStem] Error:', err)
      throw err
    }
  }
}

const aiService = new AIService()
module.exports = aiService

