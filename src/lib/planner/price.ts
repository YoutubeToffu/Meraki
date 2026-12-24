// One plan, one price. Changing it here changes it on every page and at checkout.
// People who already pay keep their old price.
export const PLANNER_PRICE = { cents: 3900, currency: 'usd' }

export const PRICE_LABEL = `$${PLANNER_PRICE.cents / 100}`
