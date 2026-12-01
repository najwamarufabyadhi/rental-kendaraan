import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateBookingTotals,
  calculateRatingSummary,
  calculateRentalDays,
  formatWhatsAppPhone,
  hasDateRangeConflict,
  maskReviewerName,
  validateBookingDates,
} from '../lib/booking-utils.ts'

describe('calculateRentalDays', () => {
  it('returns 1 day when startDate equals endDate', () => {
    assert.equal(calculateRentalDays('2026-12-10', '2026-12-10'), 1)
  })

  it('returns inclusive day count across multiple days', () => {
    assert.equal(calculateRentalDays('2026-12-10', '2026-12-12'), 3)
  })

  it('returns 0 when endDate is before startDate or format is invalid', () => {
    assert.equal(calculateRentalDays('2026-12-12', '2026-12-10'), 0)
    assert.equal(calculateRentalDays('invalid', '2026-12-10'), 0)
  })
})

describe('validateBookingDates', () => {
  const today = '2026-12-01'

  it('accepts valid future or same-day date ranges', () => {
    assert.equal(validateBookingDates('2026-12-01', '2026-12-03', today), null)
    assert.equal(validateBookingDates('2026-12-05', '2026-12-05', today), null)
  })

  it('rejects past start dates', () => {
    assert.equal(
      validateBookingDates('2026-11-30', '2026-12-02', today),
      'Tanggal mulai sewa tidak boleh di masa lalu.'
    )
  })

  it('rejects end dates before start dates', () => {
    assert.equal(
      validateBookingDates('2026-12-05', '2026-12-03', today),
      'Tanggal selesai harus sama atau setelah tanggal mulai sewa.'
    )
  })

  it('rejects malformed date strings', () => {
    assert.equal(
      validateBookingDates('01-12-2026', '2026-12-03', today),
      'Format tanggal tidak valid.'
    )
  })
})

describe('calculateBookingTotals', () => {
  it('includes deposit for self_drive service', () => {
    const result = calculateBookingTotals({
      dailyRate: 150000,
      depositAmount: 300000,
      serviceType: 'self_drive',
      startDate: '2026-12-10',
      endDate: '2026-12-12',
    })

    assert.deepEqual(result, {
      totalDays: 3,
      basePrice: 450000,
      depositAmount: 300000,
      grandTotal: 750000,
    })
  })

  it('waives deposit for with_driver service', () => {
    const result = calculateBookingTotals({
      dailyRate: 500000,
      depositAmount: 300000,
      serviceType: 'with_driver',
      startDate: '2026-12-10',
      endDate: '2026-12-11',
    })

    assert.deepEqual(result, {
      totalDays: 2,
      basePrice: 1000000,
      depositAmount: 0,
      grandTotal: 1000000,
    })
  })
})

describe('hasDateRangeConflict', () => {
  const bookedDates = ['2026-12-10', '2026-12-11', '2026-12-15']

  it('detects conflict when range overlaps a booked date', () => {
    assert.equal(hasDateRangeConflict('2026-12-09', '2026-12-12', bookedDates), true)
    assert.equal(hasDateRangeConflict('2026-12-11', '2026-12-11', bookedDates), true)
  })

  it('returns false when range is completely free', () => {
    assert.equal(hasDateRangeConflict('2026-12-12', '2026-12-14', bookedDates), false)
  })
})

describe('formatWhatsAppPhone', () => {
  it('converts leading 0 or 8 into 62 prefix', () => {
    assert.equal(formatWhatsAppPhone('0812-3456-7890'), '6281234567890')
    assert.equal(formatWhatsAppPhone('81234567890'), '6281234567890')
    assert.equal(formatWhatsAppPhone('+62 812 3456 7890'), '6281234567890')
  })
})

describe('calculateRatingSummary', () => {
  it('calculates rounded average and count from valid ratings', () => {
    assert.deepEqual(calculateRatingSummary([5, 4, 5, null, undefined]), {
      averageRating: 4.7,
      reviewCount: 3,
    })
  })

  it('returns zero summary when no valid ratings exist', () => {
    assert.deepEqual(calculateRatingSummary([null, 0, 6]), {
      averageRating: 0,
      reviewCount: 0,
    })
  })
})

describe('maskReviewerName', () => {
  it('masks last name while keeping first name readable', () => {
    assert.equal(maskReviewerName('Budi Santoso'), 'Budi S.')
    assert.equal(maskReviewerName('Andi'), 'Andi')
    assert.equal(maskReviewerName(''), 'Penyewa Terverifikasi')
  })
})
