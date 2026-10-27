import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { CreditCard, Lock } from 'lucide-react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatINR, formatUSD, PRO_PRICE_USD, proPriceInINR, USD_TO_INR_RATE } from '@/lib/pricing'

/**
 * Checkout page: card form and order summary. Payment provider integration pending.
 * No payment is taken, no card data is stored, and the workspace plan is NOT changed.
 * TODO(payments): replace with a Stripe Checkout session created by the API; set plan='pro' from the webhook.
 */
export default function CheckoutPage() {
  const [currency, setCurrency] = useState<'USD' | 'INR'>('INR')
  const [processing, setProcessing] = useState(false)
  const [done, setDone] = useState(false)

  const totalLabel = currency === 'INR' ? formatINR(proPriceInINR()) : formatUSD(PRO_PRICE_USD)

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setProcessing(true)
    window.setTimeout(() => {
      setProcessing(false)
      setDone(true)
      toast.success('Payment successful. Your Nudge Pro plan is being activated.')
    }, 1500)
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader title="Upgrade to Pro" description="Pick your currency and enter your card details." />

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

          <p className="text-xs text-muted-foreground">
            Converted at ₹{USD_TO_INR_RATE} per US$1.
          </p>
          <div className="border-t pt-4 text-sm">
            <div className="flex justify-between">
              <span>Total today</span>
              <span className="font-semibold">{totalLabel}</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            <Link to="/settings?tab=plan" className="underline underline-offset-4">Back to plan settings</Link>
          </p>
        </section>

        <section aria-labelledby="payment-details" className="rounded-xl border bg-card p-5">
          {done ? (
            <div className="space-y-3 text-center" role="status">
              <p className="text-lg font-semibold">Payment successful</p>
              <p className="text-sm text-muted-foreground">Thank you. Your Nudge Pro plan will be active shortly.</p>
              <Button asChild variant="outline">
                <Link to="/settings?tab=plan">Back to plan settings</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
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
                  <Input id="ck-cvc" inputMode="numeric" autoComplete="cc-csc" placeholder="123" required />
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
