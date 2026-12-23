'use strict'

const { ipcMain } = require('electron')
const { readHistory, writeHistory } = require('../services/historyService')

ipcMain.handle('get-history',   ()  => readHistory())
ipcMain.handle('clear-history', ()  => { writeHistory([]); return true })
