// ───────────────────────────────────────────────────────────────────────────
// Formatting helpers shared across pages.
// ───────────────────────────────────────────────────────────────────────────

/** Format a number as Indonesian Rupiah, e.g. 900000 → "Rp 900.000". */
export const formatIDR = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value)

/** Format a plain count with Indonesian thousand separators, e.g. 1500 → "1.500". */
export const formatCount = (value) => new Intl.NumberFormat('id-ID').format(value ?? 0)

const WIB_TIMEZONE = 'Asia/Jakarta'

/** Format an ISO date/time in WIB, e.g. "12 Agustus 2026 pukul 09.00". */
export const formatEventDate = (iso) =>
  iso
    ? new Intl.DateTimeFormat('id-ID', {
        timeZone: WIB_TIMEZONE,
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso))
    : null

/** Format an ISO date only in WIB, e.g. "12 Agustus 2026". */
export const formatEventDay = (iso) =>
  iso
    ? new Intl.DateTimeFormat('id-ID', {
        timeZone: WIB_TIMEZONE,
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(iso))
    : null

/** Compact ISO date in WIB for tight spaces (badges), e.g. "12 Agu". */
export const formatEventShortDate = (iso) =>
  iso
    ? new Intl.DateTimeFormat('id-ID', {
        timeZone: WIB_TIMEZONE,
        day: 'numeric',
        month: 'short',
      }).format(new Date(iso))
    : null
