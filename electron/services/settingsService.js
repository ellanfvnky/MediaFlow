'use strict'

const fs = require('fs')
const { SETTINGS_FILE } = require('../constants/paths')

function readSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE))
      return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'))
  } catch (_) {}
  return {}
}

function writeSettings(s) {
  try { fs.writeFileSync(SETTINGS_FILE, JSON.stringify(s, null, 2), 'utf8') } catch (_) {}
}

module.exports = { readSettings, writeSettings }
