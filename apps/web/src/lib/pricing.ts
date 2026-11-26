/** Pro plan price in USD, converted to INR at a fixed rate. */
export const PRO_PRICE_USD = 50
export const USD_TO_INR_RATE = 98

export const formatUSD = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount)

export const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)

export const proPriceInINR = () => Math.round(PRO_PRICE_USD * USD_TO_INR_RATE)

/** Taxes added on top of the plan price, in INR. */
export const TAX_INR = 97.65

/** Plan subtotal + taxes, in the selected currency. */
export const totalWithTax = (currency: 'USD' | 'INR') => {
  const totalInr = proPriceInINR() + TAX_INR
  return currency === 'INR' ? totalInr : totalInr / USD_TO_INR_RATE
}

export const formatMoney = (amount: number, currency: 'USD' | 'INR') =>
  new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
