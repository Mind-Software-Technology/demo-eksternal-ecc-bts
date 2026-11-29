import { FiCheck } from 'react-icons/fi'

const SERVICE_STEPS = [
  { n: 1, label: 'Data Pemesan' },
  { n: 2, label: 'Isi File' },
  { n: 3, label: 'Konsultasi WhatsApp' },
]

const EVENT_STEPS = [
  { n: 1, label: 'Data Pemesan' },
  { n: 2, label: 'Pembayaran' },
]

/** Progress indicator for the checkout flow (3 steps for services, 2 steps for event-only). */
export default function CheckoutSteps({ active, eventOnly = false }) {
  const steps = eventOnly ? EVENT_STEPS : SERVICE_STEPS
  return (
    <ol className="checkout-steps" aria-label="Langkah checkout">
      {steps.map((step) => {
        const state = step.n === active ? 'active' : step.n < active ? 'done' : 'upcoming'
        return (
          <li key={step.n} className={`checkout-step is-${state}`}>
            <span className="checkout-step__dot">
              {state === 'done' ? <FiCheck /> : step.n}
            </span>
            <span className="checkout-step__label">{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}
