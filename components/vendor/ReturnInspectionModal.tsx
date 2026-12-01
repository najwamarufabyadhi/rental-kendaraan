'use client'

import React from 'react'

interface ReturnInspectionModalProps {
  depositAmount: number
  customerName: string
  returnFuelLevel: string
  depositRefundAmount: string
  returnNotes: string
  returnedPhysicalIds: boolean
  submitting: boolean
  onFuelLevelChange: (val: string) => void
  onDepositRefundChange: (val: string) => void
  onNotesChange: (val: string) => void
  onReturnedPhysicalIdsChange: (checked: boolean) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function ReturnInspectionModal({
  depositAmount,
  customerName,
  returnFuelLevel,
  depositRefundAmount,
  returnNotes,
  returnedPhysicalIds,
  submitting,
  onFuelLevelChange,
  onDepositRefundChange,
  onNotesChange,
  onReturnedPhysicalIdsChange,
  onClose,
  onSubmit,
}: ReturnInspectionModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 md:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-200 my-8">
        <div className="border-b border-slate-100 pb-4">
          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
            Unit Return & Deposit Settlement
          </span>
          <h2 className="text-xl font-black text-slate-900">
            Pemeriksaan Unit Kembali & Deposit
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Total Uang Jaminan Awal:{' '}
            <strong>Rp {depositAmount.toLocaleString('id-ID')}</strong>
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Bensin Saat Kembali
              </label>
              <select
                value={returnFuelLevel}
                onChange={(e) => onFuelLevelChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs font-bold focus:ring-2 focus:ring-[#0F52BA] outline-none"
              >
                <option value="Full (Penuh)">Full (Sesuai)</option>
                <option value="3/4 Bar">3/4 Bar</option>
                <option value="1/2 Bar">1/2 Bar</option>
                <option value="1/4 Bar">1/4 Bar (Kurang)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Nominal Deposit Dikembalikan (Rp)
              </label>
              <input
                type="number"
                required
                min={0}
                max={depositAmount}
                value={depositRefundAmount}
                onChange={(e) => onDepositRefundChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs font-bold focus:ring-2 focus:ring-emerald-600 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Catatan Pengembalian (Kondisi Unit / Potongan Denda)
            </label>
            <textarea
              rows={2}
              value={returnNotes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Contoh: Unit bersih, tidak ada baret baru, deposit Rp 500.000 dikembalikan penuh."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:ring-2 focus:ring-[#0F52BA] outline-none"
            />
          </div>

          <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={returnedPhysicalIds}
                onChange={(e) => onReturnedPhysicalIdsChange(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-emerald-600 rounded"
              />
              <span className="text-xs font-bold text-emerald-950">
                Konfirmasi: Saya telah MENYERAHKAN KEMBALI 2 dokumen identitas fisik asli kepada
                penyewa ({customerName}).
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-500/25 transition disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : 'Selesaikan Transaksi & Tutup Sewa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
