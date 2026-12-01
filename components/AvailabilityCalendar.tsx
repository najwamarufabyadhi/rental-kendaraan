'use client'

import React from 'react'

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

interface AvailabilityCalendarProps {
  calendarYear: number
  calendarMonth: number
  bookedDates: string[]
  startDate: string
  endDate: string
  onPrevMonth: () => void
  onNextMonth: () => void
  onSelectDate: (dateStr: string) => void
}

export function AvailabilityCalendar({
  calendarYear,
  calendarMonth,
  bookedDates,
  startDate,
  endDate,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
}: AvailabilityCalendarProps) {
  const firstDayIndex = new Date(calendarYear, calendarMonth, 1).getDay()
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate()
  const todayStr = new Date().toISOString().split('T')[0]

  return (
    <div className="p-5 bg-gradient-to-br from-slate-50 to-blue-50/40 rounded-2xl border border-blue-100 space-y-4">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <span>📅</span> Kalender Ketersediaan Armada
          </h3>
          <p className="text-[11px] text-slate-500">
            Klik tanggal pada kalender untuk memilih jadwal sewa Anda secara langsung.
          </p>
        </div>

        {/* Navigasi Bulan */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onPrevMonth}
            className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-700 font-bold transition shadow-sm"
            title="Bulan Sebelumnya"
          >
            ‹
          </button>
          <span className="text-xs font-black text-[#0F52BA] px-2 min-w-28 text-center bg-white py-1 rounded-lg border border-slate-200 shadow-sm">
            {MONTH_NAMES[calendarMonth]} {calendarYear}
          </span>
          <button
            type="button"
            onClick={onNextMonth}
            className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-700 font-bold transition shadow-sm"
            title="Bulan Berikutnya"
          >
            ›
          </button>
        </div>
      </div>

      {/* Indikator Warna (Legend) */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] pt-1">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300"></span>
          <span className="text-slate-600 font-medium">Tersedia (Bebas)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-100 border border-rose-300"></span>
          <span className="text-slate-600 font-medium">Sudah Dibooking</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#0F52BA]"></span>
          <span className="text-slate-600 font-medium">Pilihan Jadwal Anda</span>
        </div>
      </div>

      {/* Grid Kalender 7 Hari */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3 shadow-sm overflow-hidden">
        <div className="grid grid-cols-7 gap-1 text-center font-bold text-[11px] text-slate-400 mb-2 border-b border-slate-100 pb-2">
          {DAY_NAMES.map((d, i) => (
            <div key={i} className={i === 0 ? 'text-rose-500' : ''}>
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstDayIndex }).map((_, i) => (
            <div key={`empty-${i}`} className="h-11 rounded-lg"></div>
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1
            const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`

            const isPast = dateStr < todayStr
            const isBooked = bookedDates.includes(dateStr)
            const isSelectedStart = startDate === dateStr
            const isSelectedEnd = endDate === dateStr
            const isInSelectedRange =
              startDate && endDate && dateStr >= startDate && dateStr <= endDate

            let bgClasses =
              'bg-emerald-50/70 border-emerald-200 text-slate-800 hover:bg-emerald-100 hover:border-emerald-300 cursor-pointer'
            let label = 'Tersedia'

            if (isPast) {
              bgClasses = 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed opacity-50'
              label = 'Lewat'
            } else if (isBooked) {
              bgClasses =
                'bg-rose-50 border-rose-200 text-rose-800 cursor-not-allowed font-medium line-through'
              label = 'Disewa'
            } else if (isSelectedStart || isSelectedEnd) {
              bgClasses = 'bg-[#0F52BA] border-[#0F52BA] text-white shadow-md font-black scale-95'
              label = isSelectedStart ? 'Mulai' : 'Selesai'
            } else if (isInSelectedRange) {
              bgClasses = 'bg-blue-100 border-blue-300 text-[#0F52BA] font-bold'
              label = 'Dipilih'
            }

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => !isPast && !isBooked && onSelectDate(dateStr)}
                disabled={isPast || isBooked}
                title={`${dateStr}: ${label}`}
                className={`h-11 rounded-lg border flex flex-col items-center justify-center transition p-0.5 text-xs relative ${bgClasses}`}
              >
                <span className="text-[12px] leading-none">{dayNum}</span>
                <span className="text-[8px] leading-tight scale-90 uppercase mt-0.5">
                  {label}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
