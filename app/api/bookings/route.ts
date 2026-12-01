import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

interface CreateBookingPayload {
  vehicleId?: string
  serviceType?: 'self_drive' | 'with_driver'
  startDate?: string
  endDate?: string
  pickupLocation?: string
  agreePhysicalIds?: boolean
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Anda harus masuk terlebih dahulu untuk membuat pesanan.' },
        { status: 401 }
      )
    }

    const body = (await request.json()) as CreateBookingPayload
    const { vehicleId, serviceType, startDate, endDate, pickupLocation, agreePhysicalIds } = body

    if (!vehicleId || !serviceType || !startDate || !endDate) {
      return NextResponse.json(
        { error: 'Data pesanan tidak lengkap.' },
        { status: 400 }
      )
    }

    if (serviceType !== 'self_drive' && serviceType !== 'with_driver') {
      return NextResponse.json(
        { error: 'Jenis layanan tidak valid.' },
        { status: 400 }
      )
    }

    if (!agreePhysicalIds) {
      return NextResponse.json(
        { error: 'Anda wajib menyetujui persyaratan penyerahan 2 identitas fisik asli.' },
        { status: 400 }
      )
    }

    if (!DATE_REGEX.test(startDate) || !DATE_REGEX.test(endDate)) {
      return NextResponse.json(
        { error: 'Format tanggal tidak valid.' },
        { status: 400 }
      )
    }

    const start = new Date(`${startDate}T00:00:00Z`)
    const end = new Date(`${endDate}T00:00:00Z`)
    const todayStr = new Date().toISOString().split('T')[0]

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return NextResponse.json(
        { error: 'Tanggal tidak valid.' },
        { status: 400 }
      )
    }

    if (startDate < todayStr) {
      return NextResponse.json(
        { error: 'Tanggal mulai sewa tidak boleh di masa lalu.' },
        { status: 400 }
      )
    }

    if (end < start) {
      return NextResponse.json(
        { error: 'Tanggal selesai harus sama atau setelah tanggal mulai sewa.' },
        { status: 400 }
      )
    }

    const totalDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1

    const { data: vehicle, error: vehicleError } = await supabase
      .from('vehicles')
      .select('id, vendor_id, daily_rate, deposit_amount, status, vendors(address)')
      .eq('id', vehicleId)
      .single()

    if (vehicleError || !vehicle) {
      return NextResponse.json(
        { error: 'Kendaraan tidak ditemukan.' },
        { status: 404 }
      )
    }

    if (vehicle.status && vehicle.status !== 'available') {
      return NextResponse.json(
        { error: 'Unit kendaraan sedang tidak tersedia untuk disewa.' },
        { status: 409 }
      )
    }

    const { data: isAvailable, error: rpcError } = await supabase.rpc(
      'check_vehicle_availability',
      {
        p_vehicle_id: vehicle.id,
        p_start_date: startDate,
        p_end_date: endDate,
      }
    )

    if (rpcError) {
      return NextResponse.json(
        { error: 'Gagal mengecek ketersediaan: ' + rpcError.message },
        { status: 500 }
      )
    }

    if (!isAvailable) {
      return NextResponse.json(
        { error: 'Maaf, unit ini sudah dibooking pada rentang tanggal tersebut. Silakan pilih tanggal lain.' },
        { status: 409 }
      )
    }

    const dailyRate = Number(vehicle.daily_rate) || 0
    const depositAmount = serviceType === 'self_drive' ? Number(vehicle.deposit_amount) || 0 : 0
    const basePrice = totalDays * dailyRate
    const grandTotal = basePrice + depositAmount

    const vendorAddress = Array.isArray(vehicle.vendors)
      ? vehicle.vendors[0]?.address
      : (vehicle.vendors as { address?: string } | null)?.address

    const resolvedPickupLocation =
      serviceType === 'with_driver'
        ? (pickupLocation?.trim() || vendorAddress || '')
        : (vendorAddress || '')

    const { data: booking, error: insertError } = await supabase
      .from('bookings')
      .insert({
        customer_id: user.id,
        vehicle_id: vehicle.id,
        vendor_id: vehicle.vendor_id,
        service_type: serviceType,
        start_date: startDate,
        end_date: endDate,
        total_days: totalDays,
        base_price: basePrice,
        deposit_amount: depositAmount,
        grand_total: grandTotal,
        pickup_location: resolvedPickupLocation,
        status: 'pending_payment',
      })
      .select('id, grand_total, total_days, status')
      .single()

    if (insertError) {
      return NextResponse.json(
        { error: 'Gagal membuat pesanan: ' + insertError.message },
        { status: 400 }
      )
    }

    return NextResponse.json({ booking }, { status: 201 })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Terjadi kesalahan pada server.' },
      { status: 500 }
    )
  }
}
