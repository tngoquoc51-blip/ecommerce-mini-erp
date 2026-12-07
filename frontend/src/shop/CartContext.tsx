import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CartLine, Variant } from '../types'

interface CartState {
  lines: CartLine[]
  count: number
  total: number
  add: (productName: string, variant: Variant) => void
  setQty: (variantId: number, qty: number) => void
  clear: () => void
}

const CartContext = createContext<CartState | null>(null)
const KEY = 'erp_shop_cart'

function load(): CartLine[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as CartLine[]
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines))
    } catch {
      /* localStorage có thể bị chặn – giỏ hàng vẫn hoạt động trong bộ nhớ */
    }
  }, [lines])

  const value = useMemo<CartState>(
    () => ({
      lines,
      count: lines.reduce((s, l) => s + l.qty, 0),
      total: lines.reduce((s, l) => s + l.qty * l.variant.sale_price, 0),
      add: (productName, variant) =>
        setLines((c) => {
          const i = c.findIndex((l) => l.variant.id === variant.id)
          if (i >= 0) return c.map((l, idx) => (idx === i ? { ...l, qty: l.qty + 1 } : l))
          return [...c, { variant, productName, qty: 1 }]
        }),
      setQty: (id, qty) =>
        setLines((c) => (qty <= 0 ? c.filter((l) => l.variant.id !== id) : c.map((l) => (l.variant.id === id ? { ...l, qty } : l)))),
      clear: () => setLines([]),
    }),
    [lines],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart(): CartState {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart phải nằm trong CartProvider')
  return ctx
}
