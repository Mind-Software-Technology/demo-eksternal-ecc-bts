'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FiTrash2, FiShoppingCart, FiArrowRight, FiPlus, FiMinus } from 'react-icons/fi'
import Page from '../../../components/layout/Page'
import PageHero from '../../../components/sections/PageHero'
import Reveal from '../../../components/ui/Reveal'
import { useCart } from '../../../context/cart'
import { useAuth, loginUrl } from '../../../context/auth'
import { setSelectedCartItemIds } from '../../../lib/checkoutSelectionCache'
import { formatIDR } from '../../../data/format'

export default function Cart() {
  const { detailed, removeItem, setQty } = useCart()
  const { user, ready: authReady } = useAuth()
  const router = useRouter()

  // Tracked as "unchecked" rather than "checked" so a newly added cart item
  // (never seen before) defaults to selected without needing an effect to
  // seed it — it's just absent from this set.
  const [deselected, setDeselected] = useState(() => new Set())
  // Cart item ids with an in-flight qty request — the +/- buttons disable
  // themselves while pending so rapid clicks can't race: without this, a
  // second click firing before the first PATCH resolves would read the same
  // stale `qty` and net only +1 instead of +2.
  const [qtyPending, setQtyPending] = useState(() => new Set())

  // Cart is account-only — bounce a logged-out visitor to login.
  useEffect(() => {
    if (authReady && !user) router.replace(loginUrl('/keranjang'))
  }, [authReady, user, router])

  if (!authReady || !user) return null

  const changeQty = async (cartItemId, qty) => {
    setQtyPending((prev) => new Set(prev).add(cartItemId))
    try {
      await setQty(cartItemId, qty)
    } finally {
      setQtyPending((prev) => {
        const next = new Set(prev)
        next.delete(cartItemId)
        return next
      })
    }
  }

  const toggleItem = (cartItemId) => {
    setDeselected((prev) => {
      const next = new Set(prev)
      if (next.has(cartItemId)) next.delete(cartItemId)
      else next.add(cartItemId)
      return next
    })
  }

  const selectedItems = detailed.filter((it) => !deselected.has(it.cartItemId))
  const allSelected = selectedItems.length === detailed.length && detailed.length > 0
  const allEvents = selectedItems.length > 0 && selectedItems.every((it) => it.itemType === 'event')
  const eventTotal = selectedItems
    .filter((it) => it.itemType === 'event')
    .reduce((sum, it) => sum + it.lineTotal, 0)
  const hasBlockedEvent = selectedItems.some(
    (it) =>
      it.itemType === 'event' &&
      (!it.canRegister || (it.spotsLeft !== null && it.qty > it.spotsLeft)),
  )

  const toggleSelectAll = () => {
    setDeselected(allSelected ? new Set(detailed.map((it) => it.cartItemId)) : new Set())
  }

  // Proceed to step 1 of checkout — orderer info + attachments — before payment.
  const checkout = () => {
    setSelectedCartItemIds(selectedItems.map((it) => it.cartItemId))
    router.push('/bayar/data')
  }

  return (
    <Page title="Keranjang — ECC-BTS">
      <PageHero
        title="Keranjang Belanja"
        crumb="Keranjang"
        subtitle={
          detailed.length === 0
            ? 'Keranjang Anda masih kosong — jelajahi layanan kami dan mulai pesan.'
            : 'Tinjau layanan yang Anda pilih sebelum memesan.'
        }
      />

      <section className="section">
        <div className="container">
          {detailed.length === 0 ? (
            <Reveal className="cart-empty">
              <FiShoppingCart className="cart-empty__ic" />
              <h2>Keranjang Anda masih kosong</h2>
              <p>Jelajahi layanan kami dan tambahkan ke keranjang.</p>
              <div className="cart-empty__actions">
                <Link href="/produk" className="btn btn--primary btn--lg">
                  Mulai Belanja <FiArrowRight />
                </Link>
                <Link href="/kategori" className="cart-empty__secondary">
                  Lihat semua kategori
                </Link>
              </div>
            </Reveal>
          ) : (
            <div className="cart-grid">
              {/* Items */}
              <Reveal className="cart-items">
                <div className="cart-select-all">
                  <label className="cart-checkbox">
                    <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} />
                    <span>Pilih Semua</span>
                  </label>
                  <span className="cart-select-all__count">
                    {selectedItems.length} dari {detailed.length} dipilih
                  </span>
                </div>

                {detailed.map((it) => {
                  const checked = !deselected.has(it.cartItemId)
                  const isEvent = it.itemType === 'event'
                  const itemLink = isEvent ? `/kegiatan/${it.eventId}` : `/produk/${it.slug}`
                  const eventQuotaExceeded =
                    isEvent && it.spotsLeft !== null && it.qty > it.spotsLeft
                  const eventClosed = isEvent && !it.canRegister
                  const plusDisabled =
                    qtyPending.has(it.cartItemId) ||
                    (isEvent &&
                      (!it.canRegister || (it.spotsLeft !== null && it.qty >= it.spotsLeft)))
                  return (
                    <div
                      className={`cart-item ${checked ? '' : 'cart-item--unselected'}`}
                      key={it.cartItemId}
                      data-accent={it.accent}
                    >
                      <label className="cart-checkbox cart-item__checkbox">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(it.cartItemId)}
                          aria-label={`Pilih ${it.title}`}
                        />
                      </label>
                      <Link href={itemLink} className="cart-item__thumb">
                        {it.image && (
                          <img
                            src={it.image}
                            alt={it.imageAlt || it.title}
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                      </Link>
                      <div className="cart-item__info">
                        <Link href={itemLink} className="cart-item__title">
                          {it.title}
                        </Link>
                        {isEvent ? (
                          <span className="cart-item__tag">
                            Kegiatan{it.spotsLeft !== null ? ` · Sisa ${it.spotsLeft} kursi` : ''}
                          </span>
                        ) : (
                          it.tagline && <span className="cart-item__tag">{it.tagline}</span>
                        )}
                        {isEvent && (
                          <span
                            className={`cart-item__price ${it.price === 0 ? 'cart-item__price--free' : ''}`}
                          >
                            {it.price > 0 ? formatIDR(it.price) : 'Gratis'}
                          </span>
                        )}
                        {(eventClosed || eventQuotaExceeded) && (
                          <span className="cart-item__warn">
                            {eventClosed
                              ? 'Kuota habis atau pendaftaran ditutup'
                              : `Melebihi sisa kuota (${it.spotsLeft} kursi)`}
                          </span>
                        )}
                      </div>
                      <div className="cart-item__controls">
                        <div className="qty-stepper" aria-label="Jumlah">
                          <button
                            type="button"
                            aria-label={`Kurangi jumlah ${it.title}`}
                            disabled={it.qty <= 1 || qtyPending.has(it.cartItemId)}
                            onClick={() => changeQty(it.cartItemId, it.qty - 1)}
                          >
                            <FiMinus />
                          </button>
                          <span>{it.qty}</span>
                          <button
                            type="button"
                            aria-label={`Tambah jumlah ${it.title}`}
                            disabled={plusDisabled}
                            onClick={() => changeQty(it.cartItemId, it.qty + 1)}
                          >
                            <FiPlus />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="cart-item__remove"
                          aria-label={`Hapus ${it.title}`}
                          onClick={() => removeItem(it.cartItemId)}
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </Reveal>

              {/* Summary */}
              <Reveal className="cart-summary" delay={0.1}>
                <h3>Ringkasan Pesanan</h3>
                <div className="cart-summary__row">
                  <span>Item dipilih</span>
                  <b>{selectedItems.length} dari {detailed.length}</b>
                </div>
                <div className="cart-summary__row cart-summary__row--total">
                  <span>Total</span>
                  {allEvents ? (
                    <b className="cart-summary__total">
                      {eventTotal > 0 ? formatIDR(eventTotal) : 'Gratis'}
                    </b>
                  ) : eventTotal > 0 ? (
                    <div style={{ textAlign: 'right' }}>
                      <b className="cart-summary__total">{formatIDR(eventTotal)}</b>
                      <div className="cart-summary__note" style={{ margin: '0.2rem 0 0' }}>
                        + harga layanan setelah konsultasi
                      </div>
                    </div>
                  ) : (
                    <b className="cart-summary__note" style={{ margin: 0 }}>
                      Setelah konsultasi
                    </b>
                  )}
                </div>
                {!allEvents && (
                  <p className="cart-summary__note">
                    Harga tiap naskah berbeda, jadi ditentukan lewat konsultasi WhatsApp
                    setelah Anda memesan. Anda baru membayar setelah menyetujui penawaran.
                  </p>
                )}
                {hasBlockedEvent && (
                  <p className="cart-item__warn" style={{ marginTop: '0.6rem' }}>
                    Ada kegiatan terpilih yang kuotanya habis atau melebihi sisa kursi.
                    Hapus centang atau kurangi jumlah untuk melanjutkan.
                  </p>
                )}
                <button
                  type="button"
                  className="btn btn--primary btn--block btn--lg"
                  onClick={checkout}
                  disabled={selectedItems.length === 0 || hasBlockedEvent}
                >
                  Pesan Sekarang
                </button>
                <Link href="/produk" className="cart-summary__continue">
                  ← Lanjut belanja
                </Link>
              </Reveal>
            </div>
          )}
        </div>
      </section>
    </Page>
  )
}
