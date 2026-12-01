'use client'

import React from 'react'
import { calculateRatingSummary, maskReviewerName } from '@/lib/booking-utils'

export interface VehicleReviewItem {
  id: string
  rating: number
  review_comment?: string | null
  created_at: string
  reviewer_name?: string | null
}

interface VehicleReviewsSectionProps {
  reviews: VehicleReviewItem[]
}

export function VehicleReviewsSection({ reviews }: VehicleReviewsSectionProps) {
  const { averageRating, reviewCount } = calculateRatingSummary(
    reviews.map((r) => r.rating)
  )

  const renderStars = (score: number) => {
    const rounded = Math.round(score)
    return '★'.repeat(rounded) + '☆'.repeat(Math.max(0, 5 - rounded))
  }

  return (
    <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200/80 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <span>⭐</span> Ulasan & Rating Penyewa
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Penilaian asli dari pelanggan yang telah menyelesaikan penyewaan unit ini.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 px-4 py-2.5 rounded-xl self-start sm:self-auto">
          <span className="text-2xl font-black text-amber-600">
            {reviewCount > 0 ? averageRating.toFixed(1) : '—'}
          </span>
          <div>
            <p className="text-xs font-bold text-amber-500 tracking-wider">
              {reviewCount > 0 ? renderStars(averageRating) : '☆☆☆☆☆'}
            </p>
            <p className="text-[11px] font-semibold text-slate-600">
              {reviewCount > 0 ? `${reviewCount} ulasan terverifikasi` : 'Belum ada ulasan'}
            </p>
          </div>
        </div>
      </div>

      {reviewCount === 0 ? (
        <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-1.5">
          <p className="text-2xl">💬</p>
          <p className="text-sm font-bold text-slate-700">Belum Ada Ulasan</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Jadilah penyewa pertama yang membagikan pengalaman menggunakan armada ini setelah transaksi selesai.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Distribusi Bintang (5 -> 1) */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = reviews.filter((r) => r.rating === star).length
              const pct = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0
              return (
                <div key={star} className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-slate-700 w-7 shrink-0">{star}★</span>
                  <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 w-6 text-right">
                    {count}
                  </span>
                </div>
              )
            })}
          </div>

          {/* Daftar Kartu Ulasan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-[#0F52BA]/10 text-[#0F52BA] font-black text-xs flex items-center justify-center">
                      {maskReviewerName(rev.reviewer_name).charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {maskReviewerName(rev.reviewer_name)}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(rev.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-amber-500 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                    {'★'.repeat(rev.rating)} ({rev.rating}.0)
                  </span>
                </div>

                {rev.review_comment ? (
                  <p className="text-xs text-slate-700 leading-relaxed pt-1">
                    &ldquo;{rev.review_comment}&rdquo;
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 italic pt-1">
                    Tidak ada komentar tambahan.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
