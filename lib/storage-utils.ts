import type { SupabaseClient } from '@supabase/supabase-js'

const PRIVATE_PREFIX = 'private:kyc-documents:'

export function buildPrivateStorageRef(path: string): string {
  return `${PRIVATE_PREFIX}${path}`
}

export function parsePrivateStorageRef(storedValue?: string | null): {
  isPrivate: boolean
  bucket: string
  path: string
} | null {
  if (!storedValue) return null
  if (storedValue.startsWith(PRIVATE_PREFIX)) {
    return {
      isPrivate: true,
      bucket: 'kyc-documents',
      path: storedValue.slice(PRIVATE_PREFIX.length),
    }
  }
  return null
}

/**
 * Mengunggah dokumen sensitif ke private bucket `kyc-documents`.
 * Jika bucket private belum tersedia di project Supabase, otomatis fallback ke `vehicle-images`
 * agar fitur tetap berjalan tanpa gangguan.
 */
export async function uploadSensitiveDocument(
  supabase: SupabaseClient,
  params: {
    userId: string
    fileName: string
    file: File
  }
): Promise<{ storedRef: string; previewUrl: string }> {
  const objectPath = `${params.userId}/${params.fileName}`

  const { error: privateError } = await supabase.storage
    .from('kyc-documents')
    .upload(objectPath, params.file, { upsert: true })

  if (!privateError) {
    const { data: signedData } = await supabase.storage
      .from('kyc-documents')
      .createSignedUrl(objectPath, 3600)

    return {
      storedRef: buildPrivateStorageRef(objectPath),
      previewUrl: signedData?.signedUrl || '',
    }
  }

  // Fallback ke bucket vehicle-images jika kyc-documents belum dimigrasi
  const { error: fallbackError } = await supabase.storage
    .from('vehicle-images')
    .upload(params.fileName, params.file, { upsert: true })

  if (fallbackError) {
    throw fallbackError
  }

  const { data: publicData } = supabase.storage
    .from('vehicle-images')
    .getPublicUrl(params.fileName)

  return {
    storedRef: publicData.publicUrl,
    previewUrl: publicData.publicUrl,
  }
}

/**
 * Mengubah referensi dokumen (baik public URL lama maupun `private:kyc-documents:...`)
 * menjadi URL yang dapat ditampilkan di browser (Signed URL berbatas waktu 1 jam).
 */
export async function resolveSensitiveDocumentUrl(
  supabase: SupabaseClient,
  storedValue?: string | null
): Promise<string | null> {
  if (!storedValue) return null

  const parsed = parsePrivateStorageRef(storedValue)
  if (!parsed) {
    return storedValue
  }

  const { data, error } = await supabase.storage
    .from(parsed.bucket)
    .createSignedUrl(parsed.path, 3600)

  if (error || !data?.signedUrl) {
    return null
  }

  return data.signedUrl
}
