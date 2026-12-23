'use strict'

const AudioSeparatorEngine = require('./engines/AudioSeparatorEngine')
const { MODEL_REGISTRY } = require('./models/registry')

async function run() {
  const engine = new AudioSeparatorEngine()
  
  console.log('Checking if engine is installed...')
  const isInstalled = await engine.isInstalled()
  
  if (!isInstalled) {
    console.log('Engine not installed. Installing now...')
    try {
      await engine.install((stage, percent) => {
        if (percent === -1) {
          console.log(`[${stage}] - In Progress...`)
        } else {
          console.log(`[${stage}] ${percent}%`)
        }
      })
    } catch (e) {
      console.error('Install failed:', e)
      return
    }
  } else {
    console.log('Engine is already installed.')
  }

  console.log('Detecting GPU...')
  const gpu = await engine.detectGPU()
  console.log('GPU Status:', gpu)
  
  // To actually test inference, we need an MP3 file
  // but we won't run full inference here to save time unless requested.
  console.log('CLI Inference Test Scaffold Complete.')
}

run()
