'use strict'

/**
 * Safe IPC sender — guard against destroyed renderer
 */
function safeSend(sender, channel, payload) {
  try {
    if (sender && !sender.isDestroyed()) sender.send(channel, payload)
  } catch (_) {}
}

module.exports = { safeSend }
