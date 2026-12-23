'use strict'

const fs = require('fs')
const { HISTORY_FILE } = require('../constants/paths')

function readHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      const entries = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'))
      // Only do existsSync for frontend display purposes. 
      // Do not write this back to avoid bloating JSON.
      return entries.map(e => {
        let isExisting = false
        if (e.filepath) {
          isExisting = fs.existsSync(e.filepath)
        } else if (e.type === 'AI_SEPARATION' && e.outputFiles) {
          // If it's an AI separation, check if at least one of the output files exists
          const vPath = e.outputFiles.vocalsPath
          const iPath = e.outputFiles.instrumentalPath
          isExisting = (vPath && fs.existsSync(vPath)) || (iPath && fs.existsSync(iPath))
        }
        return { ...e, exists: isExisting }
      })
    }
  } catch (_) {}
  return []
}

function writeHistory(entries) {
  try { fs.writeFileSync(HISTORY_FILE, JSON.stringify(entries, null, 2), 'utf8') } catch (_) {}
}

function addHistory(entry) {
  const entries = readHistory().map(e => {
    const clean = { ...e }
    delete clean.exists
    return clean
  })
  entries.unshift({ ...entry, timestamp: new Date().toISOString() })
  writeHistory(entries.slice(0, 200))  // keep latest 200
}

module.exports = { readHistory, writeHistory, addHistory }
