'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useToast } from '@/components/ToastProvider'
import { resolveSensitiveDocumentUrl } from '@/lib/storage-utils'

interface AdminVendorItem {
  id: string
  business_name: string
  city: string
  address: string
  phone: string
  bank_name?: string | null
  bank_account_number?: string | null
  bank_account_holder?: string | null
  verification_status?: 'pending' | 'verified' | 'rejected' | 'suspended' | null
  owner_ktp_url?: string | null
  garage_photo_url?: string | null
  google_maps_url?: string | null
  nib_number?: string | null
  verification_notes?: string | null
  created_at: string
}

export default function AdminVendorsPage() {
  const router = useRouter()
  const supabase = createClient()
  const { showToast, confirmDialog } = useToast()

  const [vendors, setVendors] = useState<AdminVendorItem[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'verified' | 'rejected'>('all')
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [notesById, setNotesById] = useState<Record<string, string>>({})
  const [zoomUrl, setZoomUrl] = useState<string | null>(null)

  const fetchVendors = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      router.push('/login')
      return
    }

    const { data, error } = await supabase
      .from('vendors')
      .select('*')
      .order('created_at', { ascending: false })

    if (!error && data) {
      const resolved = await Promise.all(
        (data as AdminVendorItem[]).map(async (v) => {
          const [ktp, garage] = await Promise.all([
            resolveSensitiveDocumentUrl(supabase, v.owner_ktp_url),
            resolveSensitiveDocumentUrl(supabase, v.garage_photo_url),
          ])
          return {
            ...v,
            owner_ktp_url: ktp,
            garage_photo_url: garage,
          }
        })
      )
      setVendors(resolved)
    }

    setLoading(false)
  }, [router, supabase])

  useEffect(() => {
    fetchVendors()
  }, [fetchVendors])

  const handleDecision = async (
    vendor: AdminVendorItem,
    nextStatus: 'verified' | 'rejected' | 'suspended'
  ) => {
    const notes = notesById[vendor.id] || ''
    if ((nextStatus === 'rejected' || nextStatus === 'suspended') && !notes.trim()) {
      showToast('Harap isi catatan alasan penolakan atau penangguhan terlebih dahulu.', 'warning')
      return
    }

    const confirmed = await confirmDialog({
      title:
        nextStatus === 'verified'
          ? 'Setujui Mitra Vendor'
          : nextStatus === 'rejected'
          ? 'Tolak Pengajuan Vendor'
          : 'Tangguhkan Akun Vendor',
      message: `Ubah status "${vendor.business_name}" menjadi ${nextStatus.toUpperCase()}?`,
      confirmText: nextStatus === 'verified' ? 'Ya, Verifikasi' : 'Ya, Lanjutkan',
      danger: nextStatus !== 'verified',
    })
    if (!confirmed) return

    setProcessingId(vendor.id)
    try {
      const res = await fetch('/api/admin/vendors', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId: vendor.id,
          verificationStatus: nextStatus,
          verificationNotes: notes,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        showToast(json.error || 'Gagal memperbarui status vendor.', 'error')
        return
      }

      setVendors((prev) =>
        prev.map((item) =>
          item.id === vendor.id
            ? { ...item, verification_status: nextStatus, verification_notes: notes || null }
            : item
        )
      )
      showToast(`Status ${vendor.business_name} berhasil diperbarui ke ${nextStatus}.`, 'success')
    } catch (err: any) {
      showToast(err?.message || 'Terjadi kesalahan.', 'error')
    } finally {
      setProcessingId(null)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const filteredVendors = vendors.filter((v) => {
    const status = v.verification_status || 'pending'
    if (filterStatus === 'all') return true
    if (filterStatus === 'rejected') return status === 'rejected' || status === 'suspended'
    return status === filterStatus
  })

  return (
    <div className="min-h-screen bg-[#F0F4F9] text-slate-800 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold text-[#0F52BA] uppercase tracking-wider">
              RentalHub Admin Console
            </span>
            <h1 className="text-2xl font-black text-slate-900 mt-0.5">
              Kurasi & Verifikasi Mitra Rental (KYB)
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Tinjau KTP pemilik, foto garasi fisik, dan Google Maps sebelum mitra diizinkan tayang.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-4 py-2 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition self-start sm:self-auto"
          >
            Keluar Admin
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `Semua (${vendors.length})` },
            {
              id: 'pending',
              label: `Menunggu Verifikasi (${vendors.filter((v) => (v.verification_status || 'pending') === 'pending').length})`,
            },
            {
              id: 'verified',
              label: `Terverifikasi (${vendors.filter((v) => v.verification_status === 'verified').length})`,
            },
            {
              id: 'rejected',
              label: `Ditolak / Suspended (${vendors.filter((v) => v.verification_status === 'rejected' || v.verification_status === 'suspended').length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                filterStatus === tab.id
                  ? 'bg-[#0F52BA] text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            Memuat daftar mitra rental...
          </div>
        ) : filteredVendors.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            Tidak ada vendor pada kategori ini.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredVendors.map((v) => {
              const status = v.verification_status || 'pending'
              return (
                <div
                  key={v.id}
                  className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-black text-slate-900">{v.business_name}</h2>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                            status === 'verified'
                              ? 'bg-emerald-100 text-emerald-700'
                              : status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        📍 {v.city} • {v.address} • 📞 {v.phone}
                      </p>
                    </div>

                    <div className="text-xs text-slate-600">
                      {v.nib_number && (
                        <span className="px-2.5 py-1 bg-slate-100 rounded-lg font-mono">
                          NIB: {v.nib_number}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Dokumen KYB & Info Rekening */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                      <p className="font-bold text-slate-700">KTP Pemilik Usaha</p>
                      {v.owner_ktp_url ? (
                        <img
                          src={v.owner_ktp_url}
                          alt="KTP Pemilik"
                          onClick={() => setZoomUrl(v.owner_ktp_url!)}
                          className="w-full h-32 object-cover rounded-lg cursor-pointer border border-slate-200"
                        />
                      ) : (
                        <div className="h-32 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                          Belum diunggah
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                      <p className="font-bold text-slate-700">Foto Lokasi Garasi</p>
                      {v.garage_photo_url ? (
                        <img
                          src={v.garage_photo_url}
                          alt="Foto Garasi"
                          onClick={() => setZoomUrl(v.garage_photo_url!)}
                          className="w-full h-32 object-cover rounded-lg cursor-pointer border border-slate-200"
                        />
                      ) : (
                        <div className="h-32 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                          Belum diunggah
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                      <p className="font-bold text-slate-700">Lokasi & Rekening Pencairan</p>
                      <p className="text-slate-600">
                        <strong>Bank:</strong>{' '}
                        {v.bank_name && v.bank_account_number
                          ? `${v.bank_name} ${v.bank_account_number} (${v.bank_account_holder || '-'})`
                          : 'Belum diatur'}
                      </p>
                      {v.google_maps_url ? (
                        <a
                          href={v.google_maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block px-3 py-1.5 bg-blue-100 text-[#0F52BA] font-bold rounded-lg hover:bg-blue-200 transition"
                        >
                          🗺️ Buka Google Maps Garasi ↗
                        </a>
                      ) : (
                        <p className="text-amber-600 font-semibold">Link Maps belum diisi</p>
                      )}
                      {v.verification_notes && (
                        <p className="text-[11px] text-slate-500 italic">
                          Catatan terakhir: {v.verification_notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Aksi Admin */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <input
                      type="text"
                      value={notesById[v.id] ?? ''}
                      onChange={(e) => setNotesById({ ...notesById, [v.id]: e.target.value })}
                      placeholder="Catatan verifikasi / alasan penolakan (wajib jika tolak/suspend)..."
                      className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      {status !== 'verified' && (
                        <button
                          type="button"
                          disabled={processingId === v.id}
                          onClick={() => handleDecision(v, 'verified')}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition disabled:opacity-50"
                        >
                          ✓ Setujui (Verified)
                        </button>
                      )}
                      {status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={processingId === v.id}
                          onClick={() => handleDecision(v, 'rejected')}
                          className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl transition disabled:opacity-50"
                        >
                          Tolak
                        </button>
                      )}
                      {status !== 'suspended' && (
                        <button
                          type="button"
                          disabled={processingId === v.id}
                          onClick={() => handleDecision(v, 'suspended')}
                          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition disabled:opacity-50"
                        >
                          Suspend
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {zoomUrl && (
        <div
          onClick={() => setZoomUrl(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
        >
          <img
            src={zoomUrl}
            alt="Preview KYB"
            className="max-w-3xl max-h-[90vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  )
}
