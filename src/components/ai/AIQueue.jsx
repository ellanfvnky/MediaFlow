import React from 'react'
import { Plus } from 'lucide-react'
import AIQueueItem from './AIQueueItem'

export default function AIQueue({ queue, onCancel, onRemove, onAddMore }) {
  if (!queue || queue.length === 0) {
    return null
  }

  return (
    <div className="mt-2">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <h3 className="text-[15px] font-semibold text-[#1F1547]">Processing Queue</h3>
          <span className="text-[12px] text-[#6B7280] font-medium px-2 py-0.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-full">
            {queue.length} {queue.length === 1 ? 'file' : 'files'}
          </span>
        </div>
        {onAddMore && (
          <button
            onClick={onAddMore}
            className="flex items-center gap-1.5 text-[12px] font-medium text-[#7C3AED] hover:text-[#6D28D9] bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] px-3 py-1.5 rounded-lg transition-colors"
          >
            <Plus size={14} />
            Add File
          </button>
        )}
      </div>
      
      <div className="flex flex-col gap-3">
        {queue.map(job => (
          <AIQueueItem 
            key={job.id} 
            job={job} 
            onCancel={onCancel}
            onRemove={onRemove}
          />
        ))}
      </div>
    </div>
  )
}
