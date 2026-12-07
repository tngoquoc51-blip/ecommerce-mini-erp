export const money = (n: number | string | null | undefined) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(n ?? 0))

export const num = (n: number | string | null | undefined) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 }).format(Number(n ?? 0))

export const dateTime = (s: string) => new Date(s).toLocaleString('vi-VN')
