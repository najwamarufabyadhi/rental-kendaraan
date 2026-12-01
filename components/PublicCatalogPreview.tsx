'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { calculateRatingSummary, filterAndSortVehicles } from '@/lib/booking-utils'

interface PublicVehicle {
  id: string
  category: 'motorcycle' | 'car'
  brand: string
  model: string
  year: number
  transmission: 'automatic' | 'manual'
  daily_rate: number
  with_driver: boolean
  image_url: string | null
  vehicle_images?: {
    image_url: string
    is_primary: boolean
  }[]
  vendors: {
    business_name: string
    city: string
    verification_status?: string | null
  } | null
}

export function PublicCatalogPreview() {
  const [vehicles, setVehicles] = useState<PublicVehicle[]>([])
  const [ratingMap, setRatingMap] = useState<
    Record<string, { averageRating: number; reviewCount: number }>
  >({})
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState<'all' | 'motorcycle' | 'car'>('all')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const fetchPublicFleet = async () => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('vehicles')
        .select(`
          id,
          category,
          brand,
          model,
          year,
          transmission,
          daily_rate,
          with_driver,
          image_url,
          vehicle_images (
            image_url,
            is_primary
          ),
          vendors (
            business_name,
            city,
            verification_status
          )
        `)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(12)

      if (!error && data) {
        const verifiedOnly = (data as unknown as PublicVehicle[]).filter(
          (v) => !v.vendors?.verification_status || v.vendors.verification_status === 'verified'
        )
        setVehicles(verifiedOnly)
      }

      const { data: rpcRatings, error: rpcError } = await supabase.rpc(
        'get_vehicle_rating_summaries'
      )
      if (!rpcError && Array.isArray(rpcRatings)) {
        const mapped: Record<string, { averageRating: number; reviewCount: number }> = {}
        rpcRatings.forEach(
          (row: { vehicle_id: string; average_rating: number; review_count: number }) => {
            mapped[row.vehicle_id] = {
              averageRating: Number(row.average_rating) || 0,
              reviewCount: Number(row.review_count) || 0,
            }
          }
        )
        setRatingMap(mapped)
      } else {
        const { data: rawRatings } = await supabase
          .from('bookings')
          .select('vehicle_id, rating')
          .not('rating', 'is', null)

        if (rawRatings) {
          const grouped: Record<string, number[]> = {}
          rawRatings.forEach((row: { vehicle_id: string; rating: number | null }) => {
            if (typeof row.rating === 'number') {
              if (!grouped[row.vehicle_id]) grouped[row.vehicle_id] = []
              grouped[row.vehicle_id].push(row.rating)
            }
          })
          const mapped: Record<string, { averageRating: number; reviewCount: number }> = {}
          Object.entries(grouped).forEach(([vid, list]) => {
            mapped[vid] = calculateRatingSummary(list)
          })
          setRatingMap(mapped)
        }
      }

      setLoading(false)
    }

    fetchPublicFleet()
  }, [])

  const displayed = filterAndSortVehicles(vehicles, {
    category,
    transmission: 'all',
    serviceOption: 'all',
    searchQuery: query,
    sortBy: 'newest',
    ratingMap,
  }).slice(0, 6)

  return (
    <section id="katalog-publik" className="w-full max-w-7xl mx-auto px-6 pb-16 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-t border-slate-200 pt-12">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#0F52BA]">
            Jelajahi Armada Tersedia
          </span>
          <h2 className="text-2xl md:text-3xl font-black text-slate-900 mt-1">
            Katalog Pilihan Motor & Mobil
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Lihat ketersediaan kalender dan ulasan penyewa sebelum masuk atau mendaftar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'motorcycle', 'car'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                category === cat
                  ? 'bg-[#0F52BA] text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat === 'all' ? 'Semua' : cat === 'motorcycle' ? '🏍️ Motor' : '🚗 Mobil'}
            </button>
          ))}
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari unit / kota..."
            className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F52BA]"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 bg-white rounded-2xl border border-slate-200/80 animate-pulse"
            />
          ))}
        </div>
      ) : displayed.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700">
            Belum ada unit armada yang cocok untuk ditampilkan.
          </p>
          <p className="text-xs text-slate-500">
            Daftar sebagai mitra vendor atau masuk untuk melihat katalog lengkap.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayed.map((item) => {
            const primaryImg =
              item.vehicle_images?.find((img) => img.is_primary)?.image_url ||
              item.vehicle_images?.[0]?.image_url ||
              item.image_url
            const rating = ratingMap[item.id]

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between hover:shadow-lg transition"
              >
                <div>
                  {primaryImg ? (
                    <div className="relative w-full h-44 rounded-xl mb-4 overflow-hidden bg-slate-100">
                      <img
                        src={primaryImg}
                        alt={`${item.brand} ${item.model}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase bg-white/90 text-slate-800">
                        {item.category === 'motorcycle' ? 'Motor' : 'Mobil'}
                      </span>
                    </div>
                  ) : (
                    <div className="w-full h-44 rounded-xl mb-4 bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                      Foto tidak tersedia
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-semibold capitalize">
                      {item.year} • {item.transmission}
                    </span>
                    {item.vendors?.city && (
                      <span className="font-bold text-[#0F52BA] bg-blue-50 px-2 py-0.5 rounded-md">
                        📍 {item.vendors.city}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-black text-slate-900 mt-2">
                    {item.brand} {item.model}
                  </h3>

                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    {rating && rating.reviewCount > 0 ? (
                      <span className="font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md text-[11px]">
                        ★ {rating.averageRating.toFixed(1)} ({rating.reviewCount})
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                        ★ Unit Baru
                      </span>
                    )}
                    <span className="text-slate-500 font-medium">
                      {item.vendors?.business_name}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <p className="text-base font-black text-slate-900">
                    Rp {item.daily_rate.toLocaleString('id-ID')}
                    <span className="text-xs font-normal text-slate-500">/hari</span>
                  </p>
                  <Link
                    href={`/vehicles/${item.id}`}
                    className="px-4 py-2 bg-[#0F52BA] hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition"
                  >
                    Cek Jadwal →
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
