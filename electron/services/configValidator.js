'use strict';
/**
 * configValidator.js
 * Validates the shape and types of a remote config object.
 */

const REQUIRED = {
  disableDownloads: 'boolean',
  minVersion:       'string',
};

/**
 * @param {unknown} config
 * @returns {{ valid: boolean, error?: string }}
 */
function validateConfig(config) {
  if (typeof config !== 'object' || config === null || Array.isArray(config)) {
    return { valid: false, error: 'Config must be a plain object' };
  }

  for (const [key, type] of Object.entries(REQUIRED)) {
    if (!(key in config)) {
      return { valid: false, error: `Missing required key: "${key}"` };
    }
    // eslint-disable-next-line valid-typeof
    if (typeof config[key] !== type) {
      return { valid: false, error: `Key "${key}" must be ${type}, got ${typeof config[key]}` };
    }
  }

  // Validate minVersion format
  if (!/^\d+\.\d+\.\d+/.test(config.minVersion)) {
    return { valid: false, error: 'minVersion must follow semver (e.g. "1.0.0")' };
  }

  // Validate maintenance: boleh boolean atau object { enabled, message, returnTime }
  if (!('maintenance' in config)) {
    return { valid: false, error: 'Missing required key: "maintenance"' };
  }
  const m = config.maintenance;
  if (typeof m !== 'boolean' && (typeof m !== 'object' || m === null || Array.isArray(m))) {
    return { valid: false, error: 'Key "maintenance" must be boolean or object' };
  }

  return { valid: true };
}

module.exports = { validateConfig };