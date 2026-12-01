'use client'

import React, { createContext, useCallback, useContext, useState } from 'react'

type ToastType = 'success' | 'error' | 'info' | 'warning'

interface ToastItem {
  id: number
  message: string
  type: ToastType
}

interface ConfirmOptions {
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void
  confirmDialog: (options: ConfirmOptions) => Promise<boolean>
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null)

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000)
      setToasts((prev) => [...prev, { id, message, type }])
      setTimeout(() => {
        removeToast(id)
      }, 4200)
    },
    [removeToast]
  )

  const confirmDialog = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setPendingConfirm({ ...options, resolve })
    })
  }, [])

  const handleConfirmChoice = (accepted: boolean) => {
    if (!pendingConfirm) return
    pendingConfirm.resolve(accepted)
    setPendingConfirm(null)
  }

  const toastStyles: Record<ToastType, string> = {
    success: 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20',
    error: 'bg-red-600 text-white border-red-500 shadow-red-500/20',
    warning: 'bg-amber-500 text-white border-amber-400 shadow-amber-500/20',
    info: 'bg-[#0F52BA] text-white border-blue-500 shadow-blue-500/20',
  }

  return (
    <ToastContext.Provider value={{ showToast, confirmDialog }}>
      {children}

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start justify-between gap-3 px-4 py-3 rounded-2xl border shadow-xl text-sm font-medium transition-all ${toastStyles[toast.type]}`}
          >
            <span className="leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="shrink-0 opacity-80 hover:opacity-100 font-bold text-base leading-none"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {/* Custom Confirm Modal */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              {pendingConfirm.title || 'Konfirmasi Tindakan'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">{pendingConfirm.message}</p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleConfirmChoice(false)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
              >
                {pendingConfirm.cancelText || 'Batal'}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmChoice(true)}
                className={`px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-md transition ${
                  pendingConfirm.danger
                    ? 'bg-red-600 hover:bg-red-700 shadow-red-500/20'
                    : 'bg-[#0F52BA] hover:bg-blue-700 shadow-blue-500/20'
                }`}
              >
                {pendingConfirm.confirmText || 'Ya, Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return context
}
