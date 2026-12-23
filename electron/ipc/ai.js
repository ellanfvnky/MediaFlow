'use strict'

const { ipcMain, dialog } = require('electron')
const aiService = require('../ai/aiService')
const { getMainWindow } = require('../windows/createWindow')

ipcMain.handle('ai:get-engine-status', async (_, modelId) => {
  return await aiService.getEngineStatus(modelId)
})

ipcMain.handle('ai:install-engine', async () => {
  return await aiService.installEngine()
})

ipcMain.handle('ai:download-model', async (_, modelId) => {
  return await aiService.downloadModel(modelId)
})

ipcMain.handle('ai:get-hardware-info', async () => {
  return await aiService.getHardwareInfo()
})

ipcMain.handle('ai:get-models', () => {
  return aiService.getAvailableModels()
})

ipcMain.handle('ai:get-queue', () => {
  return aiService.getQueue()
})

ipcMain.handle('ai:add-job', (_, jobData) => {
  return aiService.addJob(jobData)
})

ipcMain.handle('ai:cancel-job', (_, jobId) => {
  aiService.cancelJob(jobId)
  return true
})

ipcMain.handle('ai:remove-job', (_, jobId) => {
  aiService.removeJob(jobId)
  return true
})

ipcMain.handle('ai:save-stem', async (_, tempPath, destDir, newFilename) => {
  return await aiService.saveStem(tempPath, destDir, newFilename)
})

const fs = require('fs')
ipcMain.handle('ai:read-audio', async (_, filepath) => {
  return fs.readFileSync(filepath)
})

const { getAudioPeaks } = require('../services/ffmpegService')
ipcMain.handle('ai:get-audio-peaks', async (_, filepath) => {
  return await getAudioPeaks(filepath, 2000) // 2000 peaks for true UVR-style smooth waveform
})

ipcMain.handle('ai:get-audio-server-port', () => {
  return global.audioServerPort || 0
})

// Buka dialog untuk pilih audio file
ipcMain.handle('ai:choose-audio-files', async () => {
  const result = await dialog.showOpenDialog(getMainWindow(), {
    title: 'Select Audio Files for AI Separation',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Audio Files', extensions: ['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  })
  return result.canceled ? [] : result.filePaths
})
