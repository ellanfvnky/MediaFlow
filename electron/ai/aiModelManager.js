'use strict'

const os = require('os')
const path = require('path')
const fs = require('fs')

/**
 * Mendapatkan base path untuk AI environment (%APPDATA%/MediaFlow/ai-env/)
 */
function getAiEnvDir() {
  const appData = process.env.APPDATA || (process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support') : path.join(os.homedir(), '.config'))
  const baseDir = path.join(appData, 'MediaFlow', 'ai-env')
  
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true })
  }
  return baseDir
}

function getModelsDir() {
  const modelsDir = path.join(getAiEnvDir(), 'models')
  if (!fs.existsSync(modelsDir)) {
    fs.mkdirSync(modelsDir, { recursive: true })
  }
  return modelsDir
}

function getTempDir() {
  const tempDir = path.join(getAiEnvDir(), 'temp')
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true })
  }
  return tempDir
}

module.exports = {
  getAiEnvDir,
  getModelsDir,
  getTempDir
}
