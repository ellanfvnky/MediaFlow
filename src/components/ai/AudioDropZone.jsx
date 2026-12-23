import React, { useCallback, useState } from 'react'
import { UploadCloud, Music } from 'lucide-react'

export default function AudioDropZone({ onFilesAdded }) {
  const [isDragActive, setIsDragActive] = useState(false)
  
  const handleDrag = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true)
    } else if (e.type === 'dragleave') {
      setIsDragActive(false)
    }
  }, [])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragActive(false)
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files).map(f => f.path)
      // Filter audio extensions
      const validExts = ['.mp3', '.wav', '.flac', '.m4a', '.aac', '.ogg']
      const validFiles = files.filter(f => validExts.some(ext => f.toLowerCase().endsWith(ext)))
      
      if (validFiles.length > 0) {
        onFilesAdded(validFiles)
      } else {
        // Here we could use a toast if available, or just console
        console.warn('Unsupported audio format')
      }
    }
  }, [onFilesAdded])

  const handleBrowse = async () => {
    if (window.api?.ai?.chooseAudioFiles) {
      const files = await window.api.ai.chooseAudioFiles()
      if (files && files.length > 0) {
        onFilesAdded(files)
      }
    }
  }

  return (
    <div 
      className={`relative flex flex-col items-center justify-center w-full p-10 mt-2 border-2 border-dashed rounded-2xl transition-all duration-300 ease-out overflow-hidden cursor-pointer
        ${isDragActive 
          ? 'border-[#7C3AED] bg-[#7C3AED]/[0.06] scale-[1.01]' 
          : 'border-[#A78BFA]/40 bg-white/60 hover:bg-[#A78BFA]/[0.06] hover:border-[#A78BFA]'}`}
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      onClick={handleBrowse}
    >
      <div className={`p-4 rounded-xl flex-shrink-0 mb-4 transition-colors duration-300 ${isDragActive ? 'bg-[#7C3AED]/10 text-[#7C3AED]' : 'bg-[#7C3AED]/10 text-[#7C3AED]'}`}>
        {isDragActive ? <UploadCloud size={24} /> : <Music size={24} />}
      </div>
      
      <h3 className="text-[15px] font-semibold text-[#1F1547] mb-1 z-10">
        {isDragActive ? 'Drop to add files' : 'Drop audio files here'}
      </h3>
      <p className="text-[13px] text-[#9CA3AF] z-10">
        or click to Select Files
      </p>
      <div className="mt-4 flex gap-2 z-10">
        {['MP3', 'WAV', 'FLAC', 'M4A'].map(ext => (
          <span key={ext} className="text-[10px] font-bold text-[#6B7280] bg-[#F3F4F6] border border-[#E5E7EB] px-2 py-1 rounded-md">
            {ext}
          </span>
        ))}
      </div>
    </div>
  )
}
