'use strict'
function cmp(a, b) {
  const pa = String(a).split('.').map(Number)
  const pb = String(b).split('.').map(Number)
  for (let i = 0; i < 3; i++) { const d = (pa[i]||0)-(pb[i]||0); if (d) return d }
  return 0
}

module.exports = {
  getAppVersion() { return require('electron').app.getVersion() },
  check(minVersion) {
    const current     = this.getAppVersion()
    const needsUpdate = cmp(current, minVersion) < 0
    return { current, minVersion, needsUpdate }
  },
}
