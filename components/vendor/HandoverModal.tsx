'use client'

import React from 'react'

interface HandoverModalProps {
  vehicleLabel: string
  customerName: string
  fuelLevel: string
  odometer: string
  handoverNotes: string
  checkedPhysicalIds: boolean
  submitting: boolean
  onFuelLevelChange: (val: string) => void
  onOdometerChange: (val: string) => void
  onNotesChange: (val: string) => void
  onCheckedPhysicalIdsChange: (checked: boolean) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function HandoverModal({
  vehicleLabel,
  customerName,
  fuelLevel,
  odometer,
  handoverNotes,
  checkedPhysicalIds,
  submitting,
  onFuelLevelChange,
  onOdometerChange,
  onNotesChange,
  onCheckedPhysicalIdsChange,
  onClose,
  onSubmit,
}: HandoverModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 md:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-200 my-8">
        <div className="border-b border-slate-100 pb-4">
          <span className="text-[10px] font-bold text-[#0F52BA] uppercase tracking-wider">
            Digital Handover Checklist
          </span>
          <h2 className="text-xl font-black text-slate-900">Inspeksi Awal Serah Kunci</h2>
          <p className="text-xs text-slate-500 mt-0.5">{vehicleLabel}</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Posisi Level Bensin
              </label>
              <select
                value={fuelLevel}
                onChange={(e) => onFuelLevelChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs font-bold focus:ring-2 focus:ring-[#0F52BA] outline-none"
              >
                <option value="Full (Penuh)">Full (Penuh)</option>
                <option value="3/4 Bar">3/4 Bar</option>
                <option value="1/2 Bar">1/2 Bar</option>
                <option value="1/4 Bar">1/4 Bar</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Angka Odometer (KM)
              </label>
              <input
                type="text"
                required
                value={odometer}
                onChange={(e) => onOdometerChange(e.target.value)}
                placeholder="Contoh: 45210"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs font-bold focus:ring-2 focus:ring-[#0F52BA] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Catatan Kondisi Fisik / Baret Eksisting
            </label>
            <textarea
              rows={2}
              value={handoverNotes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Contoh: Baret halus bumper depan kanan, ban serep lengkap, toolkit ada..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:ring-2 focus:ring-[#0F52BA] outline-none"
            />
          </div>

          <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={checkedPhysicalIds}
                onChange={(e) => onCheckedPhysicalIdsChange(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-[#0F52BA] rounded"
              />
              <span className="text-xs font-bold text-amber-950">
                Konfirmasi: Saya telah memeriksa KTP/SIM asli dan MENERIMA 2 DOKUMEN IDENTITAS
                FISIK ASLI dari penyewa ({customerName}) sebagai jaminan.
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
              className="px-6 py-2.5 bg-gradient-to-r from-[#0F52BA] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#172554] text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/25 transition disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : 'Serahkan Kunci & Mulai Sewa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
