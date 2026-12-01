'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useToast } from '@/components/ToastProvider'
import { resolveSensitiveDocumentUrl, uploadSensitiveDocument } from '@/lib/storage-utils'

// Mendefinisikan struktur bentuk data Vendor untuk TypeScript
interface VendorProfile {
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
}

export default function VendorDashboard() {
  const router = useRouter()
  const supabase = createClient()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [vendor, setVendor] = useState<VendorProfile | null>(null)
  const [stats, setStats] = useState({
    totalArmada: 0,
    totalPendapatan: 0,
    sewaBerjalan: 0,
    selesai: 0,
  })

  // State untuk form profil usaha & rekening
  const [businessName, setBusinessName] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [bankName, setBankName] = useState('')
  const [bankAccountNumber, setBankAccountNumber] = useState('')
  const [bankAccountHolder, setBankAccountHolder] = useState('')
  const [editingProfile, setEditingProfile] = useState(false)

  // State KYB Verifikasi Usaha
  const [userId, setUserId] = useState<string | null>(null)
  const [googleMapsUrl, setGoogleMapsUrl] = useState('')
  const [nibNumber, setNibNumber] = useState('')
  const [ownerKtpPreview, setOwnerKtpPreview] = useState<string | null>(null)
  const [garagePhotoPreview, setGaragePhotoPreview] = useState<string | null>(null)
  const [uploadingKyb, setUploadingKyb] = useState<string | null>(null)
  const [savingKyb, setSavingKyb] = useState(false)

  // 1. Dijalankan otomatis saat halaman pertama kali dibuka
  useEffect(() => {
    const fetchVendorProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }
      setUserId(user.id)

      // Cek apakah user ini sudah terdaftar di tabel 'vendors'
      const { data } = await supabase
        .from('vendors')
        .select('*')
        .eq('owner_id', user.id)
        .maybeSingle()

      if (data) {
        setVendor(data)
        setBusinessName(data.business_name || '')
        setCity(data.city || '')
        setAddress(data.address || '')
        setPhone(data.phone || '')
        setBankName(data.bank_name || '')
        setBankAccountNumber(data.bank_account_number || '')
        setBankAccountHolder(data.bank_account_holder || '')
        setGoogleMapsUrl(data.google_maps_url || '')
        setNibNumber(data.nib_number || '')

        const [resolvedKtp, resolvedGarage] = await Promise.all([
          resolveSensitiveDocumentUrl(supabase, data.owner_ktp_url || null),
          resolveSensitiveDocumentUrl(supabase, data.garage_photo_url || null),
        ])
        setOwnerKtpPreview(resolvedKtp)
        setGaragePhotoPreview(resolvedGarage)

        // Ambil statistik armada
        const { count: armadaCount } = await supabase
          .from('vehicles')
          .select('*', { count: 'exact', head: true })
          .eq('vendor_id', data.id)

        // Ambil statistik pesanan
        const { data: bookingList } = await supabase
          .from('bookings')
          .select('base_price, status')
          .eq('vendor_id', data.id)

        if (bookingList) {
          const totalIncome = bookingList.reduce((acc, curr) => acc + (curr.base_price || 0), 0)
          const inUseCount = bookingList.filter((b) => b.status === 'in_use' || b.status === 'confirmed').length
          const completedCount = bookingList.filter((b) => b.status === 'completed').length

          setStats({
            totalArmada: armadaCount || 0,
            totalPendapatan: totalIncome,
            sewaBerjalan: inUseCount,
            selesai: completedCount,
          })
        }
      }
      setLoading(false)
    }

    fetchVendorProfile()
  }, [router, supabase])

  // 2. Fungsi untuk menyimpan profil usaha baru ke Supabase
  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const basePayload = {
      owner_id: user.id,
      business_name: businessName,
      city: city,
      address: address,
      phone: phone,
    }

    let { data, error } = await supabase
      .from('vendors')
      .insert({
        ...basePayload,
        bank_name: bankName.trim() || null,
        bank_account_number: bankAccountNumber.trim() || null,
        bank_account_holder: bankAccountHolder.trim() || null,
      })
      .select()
      .single()

    // Fallback jika kolom rekening bank belum dimigrasi di schema cache Supabase
    if (error && error.message.includes('schema cache')) {
      const retry = await supabase
        .from('vendors')
        .insert(basePayload)
        .select()
        .single()
      data = retry.data
      error = retry.error

      if (!error && data) {
        setVendor(data)
        showToast(
          'Profil usaha tersimpan! Jalankan migrasi 0003 di Supabase SQL Editor untuk mengaktifkan penyimpanan rekening bank.',
          'warning'
        )
        setSaving(false)
        return
      }
    }

    if (error) {
      showToast('Gagal menyimpan profil usaha: ' + error.message, 'error')
      setSaving(false)
      return
    }

    // Simpan data yang baru dibuat ke state agar tampilan langsung berubah
    setVendor(data)
    showToast('Profil usaha & rekening berhasil disimpan!', 'success')
    setSaving(false)
  }

  // 3. Fungsi untuk memperbarui profil usaha & rekening bank vendor
  const handleUpdateVendor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!vendor) return
    setSaving(true)

    const baseUpdate = {
      business_name: businessName,
      city: city,
      address: address,
      phone: phone,
    }

    let { data, error } = await supabase
      .from('vendors')
      .update({
        ...baseUpdate,
        bank_name: bankName.trim() || null,
        bank_account_number: bankAccountNumber.trim() || null,
        bank_account_holder: bankAccountHolder.trim() || null,
      })
      .eq('id', vendor.id)
      .select()
      .single()

    if (error && error.message.includes('schema cache')) {
      const retry = await supabase
        .from('vendors')
        .update(baseUpdate)
        .eq('id', vendor.id)
        .select()
        .single()
      data = retry.data
      error = retry.error

      if (!error && data) {
        setVendor(data)
        setEditingProfile(false)
        setSaving(false)
        showToast(
          'Profil usaha diperbarui! Jalankan migrasi 0003 di Supabase SQL Editor agar rekening bank ikut tersimpan.',
          'warning'
        )
        return
      }
    }

    if (error) {
      showToast('Gagal memperbarui profil: ' + error.message, 'error')
      setSaving(false)
      return
    }

    setVendor(data)
    setEditingProfile(false)
    setSaving(false)
    showToast('Profil usaha & rekening bank berhasil diperbarui!', 'success')
  }

  // 4. Upload Dokumen KYB Vendor (KTP Pemilik & Foto Garasi)
  const handleUploadKybDoc = async (
    e: React.ChangeEvent<HTMLInputElement>,
    docType: 'owner_ktp' | 'garage_photo'
  ) => {
    if (!e.target.files || e.target.files.length === 0 || !vendor || !userId) return
    const file = e.target.files[0]
    setUploadingKyb(docType)

    try {
      const ext = file.name.split('.').pop() || 'jpg'
      const fileName = `vendor-kyb-${vendor.id}-${docType}-${Date.now()}.${ext}`
      const { storedRef, previewUrl } = await uploadSensitiveDocument(supabase, {
        userId,
        fileName,
        file,
      })

      const updatePayload: Record<string, string> =
        docType === 'owner_ktp'
          ? { owner_ktp_url: storedRef }
          : { garage_photo_url: storedRef }

      if (vendor.verification_status === 'rejected') {
        updatePayload.verification_status = 'pending'
      }

      const { data: updated, error } = await supabase
        .from('vendors')
        .update(updatePayload)
        .eq('id', vendor.id)
        .select()
        .single()

      if (error) throw error

      setVendor(updated)
      if (docType === 'owner_ktp') setOwnerKtpPreview(previewUrl)
      else setGaragePhotoPreview(previewUrl)

      showToast('Dokumen verifikasi usaha berhasil diunggah!', 'success')
    } catch (err: any) {
      showToast('Gagal mengunggah dokumen KYB: ' + (err?.message || 'Terjadi kesalahan'), 'error')
    } finally {
      setUploadingKyb(null)
    }
  }

  // 5. Simpan Link Google Maps & NIB untuk Pengajuan Verifikasi
  const handleSaveKybInfo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!vendor) return
    setSavingKyb(true)

    try {
      const payload: Record<string, any> = {
        google_maps_url: googleMapsUrl.trim() || null,
        nib_number: nibNumber.trim() || null,
      }
      if (vendor.verification_status === 'rejected') {
        payload.verification_status = 'pending'
      }

      const { data: updated, error } = await supabase
        .from('vendors')
        .update(payload)
        .eq('id', vendor.id)
        .select()
        .single()

      if (error) throw error
      setVendor(updated)
      showToast('Data legalitas & lokasi garasi berhasil disimpan untuk verifikasi Admin.', 'success')
    } catch (err: any) {
      showToast('Gagal menyimpan data KYB: ' + (err?.message || 'Terjadi kesalahan'), 'error')
    } finally {
      setSavingKyb(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  // Tampilan saat sedang mengambil data dari Supabase
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F0F4F9]">
        <p className="text-slate-500 font-medium">Memuat data dashboard...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F0F4F9] flex flex-col md:flex-row">

      {/* SIDEBAR NAVIGASI BIRU TUA (Sesuai Desain di Gambar) */}
      <aside className="w-full md:w-64 bg-gradient-to-b from-[#0F52BA] via-[#1E40AF] to-[#1E3A8A] text-white flex flex-col justify-between p-5 md:p-6 shadow-xl shrink-0">
        <div>
          {/* Logo & Judul Brand */}
          <div className="flex items-center gap-3 pb-6 border-b border-white/10">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 to-red-600 flex items-center justify-center text-white font-extrabold text-lg shadow-md shadow-red-500/30">
              R
            </div>
            <div>
              <h2 className="font-extrabold text-base tracking-wider leading-none">
                RENTAL<span className="text-sky-300">HUB</span>
              </h2>
              <span className="text-[10px] text-blue-200 uppercase tracking-widest">
                Vendor Console
              </span>
            </div>
          </div>

          {/* Menu Navigasi */}
          <nav className="mt-6 space-y-1.5">
            <Link
              href="/vendor/dashboard"
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/15 text-white font-bold text-sm shadow-sm backdrop-blur-sm border border-white/10"
            >
              <span className="text-lg">📊</span>
              <span>Dashboard</span>
            </Link>

            <Link
              href="/vendor/armada"
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-blue-100 hover:bg-white/10 hover:text-white font-medium text-sm transition"
            >
              <span className="text-lg">🚗</span>
              <span>Kelola Armada</span>
              {stats.totalArmada > 0 && (
                <span className="ml-auto text-[11px] bg-rose-500 text-white px-2 py-0.5 rounded-full font-bold">
                  {stats.totalArmada}
                </span>
              )}
            </Link>

            <Link
              href="/vendor/bookings"
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-blue-100 hover:bg-white/10 hover:text-white font-medium text-sm transition"
            >
              <span className="text-lg">📑</span>
              <span>Pesanan Masuk</span>
              {stats.sewaBerjalan > 0 && (
                <span className="ml-auto text-[11px] bg-sky-400 text-slate-900 px-2 py-0.5 rounded-full font-bold">
                  {stats.sewaBerjalan}
                </span>
              )}
            </Link>

            <Link
              href="/vendor/reports"
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-blue-100 hover:bg-white/10 hover:text-white font-medium text-sm transition"
            >
              <span className="text-lg">📈</span>
              <span>Rekap Bulanan</span>
              <span className="ml-auto text-[10px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-bold">
                Laporan
              </span>
            </Link>

            <Link
              href="/dashboard"
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-blue-100 hover:bg-white/10 hover:text-white font-medium text-sm transition"
            >
              <span className="text-lg">🏪</span>
              <span>Katalog Marketplace</span>
            </Link>
          </nav>
        </div>

        {/* Tombol Logout di Bawah Sidebar */}
        <div className="pt-6 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500 text-rose-200 hover:text-white font-semibold text-xs transition border border-rose-400/20"
          >
            <span>🚪</span> Keluar Sesi
          </button>
        </div>
      </aside>

      {/* KONTEN UTAMA */}
      <main className="flex-1 p-6 md:p-8 space-y-6 overflow-y-auto">

        {/* Top Header Bar */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold px-2.5 py-1 bg-blue-50 text-[#0F52BA] rounded-full mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Sistem Operasional Aktif
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {vendor ? vendor.business_name : 'Lengkapi Profil Usaha'}
            </h1>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            {vendor?.verification_status === 'verified' ? (
              <span className="px-3 py-1.5 bg-emerald-100 text-emerald-700 font-bold rounded-lg border border-emerald-200">
                ✓ Mitra Terverifikasi
              </span>
            ) : vendor?.verification_status === 'rejected' || vendor?.verification_status === 'suspended' ? (
              <span className="px-3 py-1.5 bg-red-100 text-red-700 font-bold rounded-lg border border-red-200">
                ✕ {vendor.verification_status === 'suspended' ? 'Akun Ditangguhkan' : 'Verifikasi Ditolak'}
              </span>
            ) : (
              <span className="px-3 py-1.5 bg-amber-100 text-amber-800 font-bold rounded-lg border border-amber-200">
                ⏳ Menunggu Verifikasi Admin
              </span>
            )}
            <span className="px-3 py-1.5 bg-blue-100 text-[#0F52BA] font-bold rounded-lg">
              Mitra Rental
            </span>
          </div>
        </div>

        {/* Banner Status Verifikasi KYB Vendor */}
        {vendor && vendor.verification_status !== 'verified' && (
          <div
            className={`p-5 rounded-2xl border shadow-sm space-y-2 ${
              vendor.verification_status === 'rejected' || vendor.verification_status === 'suspended'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <p className="text-sm font-extrabold flex items-center gap-2">
              <span>{vendor.verification_status === 'rejected' || vendor.verification_status === 'suspended' ? '🚫' : '🛡️'}</span>
              {vendor.verification_status === 'suspended'
                ? 'Usaha Rental Anda Sedang Ditangguhkan'
                : vendor.verification_status === 'rejected'
                ? 'Pengajuan Verifikasi Usaha Ditolak'
                : 'Akun Travel Anda Belum Terverifikasi (Status: Pending)'}
            </p>
            <p className="text-xs leading-relaxed opacity-90">
              Untuk mencegah penipuan di marketplace, hanya mitra dengan status <strong>Terverifikasi</strong> yang armadanya ditampilkan di katalog publik dan dapat menerima pesanan. Silakan lengkapi dokumen KYB di bagian bawah halaman ini agar Admin dapat segera menyetujui usaha Anda.
            </p>
            {vendor.verification_notes && (
              <p className="text-xs font-semibold bg-white/80 px-3 py-2 rounded-xl border border-current/20">
                Catatan Admin: {vendor.verification_notes}
              </p>
            )}
          </div>
        )}

        {/* 4 KARTU METRIK WARNA (Analitics Characteristic Sesuai Desain Gambar) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Merah / Rose (Total Pendapatan) */}
          <div className="bg-gradient-to-r from-[#EF4444] to-[#DC2626] text-white p-5 rounded-2xl shadow-lg shadow-red-500/20 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs uppercase font-bold tracking-wider text-rose-100">
                  Total Pendapatan
                </p>
                <h3 className="text-xl md:text-2xl font-black mt-2">
                  Rp {stats.totalPendapatan.toLocaleString('id-ID')}
                </h3>
              </div>
              <span className="p-2.5 rounded-xl bg-white/20 text-lg">💰</span>
            </div>
            <p className="text-[11px] text-rose-100/80 mt-3 font-medium">Akumulasi sewa armada</p>
          </div>

          {/* Card 2: Biru Tua / Royal Blue (Total Armada) */}
          <div className="bg-gradient-to-r from-[#1E40AF] to-[#1D4ED8] text-white p-5 rounded-2xl shadow-lg shadow-blue-500/20 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs uppercase font-bold tracking-wider text-blue-100">
                  Total Armada
                </p>
                <h3 className="text-xl md:text-2xl font-black mt-2">
                  {stats.totalArmada} Unit
                </h3>
              </div>
              <span className="p-2.5 rounded-xl bg-white/20 text-lg">🚘</span>
            </div>
            <p className="text-[11px] text-blue-100/80 mt-3 font-medium">Mobil & motor terdaftar</p>
          </div>

          {/* Card 3: Cyan / Sky Blue (Sewa Berjalan) */}
          <div className="bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white p-5 rounded-2xl shadow-lg shadow-sky-500/20 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs uppercase font-bold tracking-wider text-sky-100">
                  Sewa Berjalan
                </p>
                <h3 className="text-xl md:text-2xl font-black mt-2">
                  {stats.sewaBerjalan} Booking
                </h3>
              </div>
              <span className="p-2.5 rounded-xl bg-white/20 text-lg">⏱️</span>
            </div>
            <p className="text-[11px] text-sky-100/80 mt-3 font-medium">Sedang digunakan / dijadwalkan</p>
          </div>

          {/* Card 4: Slate / Steel Grey (Transaksi Selesai) */}
          <div className="bg-gradient-to-r from-[#475569] to-[#64748B] text-white p-5 rounded-2xl shadow-lg shadow-slate-500/20 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs uppercase font-bold tracking-wider text-slate-200">
                  Sewa Selesai
                </p>
                <h3 className="text-xl md:text-2xl font-black mt-2">
                  {stats.selesai} Trip
                </h3>
              </div>
              <span className="p-2.5 rounded-xl bg-white/20 text-lg">✅</span>
            </div>
            <p className="text-[11px] text-slate-200/80 mt-3 font-medium">Unit telah dikembalikan</p>
          </div>
        </div>

        {/* KONDISI A: Form Isi Profil Usaha Jika Belum Terdaftar */}
        {!vendor ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200/80 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900 mb-1">
              Lengkapi Informasi Usaha Rental Anda
            </h2>
            <p className="text-xs text-slate-500 mb-6">
              Data ini akan menjadi identitas garasi yang dilihat oleh pelanggan di marketplace.
            </p>

            <form onSubmit={handleCreateVendor} className="space-y-4 max-w-xl">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Nama Usaha Rental
                </label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-[#0F52BA] outline-none"
                  placeholder="Contoh: Bromo Trans Rental"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Kota Operasional
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-[#0F52BA] outline-none"
                  placeholder="Contoh: Malang"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Alamat Lengkap Garasi
                </label>
                <textarea
                  required
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-[#0F52BA] outline-none"
                  placeholder="Jl. Soekarno Hatta No. 12..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Nomor WhatsApp Operasional
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-[#0F52BA] outline-none"
                  placeholder="081234567890"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-3">
                <p className="text-xs font-bold text-[#0F52BA] uppercase tracking-wider">
                  Rekening Bank Penerima Pembayaran
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Nama Bank</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-[#0F52BA] outline-none"
                      placeholder="BCA / Mandiri / BRI"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Nomor Rekening</label>
                    <input
                      type="text"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 text-sm font-mono focus:ring-2 focus:ring-[#0F52BA] outline-none"
                      placeholder="1234567890"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Atas Nama</label>
                    <input
                      type="text"
                      value={bankAccountHolder}
                      onChange={(e) => setBankAccountHolder(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-[#0F52BA] outline-none"
                      placeholder="Nama Pemilik Rekening"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 bg-gradient-to-r from-[#EF4444] to-[#DC2626] hover:from-[#DC2626] hover:to-[#B91C1C] text-white font-bold rounded-xl shadow-lg shadow-red-500/20 text-sm disabled:opacity-50 transition"
              >
                {saving ? 'Menyimpan...' : 'Simpan Profil Usaha'}
              </button>
            </form>
          </div>
        ) : (
          /* KONDISI B: Panel Profil Usaha & Akses Cepat */
          <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Detail Usaha, Lokasi Garasi & Rekening Bank
                </h2>
                <p className="text-xs text-slate-500">
                  Informasi yang digunakan penyewa untuk titik ambil serta tujuan transfer pembayaran sewa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProfile(!editingProfile)}
                className="px-4 py-2 text-xs font-bold text-[#0F52BA] bg-blue-50 hover:bg-blue-100 rounded-xl border border-blue-200 transition self-start sm:self-auto"
              >
                {editingProfile ? 'Batal Edit' : '✏️ Edit Profil & Rekening'}
              </button>
            </div>

            {editingProfile ? (
              <form onSubmit={handleUpdateVendor} className="space-y-4 p-5 bg-[#F8FAFC] rounded-2xl border border-slate-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Nama Usaha</label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Kota Operasional</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">WhatsApp Garasi</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Alamat Lengkap Garasi</label>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Nama Bank</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Contoh: BCA / Mandiri"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Nomor Rekening</label>
                    <input
                      type="text"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value)}
                      placeholder="Contoh: 8291029988"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Atas Nama</label>
                    <input
                      type="text"
                      value={bankAccountHolder}
                      onChange={(e) => setBankAccountHolder(e.target.value)}
                      placeholder="Contoh: Bromo Trans"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-bold text-white bg-[#0F52BA] hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-50"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-5 bg-[#F8FAFC] rounded-2xl border border-slate-100 text-sm">
                <div>
                  <p className="text-xs text-slate-400 font-semibold uppercase">Kota Operasional</p>
                  <p className="font-bold text-slate-900 mt-1">{vendor.city}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 font-semibold uppercase">WhatsApp Garasi</p>
                  <p className="font-bold text-slate-900 mt-1">{vendor.phone}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 font-semibold uppercase">Alamat Garasi</p>
                  <p className="font-bold text-slate-900 mt-1">{vendor.address}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 font-semibold uppercase">Rekening Transfer</p>
                  {vendor.bank_name && vendor.bank_account_number ? (
                    <div className="mt-1">
                      <p className="font-bold text-[#0F52BA] font-mono text-xs">
                        {vendor.bank_name}: {vendor.bank_account_number}
                      </p>
                      {vendor.bank_account_holder && (
                        <p className="text-xs text-slate-600">a.n. {vendor.bank_account_holder}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-amber-600 mt-1">
                      Belum diatur (klik Edit)
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-wrap gap-4">
              <Link
                href="/vendor/armada"
                className="px-6 py-3 bg-gradient-to-r from-[#0F52BA] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#172554] text-white font-bold text-sm rounded-xl shadow-md shadow-blue-500/20 transition flex items-center gap-2"
              >
                <span>🚘</span> Kelola Armada Motor & Mobil →
              </Link>
              <Link
                href="/vendor/bookings"
                className="px-6 py-3 bg-gradient-to-r from-[#EF4444] to-[#DC2626] hover:from-[#DC2626] hover:to-[#B91C1C] text-white font-bold text-sm rounded-xl shadow-md shadow-red-500/20 transition flex items-center gap-2"
              >
                <span>📑</span> Pesanan & Serah Terima →
              </Link>
              <Link
                href="/vendor/reports"
                className="px-6 py-3 bg-white text-slate-800 hover:text-[#0F52BA] font-bold text-sm rounded-xl shadow-sm border border-slate-200 hover:border-blue-300 transition flex items-center gap-2"
              >
                <span>📈</span> Rekap Laporan Bulanan →
              </Link>
            </div>

            {/* BAGIAN VERIFIKASI KYB (KNOW YOUR BUSINESS) */}
            <div className="pt-6 border-t border-slate-100 space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <span>🛡️</span> Verifikasi Legalitas & Lokasi Garasi (KYB)
                </h3>
                <p className="text-xs text-slate-500">
                  Dokumen KTP pemilik & foto garasi disimpan di bucket terenkripsi dan hanya dapat diperiksa oleh Admin platform.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">1. Foto KTP Pemilik Rental</span>
                    <span className={`text-[10px] font-bold ${ownerKtpPreview ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {ownerKtpPreview ? '✓ Terunggah' : 'Wajib'}
                    </span>
                  </div>
                  {ownerKtpPreview && (
                    <img
                      src={ownerKtpPreview}
                      alt="KTP Pemilik Rental"
                      className="w-full h-36 object-cover rounded-xl border border-slate-200 bg-white"
                    />
                  )}
                  <label className="inline-block px-4 py-2 bg-white hover:bg-blue-50 text-[#0F52BA] border border-blue-200 rounded-xl text-xs font-bold cursor-pointer transition">
                    {uploadingKyb === 'owner_ktp' ? 'Mengunggah...' : ownerKtpPreview ? 'Ganti Foto KTP' : '📤 Upload Foto KTP'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingKyb === 'owner_ktp'}
                      onChange={(e) => handleUploadKybDoc(e, 'owner_ktp')}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">2. Foto Lokasi Garasi / Plang Usaha</span>
                    <span className={`text-[10px] font-bold ${garagePhotoPreview ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {garagePhotoPreview ? '✓ Terunggah' : 'Wajib'}
                    </span>
                  </div>
                  {garagePhotoPreview && (
                    <img
                      src={garagePhotoPreview}
                      alt="Foto Garasi"
                      className="w-full h-36 object-cover rounded-xl border border-slate-200 bg-white"
                    />
                  )}
                  <label className="inline-block px-4 py-2 bg-white hover:bg-blue-50 text-[#0F52BA] border border-blue-200 rounded-xl text-xs font-bold cursor-pointer transition">
                    {uploadingKyb === 'garage_photo' ? 'Mengunggah...' : garagePhotoPreview ? 'Ganti Foto Garasi' : '📤 Upload Foto Garasi'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingKyb === 'garage_photo'}
                      onChange={(e) => handleUploadKybDoc(e, 'garage_photo')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <form onSubmit={handleSaveKybInfo} className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200 items-end">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Link Google Maps Garasi
                  </label>
                  <input
                    type="url"
                    required
                    value={googleMapsUrl}
                    onChange={(e) => setGoogleMapsUrl(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Nomor NIB / Izin Usaha (Opsional)
                  </label>
                  <input
                    type="text"
                    value={nibNumber}
                    onChange={(e) => setNibNumber(e.target.value)}
                    placeholder="Contoh: 1234567890123"
                    className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:ring-2 focus:ring-[#0F52BA] outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingKyb}
                  className="px-5 py-2.5 bg-[#0F52BA] hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm disabled:opacity-50 transition"
                >
                  {savingKyb ? 'Menyimpan...' : 'Simpan & Ajukan Verifikasi'}
                </button>
              </form>
            </div>
          </div>
        )}

      </main>
    </div>
  )

}