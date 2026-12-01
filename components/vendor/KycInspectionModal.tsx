'use client'

import React from 'react'

export interface KycCustomerProfile {
  full_name: string
  phone: string
  address?: string | null
  ktp_url?: string | null
  sim_a_url?: string | null
  sim_c_url?: string | null
  emergency_name?: string | null
  emergency_phone?: string | null
}

interface KycInspectionModalProps {
  profile: KycCustomerProfile
  onClose: () => void
  onZoomImage: (url: string) => void
}

export function KycInspectionModal({
  profile,
  onClose,
  onZoomImage,
}: KycInspectionModalProps) {
  const docs = [
    {
      title: '1. KTP Asli',
      url: profile.ktp_url,
      missingText: 'Belum Ada',
      missingColor: 'text-red-500',
    },
    {
      title: '2. SIM A (Mobil)',
      url: profile.sim_a_url,
      missingText: 'Tidak Ada',
      missingColor: 'text-slate-400',
    },
    {
      title: '3. SIM C (Motor)',
      url: profile.sim_c_url,
      missingText: 'Tidak Ada',
      missingColor: 'text-slate-400',
    },
  ]

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl p-6 md:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-200 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 sticky top-0 bg-white z-10">
          <div>
            <span className="text-[10px] font-bold text-[#0F52BA] uppercase tracking-wider">
              Verifikasi Identitas Penyewa
            </span>
            <h2 className="text-xl font-black text-slate-900">
              Dokumen KYC: {profile.full_name || 'Penyewa'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center text-sm font-bold transition"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-100">
          <div>
            <p className="text-slate-400 font-semibold uppercase">Nama Lengkap</p>
            <p className="font-bold text-slate-900 mt-0.5">{profile.full_name || '-'}</p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold uppercase">Nomor WhatsApp / HP</p>
            <p className="font-bold text-slate-900 mt-0.5">{profile.phone || '-'}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-slate-400 font-semibold uppercase">Alamat Domisili</p>
            <p className="font-medium text-slate-800 mt-0.5">
              {profile.address || 'Belum diisi oleh penyewa'}
            </p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold uppercase">Kontak Darurat (Nama)</p>
            <p className="font-bold text-slate-900 mt-0.5">{profile.emergency_name || '-'}</p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold uppercase">Kontak Darurat (No HP)</p>
            <p className="font-bold text-slate-900 mt-0.5">{profile.emergency_phone || '-'}</p>
          </div>
        </div>

        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-1">
          <p className="font-bold flex items-center gap-1.5">
            <span>⚠️</span> Aturan Wajib Jaminan Fisik:
          </p>
          <p className="text-[11px] leading-relaxed text-amber-800">
            Penyewa telah menyetujui untuk menyerahkan <strong>2 identitas fisik asli</strong>{' '}
            (misal: e-KTP fisik + NPWP / SIM / BPJS / Paspor) saat serah-terima unit di lokasi.
            Harap simpan dokumen tersebut selama masa sewa dan kembalikan saat unit tiba di garasi.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Dokumen Digital yang Diunggah Penyewa:
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {docs.map((doc) => (
              <div
                key={doc.title}
                className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2"
              >
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800">{doc.title}</span>
                  {doc.url ? (
                    <span className="text-[10px] text-emerald-600 font-bold">✓ Ada</span>
                  ) : (
                    <span className={`text-[10px] font-bold ${doc.missingColor}`}>
                      {doc.missingText}
                    </span>
                  )}
                </div>
                {doc.url ? (
                  <div
                    onClick={() => onZoomImage(doc.url!)}
                    className="aspect-[16/10] rounded-lg overflow-hidden border border-slate-200 bg-white cursor-pointer hover:opacity-90 transition group relative"
                  >
                    <img src={doc.url} alt={doc.title} className="w-full h-full object-cover" />
                    <span className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition">
                      🔍 Perbesar
                    </span>
                  </div>
                ) : (
                  <div className="aspect-[16/10] rounded-lg border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400 text-xs">
                    Tidak Ada Foto
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition"
          >
            Tutup Pemeriksaan
          </button>
        </div>
      </div>
    </div>
  )
}
