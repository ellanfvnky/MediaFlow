'use strict'

/**
 * Base Abstraction Layer untuk AI Stem Separation Engine.
 * Engine lain di masa depan harus extend class ini.
 */
class StemSeparatorEngine {
  constructor(engineId, options = {}) {
    this.engineId = engineId
    this.options = options
  }

  /**
   * Cek apakah engine sudah terinstall (contoh: apakah python portable dan audio-separator tersedia)
   * @returns {Promise<boolean>}
   */
  async isInstalled() {
    throw new Error('Not implemented')
  }

  /**
   * Install/Setup engine jika belum terinstall (download python, dependencies, dll)
   * @param {function(string, number)} onProgress callback(stage, percent)
   * @returns {Promise<void>}
   */
  async install(onProgress) {
    throw new Error('Not implemented')
  }

  /**
   * Mengecek apakah CUDA/GPU didukung oleh hardware & OS.
   * @returns {Promise<{ available: boolean, deviceName?: string, vram?: number }>}
   */
  async detectGPU() {
    throw new Error('Not implemented')
  }

  /**
   * Lakukan preflight test (apakah model ada, apakah memory cukup, format valid)
   * @param {string} inputPath 
   * @param {object} modelInfo 
   * @returns {Promise<boolean>}
   */
  async preflight(inputPath, modelInfo) {
    throw new Error('Not implemented')
  }

  /**
   * Mulai proses separation.
   * @param {string} inputPath Path file sumber
   * @param {string} outputDir Direktori target sementara/akhir
   * @param {object} modelInfo Informasi model dari registry
   * @param {function(object)} onProgress Callback progress: { stage, percent, eta }
   * @returns {Promise<{ vocalsPath: string, instrumentalPath: string }>}
   */
  async separate(inputPath, outputDir, modelInfo, onProgress) {
    throw new Error('Not implemented')
  }

  /**
   * Hentikan secara paksa (Cancel). Harus mematikan child process (process tree kill).
   * @returns {Promise<void>}
   */
  async cancel() {
    throw new Error('Not implemented')
  }
}

module.exports = StemSeparatorEngine
