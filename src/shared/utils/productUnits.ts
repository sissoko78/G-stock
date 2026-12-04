import type { Product, ProductPackagingUnit } from '../types/domain'

export function getProductUnits(product: Product): ProductPackagingUnit[] {
  return [{ name: product.unit, factor: 1 }, ...(product.packagingUnits ?? [])]
}

export function roundStock(value: number): number {
  const rounded = Number(value.toFixed(9))
  return Math.abs(rounded) < 1e-9 ? 0 : rounded
}

export function formatProductStock(product: Product, stock = product.stock): string {
  const units = getProductUnits(product).sort((a, b) => b.factor - a.factor)
  let remaining = Math.max(0, stock)
  const parts: string[] = []
  for (const unit of units) {
    const amount = Math.floor(remaining / unit.factor + 1e-8)
    if (amount < 1) continue
    parts.push(`${amount} ${pluralizeUnit(unit.name, amount)}`)
    remaining = roundStock(remaining - amount * unit.factor)
  }
  if (remaining > 1e-8) {
    parts.push(`${Number(remaining.toFixed(3))} ${pluralizeUnit(product.unit, remaining)}`)
  }
  return parts.length ? parts.join(' + ') : `0 ${product.unit}`
}

function pluralizeUnit(unit: string, amount: number): string {
  if (amount <= 1 || /(?:s|x)$/i.test(unit) || /^(?:kg|g|mg|l|ml|cl)$/i.test(unit)) return unit
  return `${unit}s`
}
