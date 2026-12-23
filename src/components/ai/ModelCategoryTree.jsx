import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react'
import { ChevronDown, ChevronUp, Mic2, Users, User, Drum, Guitar, Music, Settings2, Activity, Zap, Keyboard, GitMerge, Wind, Wand2, AudioLines, CassetteTape } from 'lucide-react'

const CATEGORY_ORDER = ['Vocals', 'Instruments', 'Enhancement', 'Other']

const SUBCAT_ICONS = {
  'Music and vocals': <Mic2 size={14} />,
  'Keep backing vocals': <Users size={14} />,
  'Isolate b.v.': <User size={14} />,
  'Drums': <Drum size={14} />,
  'Bass': <Activity size={14} />,
  'Guitar': <Guitar size={14} />,
  'Piano': <Keyboard size={14} />,
  'Splitter': <GitMerge size={14} />,
  'Strings': <Music size={14} />,
  'Wind': <Wind size={14} />,
  'De-echo / de-reverb': <AudioLines size={14} />,
  'De-crowd': <Users size={14} />,
  'De-noise': <CassetteTape size={14} />,
  'Enhance quality': <Wand2 size={14} />,
  'Other': <Music size={14} />
}

export default function ModelCategoryTree({ models, value, onChange }) {
  const [activeCategory, setActiveCategory] = useState('Vocals')
  const [activeSub, setActiveSub] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  
  const lastModelBySub = useRef({})
    const lastSubByCat = useRef({})
    const dropdownRef = useRef(null)
  const containerRef = useRef(null)
  const catRefs = useRef({})
  const subRefs = useRef({})
  
  const [svgPaths, setSvgPaths] = useState([])
  const [svgSize, setSvgSize] = useState({ width: 1000, height: 500 })
  
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const tree = useMemo(() => {
    const t = {}
    models.forEach(m => {
      const cat = m.category || 'Other'
      const sub = m.subcategory || '__root'
        if (!t[cat]) t[cat] = {}
      if (!t[cat][sub]) t[cat][sub] = []
      t[cat][sub].push(m)
    })
    return t
  }, [models])

  useEffect(() => {
      const m = models.find(x => x.id === value)
      if (m) {
        const cat = m.category || 'Other'
        const sub = m.subcategory || '__root'
        lastSubByCat.current[cat] = sub
        lastModelBySub.current[sub] = value
        if (cat !== activeCategory) setActiveCategory(cat)
        if (sub !== activeSub) setActiveSub(sub)
      }
    }, [value, models])

  const categories = CATEGORY_ORDER.filter(c => tree[c])
  const subcategories = tree[activeCategory] ? Object.keys(tree[activeCategory]).filter(k => k !== '__root') : []
  const availableModels = (tree[activeCategory] && tree[activeCategory][activeSub]) ? tree[activeCategory][activeSub] : (tree[activeCategory] && tree[activeCategory]['__root']) ? tree[activeCategory]['__root'] : []

  const handleCatClick = (cat) => {
      setActiveCategory(cat)
      const subs = Object.keys(tree[cat] || {})
      const targetSub = lastSubByCat.current[cat] && tree[cat][lastSubByCat.current[cat]] ? lastSubByCat.current[cat] : (subs.length > 0 ? subs[0] : null)
      if (targetSub) {
        setActiveSub(targetSub)
        const targetModel = lastModelBySub.current[targetSub]
        if (targetModel && tree[cat][targetSub].find(m => m.id === targetModel)) {
          onChange(targetModel)
        } else if (tree[cat][targetSub].length > 0) {
          onChange(tree[cat][targetSub][0].id)
        }
      }
    }

    const handleSubClick = (sub) => {
      setActiveSub(sub)
      const targetModel = lastModelBySub.current[sub]
      if (targetModel && tree[activeCategory][sub].find(m => m.id === targetModel)) {
        onChange(targetModel)
      } else if (tree[activeCategory][sub].length > 0) {
        onChange(tree[activeCategory][sub][0].id)
      }
    }
  const selectedModel = models.find(m => m.id === value)

  // Draw SVG lines
  const drawLines = () => {
      if (!containerRef.current) {
        setSvgPaths([])
        return
      }
      
      const container = containerRef.current.getBoundingClientRect()
      const activeCatEl = catRefs.current[activeCategory]
      if (!activeCatEl) return
      
      const catRect = activeCatEl.getBoundingClientRect()
      const cx = catRect.left - container.left + (catRect.width / 2)
      const cy_top = catRect.bottom - container.top

      if (subcategories.length === 0) {
          setSvgPaths([])
          return
        }
    const hy = cy_top + 16 // horizontal line Y level

    const paths = subcategories.map(sub => {
      const subEl = subRefs.current[sub]
      if (!subEl) return { path: '', sub }
      
      const subRect = subEl.getBoundingClientRect()
      const sx = subRect.left - container.left + (subRect.width / 2)
      const sy_bottom = subRect.top - container.top - 2 // -2 for slight gap
      
      let r = Math.min(8, Math.abs(sx - cx) / 2)
        if (Math.abs(sx - cx) < 2) {
          return { path: `M ${cx} ${cy_top} L ${cx} ${sy_bottom}`, sub }
        } else if (sx > cx) {
          return { path: `M ${cx} ${cy_top} L ${cx} ${hy - r} Q ${cx} ${hy} ${cx + r} ${hy} L ${sx - r} ${hy} Q ${sx} ${hy} ${sx} ${hy + r} L ${sx} ${sy_bottom}`, sub }
        } else {
          return { path: `M ${cx} ${cy_top} L ${cx} ${hy - r} Q ${cx} ${hy} ${cx - r} ${hy} L ${sx + r} ${hy} Q ${sx} ${hy} ${sx} ${hy + r} L ${sx} ${sy_bottom}`, sub }
        }
      })
    
    setSvgPaths(paths.filter(p => p.path !== ''))
    setSvgSize({ width: container.width || 1000, height: container.height || 500 })
      }

  useLayoutEffect(() => {
    drawLines()
    window.addEventListener('resize', drawLines)
    const obs = new ResizeObserver(() => drawLines())
    if (containerRef.current) obs.observe(containerRef.current)
    return () => {
      window.removeEventListener('resize', drawLines)
      obs.disconnect()
    }
  }, [activeCategory, subcategories.length])
  
  // Also redraw on fonts loaded or slight delay to ensure layout is settled
  useEffect(() => {
      let active = true
      const draw = () => { if(active) drawLines() }
      const timers = [10, 50, 100, 300, 500, 1000].map(t => setTimeout(draw, t))
      return () => { active = false; timers.forEach(clearTimeout) }
    }, [activeCategory, subcategories.length])

  return (
    <div className="w-full flex flex-col items-center mt-2 mb-4 select-none pb-4 pt-2"><div className="w-full overflow-x-auto overflow-y-hidden pb-6 scrollbar-thin"><div className="w-full min-w-max flex flex-col items-center relative px-8 pt-2" ref={containerRef}>
      
      {/* SVG Tree Connector */}
        <div className="absolute inset-0 pointer-events-none z-0"><svg style={{ width: svgSize.width, height: svgSize.height, overflow: "visible" }} viewBox={`0 0 ${svgSize.width} ${svgSize.height}`}>
          {[...svgPaths].sort((a, b) => a.sub === activeSub ? 1 : b.sub === activeSub ? -1 : 0).map((p, i) => (
              <path key={i} d={p.path} fill="none" stroke={activeSub === p.sub ? "#7C3AED" : "var(--bg-e5e7eb)"} strokeWidth={activeSub === p.sub ? "2" : "1.5"} strokeLinecap="round" />
            ))}
        </svg></div>

        {/* Categories Row */}
      <div className="flex items-center gap-2 relative z-10">
        {categories.map((cat) => {
          const isActive = activeCategory === cat
          return (
            <button
              key={cat}
              ref={el => catRefs.current[cat] = el}
              onClick={() => handleCatClick(cat)}
              className={`px-5 py-2 rounded-full text-[13px] font-semibold border transition-all duration-200 flex items-center gap-2 outline-none focus:outline-none focus:ring-0 ${
                isActive 
                  ? 'border-[#7C3AED] text-[#7C3AED] bg-[#F5F3FF] shadow-sm' 
                  : 'border-[#E5E7EB] text-[#4B5563] bg-white hover:border-[#D1D5DB] hover:bg-[#F9FAFB]'
              }`}
            >
              {cat}
              {Object.keys(tree[cat] || {}).filter(k => k !== '__root').length > 0 && (isActive ? <ChevronUp size={14} className="opacity-70" /> : <ChevronDown size={14} className="opacity-40" />)}
            </button>
          )
        })}
      </div>

      {/* Subcategories Row */}
        {subcategories.length > 0 && (
          <div className="flex items-start w-full  justify-center relative z-10 gap-3 mt-[32px] flex-nowrap">
            {subcategories.map(sub => {
              const isActive = activeSub === sub
              return (
                <button
                key={sub}
                ref={el => subRefs.current[sub] = el}
                onClick={() => handleSubClick(sub)}
                className={`px-4 py-2 rounded-full text-[12.5px] font-medium border transition-all duration-200 flex items-center gap-1.5 outline-none focus:outline-none focus:ring-0 ${
                  isActive 
                    ? 'border-[#7C3AED] text-[#7C3AED] bg-[#F5F3FF] shadow-sm' 
                    : 'border-[#E5E7EB] text-[#6B7280] bg-white hover:text-[#4B5563] hover:bg-[#F9FAFB]'
                }`}
              >
                {SUBCAT_ICONS[sub] || <Music size={14} />}
                <span className="truncate">{sub}</span>
              </button>
              )
            })}
            </div>
        )}

      </div></div>{/* AI Model Dropdown */}
      <div className="flex items-center gap-4 bg-white border border-[#E5E7EB] px-4 py-2.5 rounded-2xl shadow-sm mt-8 min-w-[360px] relative z-10" ref={dropdownRef}>
        <span className="text-[13.5px] font-bold text-[#1F1547]">AI model</span>
        <div className="relative flex-1">
          <button 
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center justify-between w-full bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-[#E5E7EB] text-[#1F1547] text-[13px] rounded-xl px-3 py-2 transition-colors outline-none focus:ring-2 focus:ring-[#7C3AED]/20 focus:border-[#7C3AED]"
          >
            <span className="truncate font-medium">{selectedModel?.name || 'Select Model...'}</span>
            <ChevronDown
              size={14}
              className={`shrink-0 transition-transform duration-200 ${
                isDropdownOpen ? 'rotate-180 text-[#7C3AED]' : 'text-[#9CA3AF]'
              }`}
            />
          </button>
          
          {isDropdownOpen && (
            <div className="absolute z-50 w-full mt-2 bg-white border border-[#E5E7EB] rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.08)] py-1 max-h-60 overflow-y-auto">
              {availableModels.map(m => (
                <button
                  key={m.id}
                  onClick={() => {
                    onChange(m.id)
                    setIsDropdownOpen(false)
                  }}
                  className={`w-full text-left px-4 py-2.5 text-[13px] flex flex-col items-start transition-colors outline-none focus:bg-[#F9FAFB] ${
                    m.id === value ? 'bg-[#F3F4F6] text-[#7C3AED] font-semibold' : 'text-[#4B5563] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <span>{m.name}</span>
                  {(m.desc || m.stems?.length > 0) && (
                    <span className="text-[11px] font-normal text-[#9CA3AF] mt-0.5">
                      {m.desc || m.stems.join(', ')}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      </div>
    )
  }
























































