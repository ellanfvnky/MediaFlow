import React from 'react'
import { Disc3, CheckCircle2, AlertCircle, X } from 'lucide-react'
import StemMixerPlayer from './StemMixerPlayer'

export default function AIQueueItem({ job, onCancel, onRemove }) {
  const isProcessing = job.status === 'processing'
  const isCompleted = job.status === 'completed'
  const isFailed = job.status === 'failed'
  const isCancelled = job.status === 'cancelled'
  const isQueued = job.status === 'queued'

  const [isSavingAll, setIsSavingAll] = React.useState(false)
  const [isSavedAll, setIsSavedAll] = React.useState(false)
  const syncGroupRef = React.useRef({ players: new Map(), syncing: false, masterId: null })

  const handleSaveStem = async (tempPath, defaultSuffix) => {
    if (!window.api?.ai?.saveStem) return
    const originalName = job.filename.replace(/\.[^/.]+$/, "")
    const newFilename = `${originalName}_${defaultSuffix}`
    
    try {
      await window.api.ai.saveStem(tempPath, job.outputDir, newFilename)
    } catch (err) {
      console.error('Failed to save stem:', err)
      alert(`Failed to save stem: ${err.message}`)
    }
  }

  const handleDownloadAll = async () => {
    if (isSavingAll || isSavedAll) return
    setIsSavingAll(true)
    try {
      if (job.resultFiles.instrumentalPath) await handleSaveStem(job.resultFiles.instrumentalPath, `Instrumental.${ext}`)
      if (job.resultFiles.vocalsPath) await handleSaveStem(job.resultFiles.vocalsPath, `Vocals.${ext}`)
      setIsSavedAll(true)
      setTimeout(() => setIsSavedAll(false), 2000)
    } finally {
      setIsSavingAll(false)
    }
  }

  // Format elapsed time if needed
  const formatTime = (ms) => {
    if (!ms) return ''
    const totalSecs = Math.floor(ms / 1000)
    const m = Math.floor(totalSecs / 60)
    const s = totalSecs % 60
    return `${m}:${s.toString().padStart(2, '0')} elapsed`
  }

  const ext = job.outputFormat ? job.outputFormat.toLowerCase() : 'mp3'

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {isProcessing && <Disc3 className="text-[#8B5CF6] animate-spin shrink-0" size={20} />}
          {isCompleted && <CheckCircle2 className="text-[#10B981] shrink-0" size={20} />}
          {isFailed && <AlertCircle className="text-[#EF4444] shrink-0" size={20} />}
          {isQueued && <Disc3 className="text-[#9CA3AF] shrink-0" size={20} />}
          
          <div className="min-w-0 flex-1">
            <h4 className="text-[14px] font-medium text-[#1F1547] truncate" title={job.filename}>
              {job.filename}
            </h4>
            <div className="flex items-center gap-2 text-[12px] text-[#6B7280]">
              <span className={
                isProcessing ? 'text-[#8B5CF6]' : 
                isCompleted ? 'text-[#10B981]' : 
                isFailed ? 'text-[#EF4444]' : ''
              }>
                {job.stage}
              </span>
              {isProcessing && <span>•</span>}
              {isProcessing && <span>{formatTime(Date.now() - job.createdAt)}</span>}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {isProcessing && (
            <button 
              onClick={() => onCancel(job.id)}
              className="text-[13px] text-[#6B7280] hover:text-[#1F1547] bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg px-3 py-1.5 transition-colors"
            >
              Cancel
            </button>
          )}
          {!isProcessing && (
            <button 
              onClick={() => onRemove(job.id)}
              className="p-1.5 text-[#9CA3AF] hover:text-[#EF4444] rounded-lg hover:bg-red-50 transition-colors"
              title="Remove from queue"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {isProcessing && (
        <div className="h-1.5 w-full bg-[#F3F4F6] rounded-full overflow-hidden mt-3">
          <div 
            className="h-full bg-[#8B5CF6] transition-all duration-300 ease-out rounded-full"
            style={{ width: `${job.progress}%` }}
          />
        </div>
      )}

      {/* Results */}
      {isCompleted && job.resultFiles && (() => {
        const stemTag = (p, fallback) => {
          const base = (p || '').split(/[/\\]/).pop() || ''
          const m = base.match(/_\(([^)]+)\)_/)
          return (m && m[1] ? m[1].trim().replace(/\s+/g, '_') : fallback)
        }
        const instTag = stemTag(job.resultFiles.instrumentalPath, 'Instrumental')
        const vocTag  = stemTag(job.resultFiles.vocalsPath, 'Vocals')
        return (
          <div className="mt-4 pt-3 border-t border-[#E5E7EB]">
            <StemMixerPlayer
              instPath={job.resultFiles.instrumentalPath}
              vocPath={job.resultFiles.vocalsPath}
              format={ext.toUpperCase()}
              onSaveInst={job.resultFiles.instrumentalPath
                ? () => handleSaveStem(job.resultFiles.instrumentalPath, `${instTag}.${ext}`)
                : null}
              onSaveVoc={job.resultFiles.vocalsPath
                ? () => handleSaveStem(job.resultFiles.vocalsPath, `${vocTag}.${ext}`)
                : null}
              onNewSong={() => onRemove(job.id)}
            />
          </div>
        )
      })()}
    </div>
  )
}
