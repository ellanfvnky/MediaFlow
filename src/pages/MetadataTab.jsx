import { useState, useRef, useEffect } from 'react'
import { FileMusic, Image as ImageIcon, Save, CheckCircle, AlertCircle, Loader2, Folder, Upload } from 'lucide-react'
import { useI18n } from '../i18n/I18nContext'

const InputField = ({ label, id, value, onChange, placeholder, type = 'text', className = '' }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label htmlFor={id} className="text-[12px] font-semibold text-[#4B5563]">
      {label}
    </label>
    <input
      id={id}
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] focus:bg-white focus:border-[#7C3AED] text-[13px] text-[#1F1547] placeholder-[#9CA3AF] transition-colors outline-none"
    />
  </div>
)

export default function MetadataTab() {
  const { t } = useI18n()
  const [file, setFile] = useState(null)
  const [cover, setCover] = useState(null)

  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [album, setAlbum] = useState('')
  const [year, setYear] = useState('')
  const [track, setTrack] = useState('')
  const [genre, setGenre] = useState('')
  const [comment, setComment] = useState('')
  const [albumArtist, setAlbumArtist] = useState('')
  const [composer, setComposer] = useState('')
  const [disc, setDisc] = useState('')

  const [isProcessing, setIsProcessing] = useState(false)
  const [status, setStatus] = useState({ type: '', msg: '' })
  const [outputDir, setOutputDir] = useState('')
  const [isDragging, setIsDragging] = useState(false)

  const fileRef = useRef(null)
  const coverRef = useRef(null)

  useEffect(() => {
    const saved = window.localStorage.getItem('mf_dir_metadata')
    if (saved) {
      setOutputDir(saved)
      return
    }
    window.api?.getDownloadsDir?.().then(d => {
      if (d) {
        const slash = d.includes('\\') ? '\\' : '/'
        setOutputDir(`${d}${slash}Metadata`)
      }
    })
  }, [])

  const handleChooseFolder = async () => {
    const folder = await window.api?.chooseFolder?.()
    if (folder) {
      setOutputDir(folder)
      window.localStorage.setItem('mf_dir_metadata', folder)
    }
  }

  const loadAudioFile = async (f) => {
    if (!f) return
    setFile(f)
    setCover(null)
    setTitle(f.name.replace(/\.[^/.]+$/, ''))
    setArtist('')
    setAlbum('')
    setYear('')
    setTrack('')
    setGenre('')
    setComment('')
    setAlbumArtist('')
    setComposer('')
    setDisc('')
    setStatus({ type: '', msg: '' })

    if (f.path && window.api?.readMetadata) {
      try {
        const res = await window.api.readMetadata(f.path)
        if (res?.success && res.metadata) {
          const m = res.metadata
          if (m.title)       setTitle(m.title)
          if (m.artist)      setArtist(m.artist)
          if (m.album)       setAlbum(m.album)
          if (m.year)        setYear(m.year)
          if (m.track)       setTrack(m.track)
          if (m.genre)       setGenre(m.genre)
          if (m.comment)     setComment(m.comment)
          if (m.albumArtist) setAlbumArtist(m.albumArtist)
          if (m.composer)    setComposer(m.composer)
          if (m.disc)        setDisc(m.disc)
          if (m.coverDataUrl) setCover({ path: null, url: m.coverDataUrl })
        }
      } catch (err) {
        console.error('Failed to read metadata:', err)
      }
    }
  }

  const handleAudioSelect = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) await loadAudioFile(f)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.currentTarget === e.target) setIsDragging(false)
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const f = e.dataTransfer?.files?.[0]
    if (!f) return
    const validExts = ['.mp3', '.m4a', '.flac', '.wav', '.ogg', '.aac', '.opus']
    if (validExts.some(ext => f.name.toLowerCase().endsWith(ext))) {
      await loadAudioFile(f)
    } else {
      setStatus({ type: 'error', msg: 'Format file tidak didukung. Gunakan MP3, M4A, FLAC, WAV, OGG, atau AAC.' })
    }
  }

  const handleCoverSelect = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) {
      const reader = new FileReader()
      reader.onload = (ev) => setCover({ path: f.path, url: ev.target.result })
      reader.readAsDataURL(f)
    }
  }

  const handleSave = async () => {
    if (!file) return
    setIsProcessing(true)
    setStatus({ type: '', msg: '' })

    if (file.path.toLowerCase().endsWith('.wav') && cover?.path) {
      setIsProcessing(false)
      setStatus({ type: 'error', msg: 'Format WAV tidak mendukung penambahan cover art. Convert ke MP3 terlebih dahulu.' })
      return
    }

    try {
      const slash = (outputDir || '').includes('\\') ? '\\' : '/'
      const outPath = outputDir ? `${outputDir}${slash}${file.name}` : file.path

      const metadata = {
        title: title.trim(),
        artist: artist.trim(),
        album: album.trim(),
        year: year.trim(),
        track: track.trim(),
        genre: genre.trim(),
        comment: comment.trim(),
        albumArtist: albumArtist.trim(),
        composer: composer.trim(),
        disc: disc.trim(),
        coverPath: cover?.path,
      }

      const res = await window.api.editMetadata(file.path, outPath, metadata)
      if (res?.success) {
        setStatus({ type: 'success', msg: `Metadata saved to ${outputDir || 'original folder'}` })
      } else {
        setStatus({ type: 'error', msg: res?.error || 'Failed to save metadata.' })
      }
    } catch (e) {
      setStatus({ type: 'error', msg: e.message })
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div
      className={`fade-in rounded-2xl p-5 bg-white/90 border transition-colors ${
        isDragging ? 'border-[#7C3AED] border-dashed bg-[#F5F3FF]/50' : 'border-[#E5DDFF]/70'
      }`}
      style={{ boxShadow: '0 1px 0 rgba(255,255,255,1) inset, 0 2px 10px rgba(124,58,237,0.04)' }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input type="file" ref={fileRef} onChange={handleAudioSelect} accept="audio/*" className="hidden" />
      <input type="file" ref={coverRef} onChange={handleCoverSelect} accept="image/jpeg,image/png" className="hidden" />

      {!file ? (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full py-12 px-6 rounded-xl border-2 border-dashed border-[#D8CEFF] hover:border-[#7C3AED] bg-[#FAFAFF] hover:bg-[#F5F3FF]/70 flex flex-col items-center justify-center gap-2.5 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-[#F5F3FF] border border-[#EDE9FE] text-[#7C3AED] flex items-center justify-center">
            <FileMusic size={22} aria-hidden="true" />
          </div>
          <span className="text-[15px] font-semibold text-[#1F1547]">{t('meta_select')}</span>
          <span className="text-[12.5px] text-[#6B7280]">MP3, M4A, FLAC, WAV, OGG, AAC</span>
        </button>
      ) : (
        <div className="flex gap-6 items-start">
          {/* Left Column: Cover Art & File Controls */}
          <div className="w-[210px] shrink-0 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => coverRef.current?.click()}
              aria-label={cover ? 'Change cover art' : 'Add cover art'}
              className="group relative w-full aspect-square rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#F3F4F6] flex items-center justify-center cursor-pointer"
            >
              {cover ? (
                <>
                  <img src={cover.url} alt="Album cover" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-white text-[12px] font-semibold px-3 py-1 rounded-lg bg-black/40">
                      Change Cover
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-[#6B7280] px-3 text-center">
                  <ImageIcon size={28} strokeWidth={1.8} aria-hidden="true" />
                  <span className="text-[12.5px] font-semibold text-[#4B5563]">Add Cover Art</span>
                  <span className="text-[11px] text-[#6B7280]">1:1 square recommended</span>
                </div>
              )}
            </button>

            <div className="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5">
              <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#6B7280] mb-0.5">Current File</div>
              <div className="text-[12.5px] font-semibold text-[#1F1547] break-words line-clamp-2" title={file.name}>
                {file.name}
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full py-2 px-3 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[12.5px] font-semibold text-[#374151] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Upload size={14} aria-hidden="true" />
              {t('meta_change_audio')}
            </button>
          </div>

          {/* Right Column: Tag Form */}
          <div className="flex-1 min-w-0 flex flex-col gap-4">
            <div className="pb-3 border-b border-[#F3F4F6] flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-[#1F1547]">{t('meta_editor_title')}</h2>
              <span className="text-[11.5px] text-[#6B7280]">{t('meta_drop_hint')}</span>
            </div>

            <div className="flex flex-col gap-3">
              <InputField id="meta-title" label="Title" value={title} onChange={e => setTitle(e.target.value)} placeholder="Song title" />
              <InputField id="meta-artist" label="Artist" value={artist} onChange={e => setArtist(e.target.value)} placeholder="Main artist name" />

              <div className="grid grid-cols-2 gap-3">
                <InputField id="meta-album" label="Album" value={album} onChange={e => setAlbum(e.target.value)} placeholder="Album name" />
                <InputField id="meta-album-artist" label="Album Artist" value={albumArtist} onChange={e => setAlbumArtist(e.target.value)} placeholder="Album artist" />
              </div>

              <div className="grid grid-cols-4 gap-3">
                <InputField id="meta-year" label="Year" value={year} onChange={e => setYear(e.target.value)} type="number" placeholder="YYYY" />
                <InputField id="meta-track" label="Track" value={track} onChange={e => setTrack(e.target.value)} placeholder="1/12" />
                <InputField id="meta-disc" label="Disc" value={disc} onChange={e => setDisc(e.target.value)} placeholder="1/2" />
                <InputField id="meta-genre" label="Genre" value={genre} onChange={e => setGenre(e.target.value)} placeholder="Pop" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <InputField id="meta-composer" label="Composer" value={composer} onChange={e => setComposer(e.target.value)} placeholder="Composer name" />
                <InputField id="meta-comment" label="Comment" value={comment} onChange={e => setComment(e.target.value)} placeholder="Notes or URL" />
              </div>
            </div>

            {/* Output Folder */}
            <div className="flex items-center justify-between gap-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Folder size={14} className="text-[#7C3AED] shrink-0" aria-hidden="true" />
                <span className="text-[12px] font-semibold text-[#4B5563] shrink-0">Save to:</span>
                <span className="text-[12px] text-[#374151] truncate" title={outputDir}>
                  {outputDir || 'Default folder'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleChooseFolder}
                className="text-[12px] font-semibold text-[#7C3AED] bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] rounded-lg px-3 py-1 transition-colors cursor-pointer shrink-0"
              >
                Change
              </button>
            </div>

            {status.msg && (
              <div className={`px-3.5 py-2.5 rounded-xl text-[12.5px] font-medium flex items-center gap-2.5 border ${
                status.type === 'success'
                  ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                  : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
              }`}>
                {status.type === 'success' ? <CheckCircle size={15} className="shrink-0" /> : <AlertCircle size={15} className="shrink-0" />}
                <span>{status.msg}</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleSave}
                disabled={isProcessing}
                className="flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl text-[13px] font-semibold text-white bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] hover:from-[#7C3AED] hover:to-[#6D28D9] shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isProcessing ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {isProcessing ? t('meta_saving') : t('meta_save_btn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
