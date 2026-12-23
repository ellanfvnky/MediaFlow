'use strict'
const fs   = require('fs')
const path = require('path')

const CATEGORIES = ['SYSTEM','CONFIG','UPDATE','USER','DOWNLOAD','SECURITY','ERROR']
const MAX_LOGS   = 1000

class LoggerService {
  constructor() {
    this.logs      = []
    this.listeners = []
    this._logPath  = null
  }

  get logPath() {
    if (!this._logPath) {
      const { app } = require('electron')
      this._logPath = path.join(app.getPath('userData'), 'mediaflow-logs.json')
      this._load()
    }
    return this._logPath
  }

  _load() {
    try {
      if (fs.existsSync(this._logPath)) {
        const parsed = JSON.parse(fs.readFileSync(this._logPath, 'utf-8'))
        this.logs = Array.isArray(parsed) ? parsed : []
      }
    } catch { this.logs = [] }
  }

  _save() {
    try {
      fs.writeFileSync(this.logPath, JSON.stringify(this.logs.slice(-MAX_LOGS)), 'utf-8')
    } catch {}
  }

  log(category, message, extra = {}) {
    const cat   = CATEGORIES.includes(category) ? category : 'SYSTEM'
    const entry = {
      id:        `${Date.now()}-${Math.random().toString(36).slice(2,6)}`,
      time:      new Date().toLocaleTimeString('en-US', { hour12: false }),
      timestamp: Date.now(),
      cat, msg: message, ...extra,
    }
    this.logs.push(entry)
    if (this.logs.length > MAX_LOGS) this.logs = this.logs.slice(-MAX_LOGS)
    this._save()
    this.listeners.forEach(fn => { try { fn(entry) } catch {} })
    return entry
  }

  getLogs(filter = 'ALL') {
    const src = filter === 'ALL' ? [...this.logs] : this.logs.filter(l => l.cat === filter)
    return src.reverse()
  }

  clear() { this.logs = []; this._save() }

  addListener(fn) {
    this.listeners.push(fn)
    return () => { this.listeners = this.listeners.filter(l => l !== fn) }
  }
}

module.exports = new LoggerService()
