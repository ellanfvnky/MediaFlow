import React, { useState, useEffect, useCallback, useRef } from 'react'
import AIEngineStatus from '../components/ai/AIEngineStatus'
import AudioDropZone from '../components/ai/AudioDropZone'
import AIQueue from '../components/ai/AIQueue'
import ModelCategoryTree from '../components/ai/ModelCategoryTree'
import { Folder, ChevronDown, Lock } from 'lucide-react'
import { useI18n } from '../i18n/I18nContext'

function CustomSelect({ options, value, onChange, className = '' }) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const selectedOption = options.find(o => o.value === value)

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full min-w-[200px] bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-[#E5E7EB] text-[#1F1547] text-[13px] rounded-lg px-3 py-1.5 transition-colors focus:outline-none focus:border-[#7C3AED]"
      >
        <span className="truncate mr-4">{selectedOption?.label || 'Select...'}</span>
        <ChevronDown size={14} className={`text-[#9CA3AF] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-50 w-full min-w-[200px] right-0 mt-1 bg-white border border-[#E5E7EB] rounded-lg shadow-lg py-1 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-100">
          {options.map(opt => (
            <button
              key={opt.value}
              disabled={opt.disabled}
              onClick={() => {
                if (!opt.disabled) {
                  onChange(opt.value)
                  setIsOpen(false)
                }
              }}
              className={`w-full flex items-center justify-between text-left px-3 py-2 text-[13px] transition-colors ${
                opt.disabled 
                  ? 'opacity-60 cursor-not-allowed text-[#9CA3AF]' 
                  : opt.value === value 
                    ? 'text-[#7C3AED] font-medium bg-[#EEF2FF] hover:bg-[#EEF2FF]' 
                    : 'text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              <span>{opt.label}</span>
              {opt.disabled && <Lock size={12} className="text-[#9CA3AF]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function AISeparatorPage({ isTab }) {
  const { t } = useI18n()
  const [status, setStatus] = useState(null)
  const [hwInfo, setHwInfo] = useState(null)
  const [queue, setQueue] = useState([])
  const [installState, setInstallState] = useState({ isInstalling: false, stage: '', percent: 0 })
  const [justInstalledMsg, setJustInstalledMsg] = useState('')
  const installedTimerRef = useRef(null)
  const [outputDir, setOutputDir] = useState('')
  const [outputFormat, setOutputFormat] = useState(() => window.localStorage.getItem('mf_ai_format') || 'WAV')
  const [modelId, setModelId] = useState('')
  const [models, setModels] = useState([])

  // Load initial state
  useEffect(() => {
    let mounted = true
    const loadState = async () => {
      if (!window.api?.ai) return
      try {
        const mods = await window.api.ai.getModels()
        if (!mounted) return
        setModels(mods || [])
        
        let currentModelId = modelId
        if (!currentModelId && mods && mods.length > 0) {
          const DEFAULT_MODEL_VER = 'deux_v2'
          const savedVer = window.localStorage.getItem('mf_ai_model_ver')
          const saved = savedVer === DEFAULT_MODEL_VER ? window.localStorage.getItem('mf_ai_model') : null
          if (saved && mods.find(m => m.id === saved)) {
            currentModelId = saved
          } else {
            const deux = mods.find(m => m.id === 'vocal_mel_deux')
            const defaultModel = deux || mods.find(m => m.id === 'vocal_music_vocals')
            currentModelId = defaultModel ? defaultModel.id : mods[0].id
            if (deux) {
              window.localStorage.setItem('mf_ai_model_ver', DEFAULT_MODEL_VER)
              window.localStorage.setItem('mf_ai_model', currentModelId)
            }
          }
          setModelId(currentModelId)
        }

        // Fetch independent data in parallel without blocking each other
        window.api.ai.getEngineStatus(currentModelId).then(res => mounted && setStatus(res)).catch(console.error)
        window.api.ai.getHardwareInfo().then(res => mounted && setHwInfo(res)).catch(console.error)
        window.api.ai.getQueue().then(res => mounted && setQueue(res || [])).catch(console.error)
        const savedDir = window.localStorage.getItem('mf_dir_stems')
        if (savedDir) {
          if (mounted) setOutputDir(savedDir)
        } else {
          window.api.getDownloadsDir().then(res => {
            if (mounted && res) {
              const slash = res.includes('\\') ? '\\' : '/'
              setOutputDir(`${res}${slash}AI Stems`)
            }
          }).catch(console.error)
        }

      } catch (e) {
        console.error('Failed to load AI state:', e)
      }
    }
    loadState()

    return () => {
      mounted = false
    }
  }, [modelId])

  // Listeners
  useEffect(() => {
    if (!window.api?.ai) return

    const unsubQ = window.api.ai.onQueueUpdate((newQueue) => {
      setQueue(newQueue)
    })

    const unsubEngProg = window.api.ai.onEngineInstallProgress(({ stage, percent }) => {
      setInstallState({ isInstalling: true, stage, percent })
    })

    const unsubModProg = window.api.ai.onModelInstallProgress(({ stage, percent }) => {
      setInstallState({ isInstalling: true, stage, percent })
    })

    const unsubEngDone = window.api.ai.onEngineInstallCompleted(async () => {
      // Step 2: Download Model automatically
      setInstallState({ isInstalling: true, stage: 'Starting model download...', percent: 0 })
      await window.api.ai.downloadModel(modelId)
    })

    const showInstalledSuccess = (mId) => {
      const mod = models.find(m => m.id === mId)
      setJustInstalledMsg(`${mod?.name || 'AI Model'} downloaded and ready to use!`)
      if (installedTimerRef.current) clearTimeout(installedTimerRef.current)
      installedTimerRef.current = setTimeout(() => setJustInstalledMsg(''), 4500)
    }

    const unsubModDone = window.api.ai.onModelInstallCompleted(async () => {
      setInstallState({ isInstalling: true, stage: 'Model ready!', percent: 100 })
      const engStatus = await window.api.ai.getEngineStatus(modelId)
      setTimeout(() => {
        setInstallState({ isInstalling: false, stage: '', percent: 0 })
        setStatus(engStatus)
        showInstalledSuccess(modelId)
      }, 450)
    })

    const unsubEngFail = window.api.ai.onEngineInstallFailed(({ error }) => {
      setInstallState({ isInstalling: false, stage: '', percent: 0, error })
    })

    const unsubModFail = window.api.ai.onModelInstallFailed(({ error }) => {
      setInstallState({ isInstalling: false, stage: '', percent: 0, error })
    })

    return () => {
      unsubQ?.()
      unsubEngProg?.()
      unsubModProg?.()
      unsubEngDone?.()
      unsubModDone?.()
      unsubEngFail?.()
      unsubModFail?.()
    }
  }, [modelId])

  const handleInstall = async () => {
    if (status?.engineInstalled) {
      // Just install model
      setJustInstalledMsg('')
      setInstallState({ isInstalling: true, stage: 'Preparing model download...', percent: 0 })
      const res = await window.api.ai.downloadModel(modelId)
      if (res?.success) {
        setInstallState({ isInstalling: true, stage: 'Model ready!', percent: 100 })
        const engStatus = await window.api.ai.getEngineStatus(modelId)
        setTimeout(() => {
          setInstallState({ isInstalling: false, stage: '', percent: 0 })
          setStatus(engStatus)
          const mod = models.find(m => m.id === modelId)
          setJustInstalledMsg(`${mod?.name || 'AI Model'} downloaded and ready to use!`)
          if (installedTimerRef.current) clearTimeout(installedTimerRef.current)
          installedTimerRef.current = setTimeout(() => setJustInstalledMsg(''), 4500)
        }, 450)
      } else if (res?.error) {
        setInstallState({ isInstalling: false, stage: '', percent: 0, error: res.error })
      }
    } else {
      // Install engine, listener will trigger model install
      setJustInstalledMsg('')
      setInstallState({ isInstalling: true, stage: 'Starting installation...', percent: 0 })
      const res = await window.api.ai.installEngine()
      if (res?.error) {
        setInstallState({ isInstalling: false, stage: '', percent: 0, error: res.error })
      }
    }
  }

  const handleFilesAdded = async (files) => {
    if (!status?.engineInstalled || !status?.modelInstalled) {
      alert('Please install AI components first.')
      return
    }
    
    for (const file of files) {
      try {
        await window.api.ai.addJob({ inputPath: file, outputDir, modelId, outputFormat })
      } catch (err) {
        alert(`❌ Preflight Check Failed:\n\n${err.message.replace('Error: ', '')}`)
      }
    }
  }

  const handleCancelJob = (jobId) => {
    window.api.ai.cancelJob(jobId)
  }

  const handleRemoveJob = (jobId) => {
    window.api.ai.removeJob(jobId)
  }

  const handleChangeFolder = async () => {
    const folder = await window.api.chooseFolder()
    if (folder) {
      setOutputDir(folder)
      window.localStorage.setItem('mf_dir_stems', folder)
    }
  }

  const selectedModel = models.find(m => m.id === modelId)

  const content = (
    <>
      {!isTab && (
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-[#1F1547] mb-2 tracking-tight">AI Stem Separator</h1>
          <p className="text-[14px] text-[#9CA3AF] leading-relaxed max-w-lg">
            Separate vocals and instrumental tracks locally on your computer. 
            Powered by {selectedModel ? selectedModel.name : 'AI Models'}.
          </p>
        </div>
      )}

      {/* Engine Status */}
      <AIEngineStatus 
        status={status} 
        hwInfo={hwInfo} 
        installState={installState} 
        onInstall={handleInstall} 
        selectedModel={selectedModel}
        justInstalledMsg={justInstalledMsg}
        onDismissSuccess={() => setJustInstalledMsg('')}
      />

      {/* Upload Area & Model Tree Selector — hidden while queue has files */}
      {queue.length === 0 ? (
        <>
          {(!installState.isInstalling && status?.engineInstalled && status?.modelInstalled) && (
            <AudioDropZone onFilesAdded={handleFilesAdded} />
          )}

          <ModelCategoryTree 
            models={models} 
            value={modelId} 
            onChange={(val) => { window.localStorage.setItem('mf_ai_model', val); setModelId(val) }} />
        </>
      ) : (
        <AIQueue 
          queue={queue} 
          onCancel={handleCancelJob}
          onRemove={handleRemoveJob}
          onAddMore={async () => {
            const files = await window.api?.ai?.chooseAudioFiles?.()
            if (files && files.length > 0) handleFilesAdded(files)
          }}
        />
      )}

      {/* Settings Panel */}
      <div className="mt-8 pt-8 border-t border-[#E5E7EB]">
        <h3 className="text-[14px] font-semibold text-[#1F1547] mb-4">{t('ai_output_settings')}</h3>
        <div className="bg-white border border-[#E5E7EB] shadow-sm rounded-xl p-1">
          
          <div className="flex items-center justify-between p-3 border-b border-[#E5E7EB]">
            <span className="text-[13px] text-[#6B7280]">{t('ai_output_format')}</span>
            <CustomSelect value={outputFormat}
              onChange={(val) => {
                window.localStorage.setItem('mf_ai_format', val)
                setOutputFormat(val)
              }}
              options={[
                { value: 'WAV', label: 'WAV (Lossless)' },
                { value: 'FLAC', label: 'FLAC (Lossless)' },
                { value: 'MP3', label: 'MP3' },
              ]}
            />
          </div>

          <div className="flex items-center justify-between p-3">
            <span className="text-[13px] text-[#6B7280]">{t('ai_output_folder')}</span>
            <div className="flex items-center gap-2">
              <div className="bg-[#F9FAFB] border border-[#E5E7EB] text-[#6B7280] text-[12px] rounded-lg px-3 py-1.5 max-w-[200px] truncate" title={outputDir}>
                {outputDir || 'Not selected'}
              </div>
              <button 
                onClick={handleChangeFolder}
                className="p-1.5 text-[#6B7280] hover:text-[#7C3AED] bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg transition-colors"
                title="Change Folder"
              >
                <Folder size={14} />
              </button>
            </div>
          </div>

        </div>
      </div>
    </>
  )

  if (isTab) {
    return (
      <div className="w-full pb-10">
        {content}
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col p-6 overflow-y-auto page-transition" style={{ padding: '30px 40px' }}>
      <div className="max-w-3xl w-full pb-20">
        {content}
      </div>
    </div>
  )
}









