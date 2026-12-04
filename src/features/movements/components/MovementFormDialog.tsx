import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { movementFormSchema, movementReasons, type MovementFormData } from '../../../shared/services/appDataSchema'
import type { MovementReason, Product, Supplier } from '../../../shared/types/domain'
import { Button } from '../../../shared/components/ui/Button'
import { Field } from '../../../shared/components/ui/Field'
import { Modal } from '../../../shared/components/ui/Modal'
import { formatMoney } from '../../../shared/utils/format'
import { formatProductStock, getProductUnits } from '../../../shared/utils/productUnits'

interface Props { type: 'Entrée' | 'Sortie'; products: Product[]; suppliers: Supplier[]; onClose: () => void; onSave: (data: MovementFormData) => boolean }
const incomingReasons: MovementReason[] = movementReasons.filter((reason) => ['Achat fournisseur', 'Retour client', 'Ajustement positif', 'Transfert entrant'].includes(reason))
const outgoingReasons: MovementReason[] = movementReasons.filter((reason) => !incomingReasons.includes(reason))
type MovementDraft = Omit<MovementFormData, 'quantity' | 'unitPrice'> & { quantity: number | ''; unitPrice: number | '' }

export function MovementFormDialog({ type, products, suppliers, onClose, onSave }: Props) {
  const reasons = type === 'Entrée' ? incomingReasons : outgoingReasons
  const [form, setForm] = useState<MovementDraft>({ productId: '', type, reason: type === 'Entrée' ? incomingReasons[0] : outgoingReasons[0], quantity: '', unitPrice: '', supplier: '', note: '', unit: '', unitFactor: 1 })
  const [error, setError] = useState('')
  const product = products.find((item) => item.id === form.productId)
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (form.quantity === '' || form.unitPrice === '') {
      setError('Renseignez la quantité et le prix unitaire avant de continuer.')
      return
    }
    const parsed = movementFormSchema.safeParse({ ...form, quantity: Number(form.quantity), unitPrice: Number(form.unitPrice) })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Vérifiez les informations saisies.'); return }
    if (onSave(parsed.data as MovementFormData)) onClose()
  }
  return <Modal title={type === 'Entrée' ? 'Nouvelle entrée de stock' : 'Nouvelle sortie de stock'} onClose={onClose}>
    <form onSubmit={handleSubmit} noValidate className="dialog-form"><MovementFields form={form} setForm={setForm} products={products} suppliers={suppliers} reasons={reasons} product={product} type={type}/>
    <Field label="Note (facultatif)"><textarea rows={2} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Référence ou détail utile" /></Field>
    {error && <p className="form-error" role="alert">{error}</p>}
    <p className="form-hint">Montant de l'opération : <b>{formatMoney((Number(form.quantity) || 0) * (Number(form.unitPrice) || 0))}</b></p>
    <div className="modal-actions"><Button variant="secondary" type="button" onClick={onClose}>Annuler</Button><Button type="submit">Enregistrer le mouvement</Button></div></form>
  </Modal>
}

function MovementFields({ form, setForm, products, suppliers, reasons, product, type }: { form: MovementDraft; setForm: Dispatch<SetStateAction<MovementDraft>>; products: Product[]; suppliers: Supplier[]; reasons: MovementReason[]; product?: Product; type: 'Entrée' | 'Sortie' }) {
  return <><Field label="Produit"><select required autoFocus value={form.productId} onChange={(event) => { const selected = products.find((item) => item.id === event.target.value); setForm({ ...form, productId: event.target.value, unit: selected?.unit ?? '', unitFactor: 1 }) }}><option value="">Choisir un produit…</option>{products.map((item) => <option key={item.id} value={item.id}>{item.name} · {formatProductStock(item)} disponibles</option>)}</select></Field>
    <MovementDetails form={form} setForm={setForm} suppliers={suppliers} reasons={reasons} product={product} type={type}/>
  </>
}

function MovementDetails({ form, setForm, suppliers, reasons, product, type }: { form: MovementDraft; setForm: Dispatch<SetStateAction<MovementDraft>>; suppliers: Supplier[]; reasons: MovementReason[]; product?: Product; type: 'Entrée' | 'Sortie' }) {
  return <><div className="form-grid"><Field label="Motif"><select value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value as MovementFormData['reason'] })}>{reasons.map((reason) => <option key={reason}>{reason}</option>)}</select></Field>
    {product && <Field label="Unité du mouvement"><select value={form.unit || product.unit} onChange={(event) => { const selected = getProductUnits(product).find((unit) => unit.name === event.target.value); setForm({ ...form, unit: selected?.name ?? product.unit, unitFactor: selected?.factor ?? 1 }) }}>{getProductUnits(product).map((unit) => <option key={unit.name} value={unit.name}>1 {unit.name} = {unit.factor} {product.unit}</option>)}</select></Field>}
    <Field label={`Quantité${form.unit ? ` (${form.unit})` : ''}`}><input type="number" required min="1" step="1" max={type === 'Sortie' && product ? Math.floor(product.stock / form.unitFactor + 1e-8) : undefined} value={form.quantity} onChange={(event) => { setForm({ ...form, quantity: event.target.value === '' ? '' : Number(event.target.value) }); }}/></Field>
    {type === 'Entrée' && form.reason === 'Achat fournisseur' && <Field label="Fournisseur"><select value={form.supplier} onChange={(event) => setForm({ ...form, supplier: event.target.value })}><option value="">Sélectionner…</option>{suppliers.map((item) => <option key={item.id}>{item.name}</option>)}</select></Field>}
    <MovementPriceField form={form} setForm={setForm} type={type}/></div>{product && <div className="movement-preview"><span>Stock après opération</span><b>{formatProductStock(product, Math.max(0, product.stock + (type === 'Entrée' ? 1 : -1) * (Number(form.quantity) || 0) * form.unitFactor))}</b></div>}
    <Field label="Note (facultatif)"><textarea rows={2} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Référence ou détail utile"/></Field>
  </>
}

function MovementPriceField({ form, setForm, type }: { form: MovementDraft; setForm: Dispatch<SetStateAction<MovementDraft>>; type: 'Entrée' | 'Sortie' }) {
  const label = `${type === 'Entrée' ? 'Coût d’achat' : 'Prix de vente'} / ${form.unit || 'unité'} (FCFA)`
  return <Field label={label}><input type="number" required min="0" value={form.unitPrice} onChange={(event) => setForm({ ...form, unitPrice: event.target.value === '' ? '' : Number(event.target.value) })}/></Field>
}
