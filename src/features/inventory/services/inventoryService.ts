import type { Movement, Product } from '../../../shared/types/domain'
import type { MovementFormData } from '../../../shared/services/appDataSchema'
import { createId } from '../../../shared/utils/format'
import { failure, success, type Result } from '../../../shared/utils/result'
import { ValidationError } from '../../../shared/utils/errors'
import { formatProductStock, roundStock } from '../../../shared/utils/productUnits'

export interface MovementResult { products: Product[]; movement: Movement }

export const createMovement = (
  products: Product[], input: MovementFormData, supplier: string, userName: string, now = new Date().toISOString(),
): Result<MovementResult, ValidationError> => {
  const product = products.find((item) => item.id === input.productId)
  if (!product) return failure(new ValidationError('Ce produit est introuvable. Actualisez la page et réessayez.'))
  const isIncoming = input.type === 'Entrée'
  const unitFactor = input.unitFactor ?? 1
  const baseQuantity = roundStock(input.quantity * unitFactor)
  if (!isIncoming && product.stock + 1e-8 < baseQuantity) {
    return failure(new ValidationError(`Stock insuffisant : il reste ${formatProductStock(product)}.`))
  }
  const movement: Movement = {
    ...input, id: createId(), quantity: input.quantity, unit: input.unit || product.unit, unitFactor, supplier,
    unitPrice: input.unitPrice, costAtTime: roundStock(product.cost * unitFactor), date: now, user: userName,
  }
  const nextProducts = products.map((item) => item.id !== product.id ? item : {
    ...item,
    stock: Math.max(0, roundStock(item.stock + (isIncoming ? baseQuantity : -baseQuantity))),
    cost: isIncoming && input.reason === 'Achat fournisseur' ? roundStock(input.unitPrice / unitFactor) : item.cost,
  })
  return success({ products: nextProducts, movement })
}

export const updateProduct = (products: Product[], product: Product): Product[] =>
  products.map((item) => item.id === product.id ? product : item)
