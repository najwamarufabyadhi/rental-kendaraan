'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useToast } from '@/components/ToastProvider'

interface RealtimeBookingNotifierProps {
  role: 'customer' | 'vendor'
  filterId: string | null
  onBookingChange?: () => void
}

const STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Menunggu Pembayaran',
  confirmed: 'Dikonfirmasi Vendor',
  in_use: 'Sedang Digunakan',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
}

export function RealtimeBookingNotifier({
  role,
  filterId,
  onBookingChange,
}: RealtimeBookingNotifierProps) {
  const { showToast } = useToast()

  useEffect(() => {
    if (!filterId) return

    const supabase = createClient()
    const filterColumn = role === 'customer' ? 'customer_id' : 'vendor_id'

    const channel = supabase
      .channel(`bookings-${role}-${filterId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookings',
          filter: `${filterColumn}=eq.${filterId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' && role === 'vendor') {
            showToast('Pesanan baru masuk! Silakan periksa daftar pesanan.', 'info')
          } else if (payload.eventType === 'UPDATE') {
            const nextStatus = (payload.new as { status?: string })?.status
            const prevStatus = (payload.old as { status?: string })?.status
            const nextProof = (payload.new as { payment_proof_url?: string | null })?.payment_proof_url
            const prevProof = (payload.old as { payment_proof_url?: string | null })?.payment_proof_url

            if (role === 'vendor' && nextProof && nextProof !== prevProof) {
              showToast('Penyewa baru saja mengunggah bukti pembayaran.', 'info')
            } else if (nextStatus && nextStatus !== prevStatus) {
              const label = STATUS_LABELS[nextStatus] || nextStatus
              showToast(`Status pesanan diperbarui: ${label}`, 'info')
            }
          }

          onBookingChange?.()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [role, filterId, onBookingChange, showToast])

  return null
}
