// This address is the MacBook's Wi-Fi LAN address, also shown by ifconfig en0.
// The packaged application uses this origin directly: no Vite proxy is present.
export const API_ORIGIN = 'http://192.168.1.142:8080'
export const MEDIA_ORIGIN = 'http://192.168.1.142:9000'

export const IS_TAURI = '__TAURI_INTERNALS__' in window
export const API_BASE = IS_TAURI ? API_ORIGIN : ''

export function mediaURL(raw: string): string {
  if (!raw) return ''
  if (raw.startsWith('/stylometry/')) return IS_TAURI ? `${MEDIA_ORIGIN}${raw}` : `/s3${raw}`
  try {
    const url = new URL(raw)
    if (url.port === '9000' && url.pathname.startsWith('/stylometry/')) {
      return IS_TAURI ? `${MEDIA_ORIGIN}${url.pathname}` : `/s3${url.pathname}`
    }
    return raw
  } catch {
    return raw
  }
}
