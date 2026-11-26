import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { CreditCard, Lock, QrCode, Printer } from 'lucide-react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/shared/PageHeader'
import { useAuth } from '@/hooks/useAuth'
import { useWorkspace } from '@/hooks/useWorkspace'
import { formatPhone } from '@/lib/phone'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatMoney, PRO_PRICE_USD, proPriceInINR, TAX_INR, totalWithTax, USD_TO_INR_RATE } from '@/lib/pricing'

/** Dummy QR image. Image lives at apps/web/public/media/dummy-qr.jpg. */
const QR_SRC = '/media/dummy-qr.jpg'

/** QR payment is hidden for now; set to true to show it again. */
const SHOW_QR_PAYMENT = false

type Method = 'card' | 'qr'
type Receipt = { number: string; date: string; subtotalLabel: string; taxLabel: string; amountLabel: string; method: Method }

/**
 * Dummy checkout for upgrading to Pro. Nothing is charged, no card or bank data is stored,
 * and the workspace plan is not changed. TODO(payments): replace with a real payment provider.
 */
export default function CheckoutPage() {
  const [currency, setCurrency] = useState<'USD' | 'INR'>('INR')
  const [method, setMethod] = useState<Method>('card')
  const [processing, setProcessing] = useState(false)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [qrMissing, setQrMissing] = useState(false)

  const { workspace, whatsapp } = useWorkspace()
  const { user } = useAuth()
  const subtotalLabel = currency === 'INR' ? formatMoney(proPriceInINR(), 'INR') : formatMoney(PRO_PRICE_USD, 'USD')
  const taxLabel = formatMoney(currency === 'INR' ? TAX_INR : TAX_INR / USD_TO_INR_RATE, currency)
  const totalLabel = formatMoney(totalWithTax(currency), currency)

  const complete = (m: Method) => {
    const now = new Date()
    setReceipt({
      number: `NDG-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`,
      date: now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
      subtotalLabel,
      taxLabel,
      amountLabel: totalLabel,
      method: m,
    })
    toast.success('Payment confirmed. Your Nudge Pro plan will be active shortly.')
  }

  const onCardSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setProcessing(true)
    window.setTimeout(() => {
      setProcessing(false)
      complete('card')
    }, 1500)
  }

  if (receipt) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-6">
        <div role="status" className="rounded-xl border bg-card p-6 text-center">
          <p className="text-xl font-semibold">Payment confirmed</p>
          <p className="mt-1 text-sm text-muted-foreground">Thank you. Your Nudge Pro plan will be active shortly.</p>
        </div>

        <section aria-labelledby="invoice-title" className="rounded-xl border bg-card p-6" id="invoice">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 id="invoice-title" className="text-lg font-semibold">Invoice</h2>
              <p className="text-sm text-muted-foreground">Invoice no. {receipt.number}</p>
              <p className="text-sm text-muted-foreground">{receipt.date}</p>
            </div>
            <div className="text-right text-sm">
              <p className="font-semibold">Nudge</p>
              <p className="text-muted-foreground">WhatsApp marketing platform</p>
              <p className="text-muted-foreground">nudge.klyroo.in</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 border-t pt-4 sm:grid-cols-2">
            <div className="text-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Billed to</p>
              <p className="mt-1 font-medium">{workspace?.name ?? 'Workspace'}</p>
              {whatsapp.account?.display_phone_number ? (
                <p className="text-muted-foreground">WhatsApp: {formatPhone(whatsapp.account.display_phone_number)}</p>
              ) : null}
              {user?.email ? <p className="text-muted-foreground">Email: {user.email}</p> : null}
            </div>
            <div className="text-sm sm:text-right">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Workspace ID</p>
              <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{workspace?.id}</p>
            </div>
          </div>

          <table className="mt-6 w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 font-medium">Description</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b">
                <td className="py-3">Nudge Pro — monthly plan</td>
                <td className="py-3 text-right">{receipt.subtotalLabel}</td>
              </tr>
              <tr className="border-b">
                <td className="py-3">Payment charges</td>
                <td className="py-3 text-right">{receipt.taxLabel}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td className="pt-3 text-right font-semibold">Total paid</td>
                <td className="pt-3 text-right font-semibold">{receipt.amountLabel}</td>
              </tr>
            </tfoot>
          </table>

          <p className="mt-4 text-xs text-muted-foreground">
            Paid by {receipt.method === 'qr' ? 'UPI QR code' : 'card'}. Keep this invoice for your records.
          </p>

          <div className="mt-6 flex flex-wrap gap-3 print:hidden">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Print invoice
            </Button>
            <Button asChild>
              <Link to="/settings?tab=plan">Back to plan settings</Link>
            </Button>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader title="Renew Pro plan" description="Choose your currency and how you want to pay." />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <section aria-labelledby="order-summary" className="space-y-4 rounded-xl border bg-card p-5">
          <h2 id="order-summary" className="text-base font-semibold">Order summary</h2>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-medium">Nudge Pro</p>
              <p className="text-sm text-muted-foreground">Unlimited contacts and messages, billed monthly</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-semibold">{totalLabel}</p>
              <p className="text-xs text-muted-foreground">per month</p>
            </div>
          </div>

          <div role="radiogroup" aria-label="Currency" className="grid grid-cols-2 gap-2">
            {(['INR', 'USD'] as const).map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={currency === c}
                onClick={() => setCurrency(c)}
                className={`min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors ${
                  currency === c ? 'border-primary bg-primary/10 text-foreground' : 'hover:bg-muted'
                }`}
              >
                {c === 'INR' ? 'Pay in ₹ INR' : 'Pay in $ USD'}
              </button>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">Converted at ₹{USD_TO_INR_RATE} per US$1.</p>
          <div className="border-t pt-4 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{subtotalLabel}</span>
            </div>
            <div className="flex justify-between">
              <span>Payment charges</span>
              <span>{taxLabel}</span>
            </div>
            <div className="mt-2 flex justify-between border-t pt-2">
              <span>Total</span>
              <span className="font-semibold">{totalLabel}</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            <Link to="/settings?tab=plan" className="underline underline-offset-4">Back to plan settings</Link>
          </p>
        </section>

        <section aria-labelledby="payment-details" className="rounded-xl border bg-card p-5">
          <div role="tablist" aria-label="Payment method" className="mb-5 grid grid-cols-2 gap-2">
            {(
              [
                { id: 'card', label: 'Card', icon: CreditCard },
                ...(SHOW_QR_PAYMENT ? [{ id: 'qr' as const, label: 'Scan QR', icon: QrCode }] : []),
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={method === m.id}
                onClick={() => setMethod(m.id)}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${
                  method === m.id ? 'border-primary bg-primary/10' : 'hover:bg-muted'
                }`}
              >
                <m.icon className="size-4" aria-hidden /> {m.label}
              </button>
            ))}
          </div>

          {method === 'qr' ? (
            <div className="space-y-4 text-center">
              <h2 id="payment-details" className="text-base font-semibold">Scan to pay {totalLabel}</h2>
              <div className="mx-auto flex size-64 items-center justify-center rounded-xl border bg-white p-3">
                {qrMissing ? (
                  <p className="text-sm text-muted-foreground">QR code not added yet</p>
                ) : (
                  <img
                    src={QR_SRC}
                    alt="Payment QR code"
                    className="size-full object-contain"
                    onError={() => setQrMissing(true)}
                  />
                )}
              </div>
              <p className="text-sm text-muted-foreground">Open any payment app, scan the code, then tap Done once you have paid.</p>
              <Button size="lg" className="w-full" onClick={() => complete('qr')}>
                Done
              </Button>
            </div>
          ) : (
            <form onSubmit={onCardSubmit} className="space-y-4" noValidate>
              <div className="flex items-center justify-between">
                <h2 id="payment-details" className="flex items-center gap-2 text-base font-semibold">
                  <CreditCard className="size-4" aria-hidden /> Card details
                </h2>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Lock className="size-3" aria-hidden /> Secure
                </span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ck-email">Email for receipt</Label>
                <Input id="ck-email" type="email" autoComplete="email" placeholder="you@company.com" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ck-card">Card number</Label>
                <Input id="ck-card" inputMode="numeric" autoComplete="cc-number" placeholder="Card number" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ck-exp">Expiry</Label>
                  <Input id="ck-exp" autoComplete="cc-exp" placeholder="MM / YY" required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ck-cvc">CVC</Label>
                  <Input id="ck-cvc" inputMode="numeric" autoComplete="cc-csc" placeholder="CVC" required />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ck-name">Name on card</Label>
                <Input id="ck-name" autoComplete="cc-name" placeholder="Full name" required />
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={processing}>
                {processing ? 'Processing payment…' : `Pay ${totalLabel}`}
              </Button>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
