export type ServiceType = 'self_drive' | 'with_driver'

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

/**
 * Menghitung jumlah hari sewa inklusif (tanggal yang sama = 1 hari).
 * Mengembalikan 0 jika format tidak valid atau endDate < startDate.
 */
export function calculateRentalDays(startDate: string, endDate: string): number {
  if (!DATE_REGEX.test(startDate) || !DATE_REGEX.test(endDate)) return 0

  const start = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0
  if (end < start) return 0

  const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
  return diffDays > 0 ? diffDays : 0
}

/**
 * Memvalidasi rentang tanggal pemesanan terhadap tanggal hari ini.
 * Mengembalikan pesan error atau null jika valid.
 */
export function validateBookingDates(
  startDate: string,
  endDate: string,
  todayStr: string = new Date().toISOString().split('T')[0]
): string | null {
  if (!DATE_REGEX.test(startDate) || !DATE_REGEX.test(endDate)) {
    return 'Format tanggal tidak valid.'
  }

  const start = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Tanggal tidak valid.'
  }

  if (startDate < todayStr) {
    return 'Tanggal mulai sewa tidak boleh di masa lalu.'
  }

  if (end < start) {
    return 'Tanggal selesai harus sama atau setelah tanggal mulai sewa.'
  }

  return null
}

/**
 * Menghitung rincian biaya sewa secara deterministik.
 * Deposit hanya dikenakan untuk layanan lepas kunci (self_drive).
 */
export function calculateBookingTotals(params: {
  dailyRate: number
  depositAmount: number
  serviceType: ServiceType
  startDate: string
  endDate: string
}) {
  const totalDays = calculateRentalDays(params.startDate, params.endDate)
  const dailyRate = Math.max(0, Number(params.dailyRate) || 0)
  const depositAmount =
    params.serviceType === 'self_drive' ? Math.max(0, Number(params.depositAmount) || 0) : 0
  const basePrice = totalDays * dailyRate
  const grandTotal = basePrice + depositAmount

  return {
    totalDays,
    basePrice,
    depositAmount,
    grandTotal,
  }
}

/**
 * Mengecek apakah terdapat tanggal yang sudah dibooking di dalam rentang [startDate, endDate].
 */
export function hasDateRangeConflict(
  startDate: string,
  endDate: string,
  bookedDates: string[]
): boolean {
  if (!startDate || !endDate || endDate < startDate) return false
  return bookedDates.some((bDate) => bDate >= startDate && bDate <= endDate)
}

/**
 * Menormalisasi nomor telepon Indonesia menjadi format WhatsApp internasional (62...).
 */
export function formatWhatsAppPhone(phone: string): string {
  const clean = phone.replace(/[^0-9]/g, '')
  if (!clean) return ''
  if (clean.startsWith('0')) return `62${clean.slice(1)}`
  if (clean.startsWith('8')) return `62${clean}`
  return clean
}

/**
 * Menghitung rata-rata rating (1 angka desimal) dan jumlah ulasan valid (1..5).
 */
export function calculateRatingSummary(
  ratings: Array<number | null | undefined>
): { averageRating: number; reviewCount: number } {
  const valid = ratings.filter(
    (r): r is number => typeof r === 'number' && Number.isFinite(r) && r >= 1 && r <= 5
  )

  if (valid.length === 0) {
    return { averageRating: 0, reviewCount: 0 }
  }

  const sum = valid.reduce((acc, val) => acc + val, 0)
  const averageRating = Math.round((sum / valid.length) * 10) / 10

  return {
    averageRating,
    reviewCount: valid.length,
  }
}

/**
 * Menyamarkan nama belakang penyewa untuk privasi di daftar ulasan publik.
 * Contoh: "Budi Santoso" -> "Budi S."
 */
export function maskReviewerName(name?: string | null): string {
  const trimmed = (name || '').trim()
  if (!trimmed) return 'Penyewa Terverifikasi'
  const parts = trimmed.split(/\s+/)
  if (parts.length === 1) return parts[0]
  return `${parts[0]} ${parts[1].charAt(0).toUpperCase()}.`
}

