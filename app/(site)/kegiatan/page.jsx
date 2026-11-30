'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FiCalendar, FiMapPin, FiClock, FiCheckCircle, FiTag } from 'react-icons/fi'
import Page from '../../../components/layout/Page'
import PageHero from '../../../components/sections/PageHero'
import CTABand from '../../../components/sections/CTABand'
import { RevealGroup, RevealItem } from '../../../components/ui/Reveal'
import { useAuth } from '../../../context/auth'
import { useCart } from '../../../context/cart'
import { formatEventDate, formatIDR } from '../../../data/format'
import { useCategories } from '../../../hooks/useCategories'
import { api } from '../../../lib/api'

export default function Kegiatan() {
  const router = useRouter()
  const { user, ready: authReady } = useAuth()
  const { addItem } = useCart()
  const categories = useCategories()
  const [events, setEvents] = useState([])
  const [active, setActive] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [addingId, setAddingId] = useState(null)
  const [now] = useState(() => Date.now())

  const loginUrl = (redirect) => `/login?redirect=${encodeURIComponent(redirect)}`

  const handleAddToCart = async (e, event) => {
    e.preventDefault()
    e.stopPropagation()
    if (!authReady) return
    if (!user) {
      router.push(loginUrl('/kegiatan'))
      return
    }
    setAddingId(event.id)
    try {
      await addItem(event.id, 1, 'event')
    } finally {
      setAddingId(null)
    }
  }

  useEffect(() => {
    let cancelled = false
    api.events
      .list()
      .then((data) => {
        if (!cancelled) setEvents(data)
      })
      .catch((e) => {
        if (!cancelled) setError(e.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  const filters = [{ slug: 'all', title: 'Semua' }, ...categories]

  const filtered = useMemo(
    () => (active === 'all' ? events : events.filter((e) => e.category?.slug === active)),
    [events, active],
  )

  const { upcoming, past } = useMemo(
    () => ({
      upcoming: filtered.filter((e) => !e.starts_at || new Date(e.starts_at).getTime() >= now),
      past: filtered.filter((e) => e.starts_at && new Date(e.starts_at).getTime() < now),
    }),
    [filtered, now],
  )

  const renderCard = (e, isPast) => {
    const myTicket = e.my_ticket
    const canRegister = !isPast && Boolean(e.can_register)
    const isFull = !isPast && Boolean(e.is_full)
    const statusLabel = isPast ? 'Selesai' : isFull ? 'Habis' : 'Akan Datang'
    const statusClass = isPast ? 'is-past' : isFull ? 'is-full' : 'is-upcoming'
    const disabledLabel = isFull
      ? 'Habis'
      : isPast
        ? 'Acara Selesai'
        : 'Pendaftaran Ditutup'

    return (
      <RevealItem key={e.id} className="event-card__wrap">
        <article className={`event-card ${isFull ? 'event-card--full' : ''}`} data-accent={e.category?.accent}>
          <div className="event-card__media">
            {e.flyer_url ? (
              <img src={e.flyer_url} alt={e.title} loading="lazy" />
            ) : (
              <FiCalendar className="event-card__media-fallback" aria-hidden="true" />
            )}
            <span className={`event-card__status ${statusClass}`}>
              {statusLabel}
            </span>
            {e.category && <span className="event-card__cat">{e.category.title}</span>}
          </div>
          <div className="event-card__body">
            {/* Stretched link: judulnya saja yang jadi <a>, tapi ::after-nya
                menutupi seluruh kartu — jadi kartu bisa diklik tanpa membuat
                <a> bersarang di dalam tombol aksi di bawah. */}
            <h3>
              <Link href={`/kegiatan/${e.id}`} className="event-card__link">
                {e.title}
              </Link>
            </h3>
            <div className="event-card__meta">
              {e.starts_at && (
                <span>
                  <FiClock /> {formatEventDate(e.starts_at)} WIB
                </span>
              )}
              {e.location && (
                <span>
                  <FiMapPin /> {e.location}
                </span>
              )}
            </div>
            {e.quota != null && (
              <span className={`event-card__spots ${isFull ? 'event-card__spots--full' : ''}`}>
                {isFull ? 'Kuota Habis' : `Sisa ${e.spots_left} dari ${e.quota} kursi`}
              </span>
            )}
            <p className={`event-card__price ${e.price === 0 ? 'event-card__price--free' : ''}`}>
              {e.price > 0 ? formatIDR(e.price) : 'Gratis'}
            </p>
            {myTicket && (
              <span className="event-card__registered">
                <FiCheckCircle /> Sudah Terdaftar ({myTicket.qty} kursi)
              </span>
            )}
            {e.description && <p className="event-card__desc">{e.description}</p>}
            {myTicket ? (
              <div className="event-card__actions">
                <Link
                  href={`/tiket/${encodeURIComponent(myTicket.ticket_code)}`}
                  className="btn btn--blue btn--sm"
                >
                  <FiTag /> Lihat E-Tiket
                </Link>
                {canRegister && (
                  <button
                    type="button"
                    onClick={(ev) => handleAddToCart(ev, e)}
                    disabled={addingId === e.id}
                    className="btn btn--outline btn--sm"
                  >
                    {addingId === e.id ? 'Menambah…' : '+ Kursi'}
                  </button>
                )}
              </div>
            ) : canRegister ? (
              <button
                type="button"
                onClick={(ev) => handleAddToCart(ev, e)}
                disabled={addingId === e.id}
                className="btn btn--primary btn--sm"
              >
                {addingId === e.id ? 'Mendaftar…' : 'Daftar Sekarang'}
              </button>
            ) : (
              <span className="btn btn--disabled btn--sm">
                {disabledLabel}
              </span>
            )}
          </div>
        </article>
      </RevealItem>
    )
  }

  return (
    <Page title="Kegiatan — ECC">
      <PageHero
        title="Kegiatan & Acara"
        crumb="Kegiatan"
        subtitle="Ikuti workshop, webinar, dan agenda kolaborasi pendidikan dari ECC — terbaru dan yang sudah berlalu."
      />

      <section className="section section--tight-top">
        <div className="container">
          <div className="filter-tabs" role="tablist" aria-label="Filter kategori kegiatan">
            {filters.map((f) => (
              <button
                key={f.slug}
                type="button"
                role="tab"
                aria-selected={active === f.slug}
                className={`filter-tab ${active === f.slug ? 'active' : ''}`}
                onClick={() => setActive(f.slug)}
              >
                {f.title}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="empty-note">Memuat kegiatan…</p>
          ) : error ? (
            <p className="empty-note">Gagal memuat kegiatan: {error}</p>
          ) : filtered.length === 0 ? (
            <p className="empty-note">Belum ada kegiatan untuk kategori ini.</p>
          ) : (
            <>
              {upcoming.length > 0 && (
                <>
                  <h2 className="event-group-title">Akan Datang</h2>
                  <RevealGroup className="grid-events">
                    {upcoming.map((e) => renderCard(e, false))}
                  </RevealGroup>
                </>
              )}
              {past.length > 0 && (
                <>
                  <h2 className="event-group-title">Sudah Berlalu</h2>
                  <RevealGroup className="grid-events">
                    {past.map((e) => renderCard(e, true))}
                  </RevealGroup>
                </>
              )}
            </>
          )}
        </div>
      </section>

      <CTABand />
    </Page>
  )
}
