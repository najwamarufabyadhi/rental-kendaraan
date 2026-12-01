import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { calculateBookingTotals, validateBookingDates } from '@/lib/booking-utils'

interface CreateBookingPayload {
  vehicleId?: string
  serviceType?: 'self_drive' | 'with_driver'
  startDate?: string
  endDate?: string
  pickupLocation?: string
  agreePhysicalIds?: boolean
}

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

    const dateValidationError = validateBookingDates(startDate, endDate)
    if (dateValidationError) {
      return NextResponse.json({ error: dateValidationError }, { status: 400 })
    }

    const { data: vehicle, error: vehicleError } = await supabase
      .from('vehicles')
      .select('id, vendor_id, daily_rate, deposit_amount, status, vendors(address, verification_status)')
      .eq('id', vehicleId)
      .single()

    if (vehicleError || !vehicle) {
      return NextResponse.json(
        { error: 'Kendaraan tidak ditemukan.' },
        { status: 404 }
      )
    }

    const vendorObj = Array.isArray(vehicle.vendors)
      ? vehicle.vendors[0]
      : (vehicle.vendors as { address?: string; verification_status?: string } | null)

    if (vendorObj?.verification_status && vendorObj.verification_status !== 'verified') {
      return NextResponse.json(
        { error: 'Mitra rental ini belum terverifikasi oleh Admin dan belum dapat menerima pesanan.' },
        { status: 403 }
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

    const { totalDays, basePrice, depositAmount, grandTotal } = calculateBookingTotals({
      dailyRate: Number(vehicle.daily_rate) || 0,
      depositAmount: Number(vehicle.deposit_amount) || 0,
      serviceType,
      startDate,
      endDate,
    })

    const vendorAddress = vendorObj?.address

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
        escrow_status: 'unpaid',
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
