'use strict'

const StemSeparatorEngine = require('./StemSeparatorEngine')
const { spawn, exec } = require('child_process')
const path = require('path')
const fs = require('fs')
const https = require('https')
const { getAiEnvDir, getModelsDir } = require('../aiModelManager')

const PYTHON_URL = 'https://www.python.org/ftp/python/3.11.8/python-3.11.8-embed-amd64.zip'
const GET_PIP_URL = 'https://bootstrap.pypa.io/get-pip.py'

// Helper for downloading files (supports 301/302/303/307/308 redirects & atomic .tmp write)
function downloadFile(url, dest, onProgress, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 10) return reject(new Error(`Too many redirects for ${url}`))
    https.get(url, { headers: { 'User-Agent': 'MediaFlow/4.0' } }, (response) => {
      if ([301, 302, 303, 307, 308].includes(response.statusCode) && response.headers.location) {
        response.resume()
        const nextUrl = new URL(response.headers.location, url).href
        return downloadFile(nextUrl, dest, onProgress, redirects + 1).then(resolve).catch(reject)
      }
      if (response.statusCode !== 200) {
        response.resume()
        return reject(new Error(`Failed to download ${url}: ${response.statusCode}`))
      }
      const tmpDest = dest + '.tmp'
      const file = fs.createWriteStream(tmpDest)
      const totalSize = parseInt(response.headers['content-length'] || '0', 10)
      let downloadedSize = 0

      response.on('data', (chunk) => {
        downloadedSize += chunk.length
        if (onProgress && totalSize > 0) {
          onProgress(downloadedSize, totalSize)
        }
      })

      response.pipe(file)
      file.on('finish', () => {
        file.close(() => {
          try {
            if (fs.existsSync(dest)) fs.unlinkSync(dest)
            fs.renameSync(tmpDest, dest)
            resolve()
          } catch (e) {
            reject(e)
          }
        })
      })
      file.on('error', (err) => {
        fs.unlink(tmpDest, () => reject(err))
      })
    }).on('error', (err) => {
      reject(err)
    })
  })
}

function unzipFile(zipPath, destDir) {
  return new Promise((resolve, reject) => {
    const psCommand = `Expand-Archive -Path "${zipPath}" -DestinationPath "${destDir}" -Force`
    const process = spawn('powershell.exe', ['-Command', psCommand], { windowsHide: true })
    process.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`Unzip failed with code ${code}`))
    })
  })
}

class AudioSeparatorEngine extends StemSeparatorEngine {
  constructor() {
    super('audio-separator')
    this.envDir = getAiEnvDir()
    this.pythonDir = path.join(this.envDir, 'python')
    this.pythonExe = process.platform === 'win32' ? path.join(this.pythonDir, 'python.exe') : 'python3'
    this.modelsDir = getModelsDir()
    this.activeProcess = null
  }

  async getStatus() {
    let pythonInstalled = false
    let engineInstalled = false
    
    if (process.platform === 'win32') {
      pythonInstalled = fs.existsSync(this.pythonExe)
      if (pythonInstalled) {
        try {
          engineInstalled = await new Promise((resolve) => {
            const chk = spawn(this.pythonExe, ['-c', 'import audio_separator'], { windowsHide: true })
            chk.on('close', code => resolve(code === 0))
          })
        } catch (err) {
          engineInstalled = false
        }
      }
    }

    return {
      pythonInstalled,
      engineInstalled
    }
  }

  async checkHardware() {
    return new Promise((resolve) => {
      if (process.platform === 'win32') {
        const psCommand = `Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name`
        exec(`powershell.exe -Command "${psCommand}"`, { windowsHide: true }, (err, stdout) => {
          if (!err && stdout) {
            const gpus = stdout.trim().split('\n')
            const hasNvidia = gpus.some(g => g.toLowerCase().includes('nvidia'))
            resolve({ hasNvidia, gpus })
          } else {
            resolve({ hasNvidia: false, gpus: [] })
          }
        })
      } else {
        resolve({ hasNvidia: false, gpus: [] })
      }
    })
  }

  async install(onProgress) {
    if (!fs.existsSync(this.pythonDir)) {
      fs.mkdirSync(this.pythonDir, { recursive: true })
    }

    const hw = await this.checkHardware()
    const targetPackage = hw.hasNvidia ? 'audio-separator[gpu]' : 'audio-separator[cpu]'
    
    const status = await this.getStatus()

    if (!status.pythonInstalled) {
      // 1. Download Python
      onProgress('Downloading Python Runtime', 0)
      const zipPath = path.join(this.envDir, 'python.zip')
      await downloadFile(PYTHON_URL, zipPath, (loaded, total) => {
        onProgress('Downloading Python Runtime', Math.round((loaded/total)*100))
      })

      // 2. Extract Python
      onProgress('Extracting Python', 0)
      await unzipFile(zipPath, this.pythonDir)
      if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath)

      // 3. Fix _pth file
      const pthFile = path.join(this.pythonDir, 'python311._pth')
      if (fs.existsSync(pthFile)) {
        let pthContent = fs.readFileSync(pthFile, 'utf8')
        pthContent = pthContent.replace('#import site', 'import site')
        fs.writeFileSync(pthFile, pthContent)
      }

      // 4. Install PIP
      onProgress('Downloading Pip', 0)
      const getPipPath = path.join(this.pythonDir, 'get-pip.py')
      await downloadFile(GET_PIP_URL, getPipPath)
      
      onProgress('Installing Pip', 0)
      await new Promise((resolve, reject) => {
        const pipProc = spawn(this.pythonExe, [getPipPath], { cwd: this.pythonDir, windowsHide: true })
        pipProc.on('close', code => code === 0 ? resolve() : reject(new Error('Pip install failed')))
      })
    }

    // 5. Install PyTorch with CUDA support if applicable
    onProgress('Installing PyTorch', 0)
    await new Promise((resolve, reject) => {
      const torchArgs = ['-m', 'pip', 'install', 'torch', 'torchvision', 'torchaudio']
      if (hw.hasNvidia) {
        torchArgs.push('--index-url', 'https://download.pytorch.org/whl/cu118')
      }
      const torchProc = spawn(this.pythonExe, torchArgs, { cwd: this.pythonDir, windowsHide: true })
      
      let errorLog = ''
      torchProc.stderr.on('data', data => errorLog += data.toString())
      torchProc.on('close', code => {
        if (code === 0) resolve()
        else reject(new Error(`Failed to install PyTorch (code ${code}):\n${errorLog}`))
      })
    })

    // 6. Install Audio Separator
    onProgress('Installing AI Dependencies', 0)
    await new Promise((resolve, reject) => {
      const instProc = spawn(this.pythonExe, ['-m', 'pip', 'install', targetPackage], { cwd: this.pythonDir, windowsHide: true })
      let errorLog = ''
      instProc.stdout.on('data', data => {
        onProgress('Installing AI Dependencies (this takes a while)', -1)
      })
      instProc.stderr.on('data', data => errorLog += data.toString())
      instProc.on('close', code => {
        if (code === 0) resolve()
        else reject(new Error(`Failed to install dependencies (code ${code}): ${errorLog.slice(-500)}`))
      })
    })

    onProgress('AI Engine Ready', 100)
  }

  async detectGPU() {
    return new Promise((resolve) => {
      if (!fs.existsSync(this.pythonExe)) {
        return resolve({ available: false, deviceName: 'CPU', vram: 0 })
      }
      
      const script = `import json; import torch; avail=torch.cuda.is_available(); name=torch.cuda.get_device_name(0) if avail else "CPU"; vram=torch.cuda.get_device_properties(0).total_memory if avail else 0; print(json.dumps({"available":avail,"deviceName":name,"vram":vram}))`
      
      exec(`"${this.pythonExe}" -c '${script}'`, { encoding: 'utf-8', windowsHide: true }, (err, stdout) => {
        try {
          const res = JSON.parse(stdout.trim())
          resolve({ available: res.available, deviceName: res.deviceName, vram: res.vram })
        } catch(e) {
          // If the exec fails (e.g. quote issues on Windows), let's fallback to spawning python and sending stdin
          const proc = spawn(this.pythonExe, ['-c', script], { windowsHide: true })
          let out = ''
          proc.stdout.on('data', d => out += d.toString())
          proc.on('close', code => {
            try {
              const res = JSON.parse(out.trim())
              resolve({ available: res.available, deviceName: res.deviceName, vram: res.vram })
            } catch(err2) {
              resolve({ available: false, deviceName: 'CPU', vram: 0 })
            }
          })
        }
      })
    })
  }

  async downloadModel(modelInfo, onProgress) {
    if (modelInfo.customDownload) {
      const { ckptUrl, yamlUrl, yamlFilename } = modelInfo.customDownload
      fs.mkdirSync(this.modelsDir, { recursive: true })

      if (yamlUrl && yamlFilename) {
        const yamlDest = path.join(this.modelsDir, yamlFilename)
        if (!fs.existsSync(yamlDest)) {
          onProgress('Downloading Model Config...', 2)
          await downloadFile(yamlUrl, yamlDest)
        }
      }

      const ckptDest = path.join(this.modelsDir, modelInfo.filename)
      if (!fs.existsSync(ckptDest)) {
        onProgress(`Downloading ${modelInfo.name}...`, 5)
        await downloadFile(ckptUrl, ckptDest, (loaded, total) => {
          const pct = Math.min(99, Math.max(5, Math.round((loaded / total) * 100)))
          onProgress(`Downloading ${modelInfo.name}... (${pct}%)`, pct)
        })
      }

      onProgress('Model Ready', 100)
      return
    }

    return new Promise((resolve, reject) => {
      onProgress('Preparing Model Download', 0)
      
      const script = `
from audio_separator.separator import Separator
import sys

def main():
    try:
        print("INIT", flush=True)
        # Using a custom logger to intercept progress if needed, but for now we just load
        separator = Separator(model_file_dir=r"${this.modelsDir}")
        print("LOADING", flush=True)
        separator.load_model("${modelInfo.filename}")
        print("DONE", flush=True)
    except Exception as e:
        print("ERROR:", str(e), file=sys.stderr, flush=True)
        sys.exit(1)

if __name__ == '__main__':
    main()
`
      const scriptPath = path.join(this.envDir, 'download_model.py')
      fs.writeFileSync(scriptPath, script)

      const proc = spawn(this.pythonExe, [scriptPath], {
        cwd: this.envDir,
        env: { ...process.env, PATH: `${this.pythonDir};${process.env.PATH}` },
        windowsHide: true
      })

      proc.stdout.on('data', data => {
        const text = data.toString().trim()
        if (text === 'INIT') onProgress('Initializing Model Engine', 10)
        else if (text === 'LOADING') onProgress('Downloading Model (Please wait...)', 50)
      })

      let stderrOut = ''
      proc.stderr.on('data', data => {
        const text = data.toString()
        stderrOut += text
        // audio-separator might print tqdm progress here
        onProgress('Downloading Model...', -1)
      })

      proc.on('close', code => {
        if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath)
        if (code === 0) {
          onProgress('Model Ready', 100)
          resolve()
        } else {
          reject(new Error(`Failed to download model (code ${code}): ${stderrOut}`))
        }
      })
    })
  }

  async separate(inputPath, outputDir, modelInfo, outputFormat, onProgress) {
    return new Promise((resolve, reject) => {
      onProgress({ stage: 'preparing', percent: 0 })
      
      if (modelInfo.customDownload) {
        const runnerScript = `
import os, sys
from audio_separator.separator import Separator

model_dir, model_filename, yaml_filename, friendly_name, input_path, output_dir, output_format = sys.argv[1:8]

sep = Separator(
    model_file_dir=model_dir,
    output_dir=output_dir,
    output_format=output_format,
)
orig_dl = sep.download_model_files
def custom_dl(fn):
    if fn == model_filename:
        return (model_filename, "MDXC", friendly_name, os.path.join(model_dir, model_filename), yaml_filename)
    return orig_dl(fn)

sep.download_model_files = custom_dl
sep.load_model(model_filename=model_filename)
sep.separate(input_path)
`
        const runnerPath = path.join(this.envDir, 'run_custom_model.py')
        fs.writeFileSync(runnerPath, runnerScript)

        this.activeProcess = spawn(
          this.pythonExe,
          [
            runnerPath,
            this.modelsDir,
            modelInfo.filename,
            modelInfo.customDownload.yamlFilename,
            modelInfo.name,
            inputPath,
            outputDir,
            outputFormat
          ],
          {
            cwd: this.envDir,
            env: { ...process.env, PATH: `${this.pythonDir};${path.join(this.pythonDir, 'Scripts')};${process.env.PATH}` },
            windowsHide: true
          }
        )
      } else {
        const separatorExe = path.join(this.pythonDir, 'Scripts', 'audio-separator.exe')
        const args = [
          inputPath,
          '--model_filename', modelInfo.filename,
          '--output_dir', outputDir,
          '--output_format', outputFormat,
          '--model_file_dir', this.modelsDir
        ]

        this.activeProcess = spawn(separatorExe, args, {
          cwd: this.envDir,
          env: { ...process.env, PATH: `${this.pythonDir};${path.join(this.pythonDir, 'Scripts')};${process.env.PATH}` },
          windowsHide: true
        })
      }

      let errorLog = ''
      this.activeProcess.stderr.on('data', (data) => {
        const text = data.toString()
        errorLog += text
        // Pasing progress UI string
        // audio-separator usually shows tqdm: 53%|█████     |
        const match = text.match(/(\d+)%\|/)
        if (match) {
          const percent = parseInt(match[1], 10)
          onProgress({ stage: 'processing', percent })
        }
      })

      this.activeProcess.on('close', (code) => {
        this.activeProcess = null
        if (code === 0) {
          onProgress({ stage: 'completed', percent: 100 })
          // Try to locate the output files
          // By default, it uses format "{original_filename}_{stem}.{ext}"
          const ext = outputFormat.toLowerCase()
          const outFiles = fs.readdirSync(outputDir).filter(f => f.toLowerCase().endsWith(`.${ext}`))
          let vocalsFile = outFiles.find(f => /\((Vocals|Lead|Drums|Bass|Guitar|Piano|Wind|Crowd|Reverb|Echo|Noise|Male|Aspiration)\)/i.test(f))
            || outFiles.find(f => f.includes('Vocals'))
          let instFile = outFiles.find(f => /\((Instrumental|Backing|Other|No |Dry|Clean|Female)\)/i.test(f) && f !== vocalsFile)
            || outFiles.find(f => f.includes('Instrumental') && f !== vocalsFile)

          if (!vocalsFile && outFiles.length > 0) vocalsFile = outFiles[0]
          if (!instFile && outFiles.length > 1) instFile = outFiles.find(f => f !== vocalsFile) || null

          resolve({
            vocalsPath: vocalsFile ? path.join(outputDir, vocalsFile) : null,
            instrumentalPath: instFile ? path.join(outputDir, instFile) : null
          })
        } else {
          // Keep only the last 3 lines of the error log for the UI
          const lines = errorLog.split('\n').filter(l => l.trim().length > 0)
          const lastLines = lines.slice(-3).join(' | ')
          reject(new Error(`Exit ${code}: ${lastLines || 'Unknown error'}`))
        }
      })
    })
  }

  async cancel() {
    if (this.activeProcess) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', this.activeProcess.pid, '/f', '/t'], { windowsHide: true })
      } else {
        this.activeProcess.kill('SIGKILL')
      }
      this.activeProcess = null
    }
  }
}

module.exports = AudioSeparatorEngine

