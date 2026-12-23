'use strict';
/**
 * machineFingerprint.js
 * Creates a stable SHA-256 hash from hardware/OS characteristics.
 * Used by deviceAuth to identify developer machines.
 */

const os     = require('os');
const crypto = require('crypto');

function getMachineFingerprint() {
  const parts = [
    os.hostname(),
    os.userInfo().username,
    os.platform(),
    os.arch(),
    (os.cpus()[0] || {}).model || '',
    String(os.totalmem()),
  ];
  return crypto
    .createHash('sha256')
    .update(parts.join('||'))
    .digest('hex');
}

module.exports = { getMachineFingerprint };
