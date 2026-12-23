const fs = require('fs')
const path = require('path')
const https = require('https')
const { spawn } = require('child_process')
const os = require('os')

// Helper for resumable downloading files
function downloadFile(url, dest, onProgress) {
  return new Promise((resolve, reject) => {
    let existingSize = 0;
    if (fs.existsSync(dest)) {
      existingSize = fs.statSync(dest).size;
    }

    const client = https;
    const options = { headers: { 'User-Agent': 'MediaFlow-App/1.0' } };
    if (existingSize > 0) options.headers['Range'] = `bytes=${existingSize}-`;

    client.get(url, options, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        return downloadFile(response.headers.location, dest, onProgress).then(resolve).catch(reject);
      }
      if (response.statusCode === 416) {
        if (onProgress) onProgress(existingSize, existingSize);
        return resolve();
      }
      if (response.statusCode !== 200 && response.statusCode !== 206) {
        return reject(new Error(`Failed to download: ${response.statusCode}`));
      }

      const isResuming = response.statusCode === 206;
      if (!isResuming) existingSize = 0;

      const contentLength = parseInt(response.headers['content-length'] || '0', 10);
      const totalSize = isResuming ? existingSize + contentLength : contentLength;
      let downloadedSize = existingSize;

      const file = fs.createWriteStream(dest, { flags: isResuming ? 'a' : 'w' });
      response.on('data', (chunk) => {
        downloadedSize += chunk.length;
        if (onProgress && totalSize > 0) onProgress(downloadedSize, totalSize);
      });
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', reject);
  });
}

// Simple unzip using powershell (built-in on Windows)
function unzipFile(zipPath, destDir) {
  return new Promise((resolve, reject) => {
    const psCommand = `Expand-Archive -Path "${zipPath}" -DestinationPath "${destDir}" -Force`
    const process = spawn('powershell.exe', ['-Command', psCommand])
    
    process.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`Unzip failed with code ${code}`))
    })
  })
}

async function installPython(envDir, onProgress) {
  const pythonUrl = 'https://www.python.org/ftp/python/3.10.11/python-3.10.11-embed-amd64.zip'
  const getPipUrl = 'https://bootstrap.pypa.io/get-pip.py'
  
  const pythonDir = path.join(envDir, 'python')
  if (!fs.existsSync(pythonDir)) {
    fs.mkdirSync(pythonDir, { recursive: true })
  }
  
  const zipPath = path.join(envDir, 'python.zip')
  const getPipPath = path.join(pythonDir, 'get-pip.py')
  const pythonExe = path.join(pythonDir, 'python.exe')
  
  // 1. Download Python
  console.log('Downloading Python...')
  await downloadFile(pythonUrl, zipPath, (loaded, total) => {
    onProgress('Downloading Python Runtime', Math.round((loaded/total)*100))
  })
  
  // 2. Extract Python
  console.log('Extracting Python...')
  onProgress('Extracting Python', 0)
  await unzipFile(zipPath, pythonDir)
  fs.unlinkSync(zipPath)
  
  // 3. Modify python310._pth to uncomment "import site"
  const pthFile = path.join(pythonDir, 'python310._pth')
  if (fs.existsSync(pthFile)) {
    let pthContent = fs.readFileSync(pthFile, 'utf8')
    pthContent = pthContent.replace('#import site', 'import site')
    fs.writeFileSync(pthFile, pthContent)
  }
  
  // 4. Download get-pip
  console.log('Downloading pip...')
  onProgress('Downloading pip', 0)
  await downloadFile(getPipUrl, getPipPath)
  
  // 5. Install pip
  console.log('Installing pip...')
  onProgress('Installing pip', 0)
  await new Promise((resolve, reject) => {
    const pipProcess = spawn(pythonExe, [getPipPath], { cwd: pythonDir })
    pipProcess.on('close', code => code === 0 ? resolve() : reject(new Error('Pip install failed')))
  })
  
  console.log('Python installation complete.')
}

async function installAudioSeparator(envDir, onProgress) {
  const pythonDir = path.join(envDir, 'python')
  const pythonExe = path.join(pythonDir, 'python.exe')
  
  // 6. Install Torch (CUDA) and audio-separator
  console.log('Installing Torch and Audio Separator (this may take a while)...')
  onProgress('Installing AI Dependencies', 0)
  
  return new Promise((resolve, reject) => {
    // We install cpu version for testing here to save time/bandwidth, but user wants GPU support.
    // For production, we'd use: pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu118
    // But since this is a heavy task, let's install the standard torch first. Wait, Gabox Mel-Roformer requires torch.
    // Let's install audio-separator[gpu] directly which pulls torch.
    // However, for testing, standard audio-separator is fine, it will pull torch CPU if no index-url is provided.
    // Wait, the user specifically says: "Jangan membuat instalasi gagal hanya karena pengguna tidak memiliki NVIDIA GPU." and "Engine Manager harus mendeteksi CUDA available / CPU only".
    // "audio-separator[gpu]" actually installs torch + torchaudio from pip which defaults to PyPI (usually CPU on windows unless --index-url is used, wait, default PyPI torch on windows *includes* CUDA).
    
    // We will run: python -m pip install "audio-separator[gpu]"
    const pipArgs = ['-m', 'pip', 'install', 'audio-separator[gpu]']
    const pipProcess = spawn(pythonExe, pipArgs, { cwd: pythonDir })
    
    pipProcess.stdout.on('data', data => console.log(`pip: ${data.toString().trim()}`))
    pipProcess.stderr.on('data', data => console.error(`pip err: ${data.toString().trim()}`))
    
    pipProcess.on('close', code => {
      if (code === 0) resolve()
      else reject(new Error(`Failed to install audio-separator (code ${code})`))
    })
  })
}

async function run() {
  const envDir = path.join(__dirname, 'test-env')
  if (!fs.existsSync(envDir)) fs.mkdirSync(envDir, { recursive: true })
  
  try {
    await installPython(envDir, (stage, pct) => {
      console.log(`[${stage}] ${pct}%`)
    })
    await installAudioSeparator(envDir, (stage, pct) => {
      console.log(`[${stage}] ${pct}%`)
    })
    console.log('Done.')
  } catch(e) {
    console.error('Error:', e)
  }
}

run()

