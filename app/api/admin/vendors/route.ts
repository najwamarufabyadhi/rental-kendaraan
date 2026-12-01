import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

interface AdminVendorUpdatePayload {
  vendorId?: string
  verificationStatus?: 'pending' | 'verified' | 'rejected' | 'suspended'
  verificationNotes?: string
}

const VALID_STATUSES = new Set(['pending', 'verified', 'rejected', 'suspended'])

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    if (profile?.role !== 'admin') {
      return NextResponse.json(
        { error: 'Hanya Admin platform yang dapat memverifikasi mitra vendor.' },
        { status: 403 }
      )
    }

    const body = (await request.json()) as AdminVendorUpdatePayload
    const { vendorId, verificationStatus, verificationNotes } = body

    if (!vendorId || !verificationStatus || !VALID_STATUSES.has(verificationStatus)) {
      return NextResponse.json({ error: 'Payload verifikasi tidak valid.' }, { status: 400 })
    }

    const updatePayload: Record<string, any> = {
      verification_status: verificationStatus,
      verification_notes: verificationNotes?.trim() || null,
      verified_at: verificationStatus === 'verified' ? new Date().toISOString() : null,
    }

    const { data: updated, error: updateError } = await supabase
      .from('vendors')
      .update(updatePayload)
      .eq('id', vendorId)
      .select()
      .single()

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 })
    }

    return NextResponse.json({ vendor: updated })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Terjadi kesalahan pada server.' },
      { status: 500 }
    )
  }
}
