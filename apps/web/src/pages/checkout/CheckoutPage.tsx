import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { CreditCard, Lock, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/shared/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatINR, formatUSD, PRO_PRICE_USD, proPriceInINR, USD_TO_INR_RATE } from '@/lib/pricing'

/**
 * DUMMY checkout. Mirrors a Stripe-style card form for layout and flow testing only.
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
      toast.success('Test payment succeeded. No money was charged and your plan is unchanged.')
    }, 1500)
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader title="Upgrade to Pro" description="Pick your currency, then enter your test card details." />

      <Alert>
        <ShieldCheck />
        <AlertTitle>Test checkout</AlertTitle>
        <AlertDescription>
          This is a dummy payment screen. Nothing is charged and your plan stays the same. Use card 4242 4242 4242 4242, any future date and any CVC.
        </AlertDescription>
      </Alert>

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
            Shown at an illustrative rate of ₹{USD_TO_INR_RATE} per US$1. Your card provider converts the final amount.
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
              <p className="text-lg font-semibold">Test payment complete</p>
              <p className="text-sm text-muted-foreground">No money was charged. Your workspace plan has not been changed.</p>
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
                  <Lock className="size-3" aria-hidden /> Test mode
                </span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ck-email">Email for receipt</Label>
                <Input id="ck-email" type="email" autoComplete="email" placeholder="you@company.com" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ck-card">Card number</Label>
                <Input id="ck-card" inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" required />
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
                {processing ? 'Processing test payment…' : `Pay ${totalLabel} (test)`}
              </Button>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
