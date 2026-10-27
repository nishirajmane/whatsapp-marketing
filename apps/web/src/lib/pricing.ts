/** Pro plan price in USD; INR is shown using an illustrative fixed rate (not live FX). */
export const PRO_PRICE_USD = 50
export const USD_TO_INR_RATE = 83

export const formatUSD = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount)

export const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)

export const proPriceInINR = () => Math.round(PRO_PRICE_USD * USD_TO_INR_RATE)
