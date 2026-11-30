'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { FiGlobe, FiArrowLeft, FiArrowRight, FiXCircle } from 'react-icons/fi'
import Page from '../../../components/layout/Page'
import BrandMark from '../../../components/layout/BrandMark'
import CheckoutSteps from '../../../components/layout/CheckoutSteps'
import { useCart } from '../../../context/cart'
import { useAuth, loginUrl } from '../../../context/auth'
import { api } from '../../../lib/api'
import { setCachedOrder } from '../../../lib/checkoutOrderCache'
import { peekSelectedCartItemIds, takeSelectedCartItemIds } from '../../../lib/checkoutSelectionCache'

/**
 * Checkout step 1 — collect orderer info and create the order. From here the
 * customer uploads files (/bayar/upload) and only then consults on WhatsApp
 * (/bayar/konsultasi) — order created early so there's already an order_no +
 * item list for the admin to reference once the consultation happens.
 *
 * Also doubles as the "Ubah data pemesan" edit screen reached later from the
 * payment page (?order_no=...) — only the name can be corrected there.
 */
function OrdererDataInner() {
  const searchParams = useSearchParams()
  const editOrderNo = searchParams.get('order_no')
  const isEdit = Boolean(editOrderNo)

  const { detailed, ready } = useCart()
  const { user, ready: authReady } = useAuth()
  const router = useRouter()

  const [guest, setGuest] = useState({ guest_name: '', guest_phone: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const [order, setOrder] = useState(null)
  const [orderLoading, setOrderLoading] = useState(isEdit)
  const [orderError, setOrderError] = useState(null)

  // Edit mode: load the existing order and pre-fill from it.
  useEffect(() => {
    if (!isEdit || !user) return
    let cancelled = false
    api.orders
      .show(editOrderNo)
      .then((data) => {
        if (cancelled) return
        setOrder(data)
        setGuest({
          guest_name: data.guest_name || '',
          guest_phone: data.guest_phone || user.phone || '',
        })
      })
      .catch((err) => {
        if (!cancelled) setOrderError(err.message || 'Pesanan tidak ditemukan.')
      })
      .finally(() => {
        if (!cancelled) setOrderLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [isEdit, editOrderNo, user])

  // Checkout is account-only — bounce a logged-out visitor to login.
  useEffect(() => {
    if (authReady && !user) {
      router.replace(loginUrl(isEdit ? `/bayar/data?order_no=${editOrderNo}` : '/bayar/data'))
    }
  }, [authReady, user, router, isEdit, editOrderNo])

  // Reached with an empty cart (e.g. direct URL / refresh) — irrelevant in
  // edit mode, where there's an existing order instead of a cart to draw from.
  useEffect(() => {
    if (!isEdit && user && ready && detailed.length === 0) router.replace('/keranjang')
  }, [isEdit, user, ready, detailed.length, router])

  // Pre-fill name & WhatsApp phone from the logged-in account as a convenience
  // for a fresh order — still editable. Edit mode pre-fills from the order instead.
  useEffect(() => {
    if (isEdit || !user) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- prefills from the account once auth resolves, still user-editable
    setGuest((g) => ({
      ...g,
      guest_name: g.guest_name || user.name || '',
      guest_phone: g.guest_phone || user.phone || '',
    }))
  }, [isEdit, user])

  if (!authReady || !user) return null
  if (isEdit && orderLoading) return null
  if (!isEdit && (!ready || detailed.length === 0)) return null

  const peekedIds = isEdit ? null : peekSelectedCartItemIds()
  const checkoutItems =
    peekedIds && peekedIds.length > 0
      ? detailed.filter((it) => peekedIds.includes(it.cartItemId))
      : detailed
  const hasEvent = isEdit
    ? Boolean(order?.has_event_items || order?.items?.some((it) => it.item_type === 'event'))
    : checkoutItems.some((it) => it.itemType === 'event')
  const isEventOnly = isEdit
    ? Boolean(order?.is_event_only)
    : checkoutItems.length > 0 && checkoutItems.every((it) => it.itemType === 'event')
  const isFreeOnly = !isEdit && isEventOnly && checkoutItems.every((it) => (it.price ?? 0) === 0)

  if (isEdit && orderError) {
    return (
      <Page title="Pesanan Tidak Ditemukan — ECC-BTS">
        <div className="pay-done">
          <FiXCircle className="pay-done__ic" style={{ color: 'var(--color-danger)' }} />
          <h1>Pesanan Tidak Ditemukan</h1>
          <p>{orderError}</p>
          <div className="pay-done__actions">
            <Link href="/keranjang" className="btn btn--blue btn--lg">
              Kembali ke Keranjang
            </Link>
          </div>
        </div>
      </Page>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(null)

    if (!guest.guest_name.trim()) {
      setError('Nama wajib diisi.')
      return
    }
    if (hasEvent && !guest.guest_phone.trim()) {
      setError('Nomor WhatsApp wajib diisi untuk pendaftaran kegiatan.')
      return
    }

    setBusy(true)
    try {
      const payload = {
        guest_name: guest.guest_name.trim(),
        ...(guest.guest_phone.trim() ? { guest_phone: guest.guest_phone.trim() } : {}),
      }

      if (isEdit) {
        const updated = await api.orders.update(editOrderNo, payload)
        setCachedOrder(updated)
        router.push(`/bayar?order_no=${encodeURIComponent(editOrderNo)}`)
      } else {
        const cartItemIds = takeSelectedCartItemIds()
        const created = await api.orders.create({
          ...payload,
          ...(cartItemIds && cartItemIds.length > 0 ? { cart_item_ids: cartItemIds } : {}),
        })
        setCachedOrder(created)
        if (created.status === 'paid') {
          // Free event-only order — already paid, go to success
          router.push(`/bayar?order_no=${encodeURIComponent(created.order_no)}`)
        } else if (created.status === 'pending') {
          // Event-only order with price — skip upload & consultation, go directly to payment
          router.push(`/bayar?order_no=${encodeURIComponent(created.order_no)}`)
        } else {
          // Service order or mixed — go through upload flow
          router.push(`/bayar/upload?order_no=${encodeURIComponent(created.order_no)}`)
        }
      }
    } catch (err) {
      setError(err.message || 'Gagal menyimpan data pemesan. Coba lagi.')
      setBusy(false)
    }
  }

  return (
    <Page title={isEdit ? 'Ubah Data Pemesan — ECC-BTS' : 'Data Pemesan — ECC-BTS'}>
      <form className="pay-page pay-page--single" onSubmit={submit}>
        {/* ---------------------------------------------------- main column */}
        <div className="pay-main">
          <header className="pay-head">
            <BrandMark />
            <span className="pay-locale">
              <FiGlobe /> Bahasa Indonesia
            </span>
          </header>

          <CheckoutSteps active={1} eventOnly={isEventOnly} />

          {error && <p className="auth-modal__error">{error}</p>}

          <h2 className="pay-section-label">Data Pemesan</h2>
          <div className="field">
            <label htmlFor="guest_name">Nama Lengkap</label>
            <input
              id="guest_name"
              required
              value={guest.guest_name}
              onChange={(e) => setGuest({ ...guest, guest_name: e.target.value })}
              placeholder="Nama Anda"
            />
          </div>

          {hasEvent && (
            <div className="field">
              <label htmlFor="guest_phone">No. WhatsApp Aktif</label>
              <input
                id="guest_phone"
                type="tel"
                required
                value={guest.guest_phone}
                onChange={(e) => setGuest({ ...guest, guest_phone: e.target.value })}
                placeholder="08xxxxxxxxxx"
              />
              <small className="field__hint">
                Wajib diisi untuk verifikasi peserta &amp; koordinasi panitia di lokasi kegiatan.
              </small>
            </div>
          )}

          {!isEdit && (
            <p className="pay-section-hint">
              {isFreeOnly
                ? 'Pendaftaran kegiatan gratis akan langsung dikonfirmasi setelah data pemesan disimpan.'
                : isEventOnly
                  ? 'Setelah ini Anda akan langsung diarahkan ke halaman pembayaran.'
                  : 'Setelah ini Anda akan diarahkan untuk mengunggah file/dokumen pesanan, lalu konsultasi singkat lewat WhatsApp.'}
            </p>
          )}

          <button type="submit" className="btn btn--primary btn--block btn--lg pay-confirm" disabled={busy}>
            {busy
              ? 'Menyimpan…'
              : isEdit
                ? 'Simpan & Kembali ke Pembayaran'
                : isFreeOnly
                  ? 'Konfirmasi Pendaftaran'
                  : isEventOnly
                    ? 'Lanjut ke Pembayaran'
                    : 'Lanjut Unggah File'}{' '}
            {!busy && <FiArrowRight />}
          </button>

          <Link
            href={isEdit ? `/bayar?order_no=${encodeURIComponent(editOrderNo)}` : '/keranjang'}
            className="pay-back"
          >
            <FiArrowLeft /> {isEdit ? 'Batal, kembali ke pembayaran' : 'Kembali ke keranjang'}
          </Link>
        </div>
      </form>
    </Page>
  )
}

export default function OrdererData() {
  return (
    <Suspense fallback={null}>
      <OrdererDataInner />
    </Suspense>
  )
}
