'use strict'

const { version: APP_VERSION } = require('../../package.json')
const NO_WINDOW   = process.platform === 'win32' ? { windowsHide: true } : {}

module.exports = { APP_VERSION, NO_WINDOW }