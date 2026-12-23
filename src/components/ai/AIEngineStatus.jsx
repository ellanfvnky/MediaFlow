import React, { useState, useEffect } from 'react'
import { CheckCircle2, AlertCircle, Cpu, DownloadCloud, Loader2 } from 'lucide-react'

export default function AIEngineStatus({ status, hwInfo, installState, onInstall, selectedModel, justInstalledMsg, onDismissSuccess }) {
  const isReady = status?.engineInstalled && status?.modelInstalled
  const isInstalling = installState.isInstalling

  if (isInstalling) {
    return (
      <div className="bg-[#F8F9FA] border border-[#E5E7EB] rounded-2xl p-5 mb-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-[#EEF2FF] text-[#7C3AED] rounded-xl">
            <DownloadCloud size={24} className="animate-pulse" />
          </div>
          <div className="flex-1">
            <h3 className="text-[#1F1547] font-semibold text-[15px] mb-1">Installing AI Engine</h3>
            <p className="text-[#6B7280] text-[13px] mb-3">{installState.stage || 'Downloading components...'}</p>
            
            <div className="w-full bg-[#E5E7EB] rounded-full h-2 mb-2 overflow-hidden relative">
              <div 
                className="bg-[#7C3AED] h-full rounded-full transition-all duration-300 ease-out"
                style={{ width: `${Math.max(0, installState.percent)}%` }}
              />
              {installState.percent === -1 && (
                 <div className="absolute inset-0 bg-[#7C3AED]/50 animate-pulse" />
              )}
            </div>
            {installState.percent > 0 && (
              <div className="text-right text-[11px] text-[#9CA3AF] font-medium">
                {installState.percent}%
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (status === null) {
    return (
      <div className="bg-[#F8F9FA] border border-[#E5E7EB] rounded-2xl p-5 mb-6 flex items-center justify-center min-h-[100px]">
        <div className="flex items-center gap-3 text-[#9CA3AF]">
          <Loader2 size={20} className="animate-spin" />
          <span className="text-[13px] font-medium">Checking Engine Status...</span>
        </div>
      </div>
    )
  }

  if (!status.engineInstalled || !status.modelInstalled) {
    return (
      <div className="bg-[#FFFBEB] border border-[#FEF3C7] rounded-2xl p-5 mb-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-[#FEF3C7] text-[#D97706] rounded-xl">
            <AlertCircle size={24} />
          </div>
          <div className="flex-1">
            <h3 className="text-[#92400E] font-semibold text-[15px] mb-1">AI Processing Components Missing</h3>
            <div className="text-[#B45309] text-[13px] mb-4 space-y-1">
              <div className="flex justify-between items-center">
                <span>• AI Engine (Python Runtime & Dependencies)</span>
                {status?.engineInstalled ? <CheckCircle2 size={14} className="text-[#10B981]"/> : <span className="text-[#D97706]/60 text-[11px]">~2 GB</span>}
              </div>
              <div className="flex justify-between items-center">
                <span>• {selectedModel?.name || 'AI Model'}</span>
                {status?.modelInstalled ? (
                  <CheckCircle2 size={14} className="text-[#10B981]"/>
                ) : (
                  <span className="text-[#D97706]/60 text-[11px]">
                    {selectedModel?.expectedSizeMB
                      ? (selectedModel.expectedSizeMB >= 1024
                          ? `~${(selectedModel.expectedSizeMB / 1024).toFixed(1)} GB`
                          : `~${selectedModel.expectedSizeMB} MB`)
                      : 'Not downloaded'}
                  </span>
                )}
              </div>
            </div>

            {installState.error && (
              <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 mb-4 text-[#B91C1C] text-[12px] font-mono whitespace-pre-wrap max-h-32 overflow-y-auto">
                <strong className="block mb-1 font-sans">Installation Failed:</strong>
                {installState.error}
              </div>
            )}
            
            <button 
              onClick={onInstall}
              className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[13px] font-semibold px-5 py-2.5 rounded-lg transition-colors flex items-center gap-2 shadow-sm"
            >
              <DownloadCloud size={16} />
              Install AI Components
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mb-6 space-y-2.5">
      {justInstalledMsg && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] rounded-xl px-4 py-3 flex items-center justify-between text-[13px] font-medium shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={16} className="text-[#10B981] shrink-0" />
            <span>{justInstalledMsg}</span>
          </div>
          {onDismissSuccess && (
            <button
              onClick={onDismissSuccess}
              className="text-[#059669] hover:text-[#047857] text-[12px] font-semibold px-2 py-0.5 rounded-md hover:bg-[#D1FAE5] transition-colors"
            >
              OK
            </button>
          )}
        </div>
      )}
      <div className="bg-white border border-[#E5E7EB] shadow-sm rounded-2xl p-4 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.4)]" />
            <span className="text-[#1F1547] text-[14px] font-medium">AI Engine Ready</span>
          </div>
          <div className="flex items-center gap-3 text-[12px] text-[#6B7280]">
            <span className="flex items-center gap-1">
              <Cpu size={12} />
              {hwInfo === null 
                ? 'Detecting hardware...' 
                : hwInfo.available 
                  ? `${hwInfo.deviceName} • CUDA` 
                  : 'CPU Mode (GPU unavailable)'}
            </span>
            <span>•</span>
            <span>{selectedModel?.name || 'Loading Model...'}</span>
          </div>
        </div>
        <div className="p-2 bg-[#ECFDF5] text-[#10B981] rounded-lg">
          <CheckCircle2 size={20} />
        </div>
      </div>
    </div>
  )
}
