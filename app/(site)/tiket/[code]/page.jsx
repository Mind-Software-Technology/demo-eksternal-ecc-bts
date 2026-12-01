'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  FiArrowLeft,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiCopy,
  FiMapPin,
  FiPhone,
  FiPrinter,
  FiUser,
  FiUsers,
  FiXCircle,
} from 'react-icons/fi'
import Page from '../../../../components/layout/Page'
import PageHero from '../../../../components/sections/PageHero'
import Reveal from '../../../../components/ui/Reveal'
import { useAuth, loginUrl } from '../../../../context/auth'
import { formatEventDate } from '../../../../data/format'
import { api } from '../../../../lib/api'

const fmtCheckedIn = (iso) =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))

export default function TicketDetailPage() {
  const { code } = useParams()
  const router = useRouter()
  const { user, ready: authReady } = useAuth()
  const [ticket, setTicket] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (authReady && !user) {
      router.replace(loginUrl(`/tiket/${encodeURIComponent(String(code || ''))}`))
    }
  }, [authReady, user, router, code])

  useEffect(() => {
    if (!user || !code) return
    let cancelled = false
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show loading state while fetching ticket details
    setLoading(true)
    setError(null)
    api.tickets
      .show(code)
      .then((data) => {
        if (!cancelled) setTicket(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'E-Tiket tidak ditemukan.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user, code])

  if (!authReady || !user) return null

  const copyTicketCode = () => {
    if (!ticket?.ticket_code) return
    navigator.clipboard?.writeText(ticket.ticket_code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const statusMeta =
    ticket?.status === 'checked_in'
      ? { label: 'Sudah Check-in', cls: 'is-checked-in', Icon: FiCheckCircle }
      : ticket?.status === 'cancelled'
        ? { label: 'Dibatalkan', cls: 'is-cancelled', Icon: FiXCircle }
        : { label: 'Terdaftar', cls: 'is-registered', Icon: FiClock }

  const event = ticket?.event

  return (
    <Page title={ticket ? `E-Tiket ${ticket.ticket_code} — ECC-BTS` : 'E-Tiket Kegiatan — ECC-BTS'}>
      <PageHero
        title="E-Tiket Kegiatan"
        crumb="E-Tiket"
        subtitle="Tunjukkan kode tiket atau sebutkan nama Anda kepada panitia ECC-BTS saat registrasi ulang di lokasi."
      />

      <section className="section section--tight-top">
        <div className="container container--narrow">
          {loading ? (
            <p className="empty-note">Memuat E-Tiket…</p>
          ) : error || !ticket ? (
            <div className="eticket-error">
              <FiXCircle className="eticket-error__ic" />
              <h2>E-Tiket Tidak Ditemukan</h2>
              <p>{error || 'Tiket tidak tersedia atau bukan milik akun ini.'}</p>
              <Link href="/riwayat-pembayaran" className="btn btn--primary btn--lg">
                <FiArrowLeft /> Kembali ke Riwayat Pembayaran
              </Link>
            </div>
          ) : (
            <Reveal className="eticket-wrap">
              <article className="eticket">
                <div className="eticket__head">
                  <div>
                    <span className="eticket__brand">ECC-BTS &bull; Official E-Ticket</span>
                    {event?.category?.title && (
                      <span className="eticket__cat">{event.category.title}</span>
                    )}
                  </div>
                  <span className={`eticket__status ${statusMeta.cls}`}>
                    <statusMeta.Icon /> {statusMeta.label}
                  </span>
                </div>

                <h2 className="eticket__title">{event?.title || 'Kegiatan ECC-BTS'}</h2>

                <div className="eticket__code-box">
                  <span className="eticket__code-label">Kode Tiket Resmi</span>
                  <div className="eticket__code-row">
                    <strong className="eticket__code">{ticket.ticket_code}</strong>
                    <button
                      type="button"
                      className="btn btn--outline btn--sm eticket__copy"
                      onClick={copyTicketCode}
                    >
                      {copied ? <FiCheck /> : <FiCopy />}
                      {copied ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>
                  <span className="eticket__code-sub">
                    Berlaku untuk {ticket.qty} peserta &bull; Order #{ticket.order?.order_no}
                  </span>
                </div>

                <dl className="eticket__grid">
                  <div>
                    <dt>
                      <FiUser /> Nama Peserta
                    </dt>
                    <dd>{ticket.attendee_name}</dd>
                  </div>
                  <div>
                    <dt>
                      <FiPhone /> No. WhatsApp
                    </dt>
                    <dd>{ticket.attendee_phone || '-'}</dd>
                  </div>
                  <div>
                    <dt>
                      <FiUsers /> Jumlah Kursi
                    </dt>
                    <dd>{ticket.qty} orang</dd>
                  </div>
                  {event?.starts_at && (
                    <div>
                      <dt>
                        <FiCalendar /> Jadwal Pelaksanaan
                      </dt>
                      <dd>
                        {formatEventDate(event.starts_at)} WIB
                        {event.ends_at ? ` – ${formatEventDate(event.ends_at)} WIB` : ''}
                      </dd>
                    </div>
                  )}
                  {event?.location && (
                    <div>
                      <dt>
                        <FiMapPin /> Lokasi Kegiatan
                      </dt>
                      <dd>{event.location}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Status Pembayaran</dt>
                    <dd>
                      {ticket.order?.total === 0 ? 'Gratis (Terkonfirmasi)' : 'Lunas'}
                    </dd>
                  </div>
                  {ticket.checked_in_at && (
                    <div>
                      <dt>Waktu Check-in</dt>
                      <dd>{fmtCheckedIn(ticket.checked_in_at)} WIB</dd>
                    </div>
                  )}
                </dl>

                <div className="eticket__note">
                  Harap hadir 15 menit sebelum acara dimulai. Panitia akan memverifikasi nama atau
                  kode tiket di atas di meja registrasi.
                </div>
              </article>

              <div className="eticket__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--lg"
                  onClick={() => window.print()}
                >
                  <FiPrinter /> Cetak / Simpan PDF
                </button>
                <Link href="/riwayat-pembayaran" className="btn btn--outline btn--lg">
                  <FiArrowLeft /> Riwayat Pembayaran
                </Link>
                {event?.id && (
                  <Link href={`/kegiatan/${event.id}`} className="btn btn--outline btn--lg">
                    Detail Kegiatan
                  </Link>
                )}
              </div>
            </Reveal>
          )}
        </div>
      </section>
    </Page>
  )
}
