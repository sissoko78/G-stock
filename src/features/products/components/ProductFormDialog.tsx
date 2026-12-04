import { useState, type FormEvent } from 'react'
import type { Product } from '../../../shared/types/domain'
import { productFormSchema, type ProductFormData } from '../../../shared/services/appDataSchema'
import { Button } from '../../../shared/components/ui/Button'
import { Field } from '../../../shared/components/ui/Field'
import { Icon } from '../../../shared/components/ui/Icon'
import { Modal } from '../../../shared/components/ui/Modal'

interface Props { product: Product | null; products: Product[]; onClose: () => void; onSave: (product: ProductFormData) => void }
type ProductDraft = Omit<ProductFormData, 'cost' | 'threshold' | 'packagingUnits'> & { cost: number | ''; threshold: number | ''; packagingUnits: { name: string; factor: number | '' }[] }
const blankProduct: ProductDraft = { name: '', sku: '', category: '', unit: 'pièce', cost: '', threshold: '', packagingUnits: [] }

export function ProductFormDialog({ product, products, onClose, onSave }: Props) {
  const [form, setForm] = useState<ProductDraft>(() => product ? { ...product, packagingUnits: product.packagingUnits ?? [] } : blankProduct)
  const [error, setError] = useState('')
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (form.cost === '' || form.threshold === '') { setError("Renseignez le coût d'achat et le seuil d'alerte avant de continuer."); return }
    if (form.packagingUnits.some((item) => !item.name.trim() || item.factor === '')) { setError('Complétez le nom et la conversion de chaque unité de conditionnement.'); return }
    const names = form.packagingUnits.map((item) => item.name.trim().toLocaleLowerCase('fr'))
    if (names.includes(form.unit.toLocaleLowerCase('fr')) || new Set(names).size !== names.length) { setError("Chaque unité de conditionnement doit avoir un nom différent de l'unité de base et des autres unités."); return }
    const parsed = productFormSchema.safeParse({ ...form, cost: Number(form.cost), threshold: Number(form.threshold), packagingUnits: form.packagingUnits.map((item) => ({ ...item, factor: Number(item.factor) })) })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Vérifiez les informations saisies.'); return }
    if (products.some((item) => item.sku.toLowerCase() === parsed.data.sku.toLowerCase() && item.id !== product?.id)) { setError('Cette référence existe déjà. Choisissez-en une autre.'); return }
    onSave({ ...parsed.data, ...(product ? { id: product.id } : {}) })
  }
  return <Modal title={product ? 'Modifier le produit' : 'Ajouter un produit'} onClose={onClose}>
    <form onSubmit={handleSubmit} noValidate className="dialog-form"><ProductFields form={form} setForm={setForm}/>{error && <p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><Button variant="secondary" type="button" onClick={onClose}>Annuler</Button><Button type="submit">{product ? 'Enregistrer le produit' : 'Créer le produit'}</Button></div></form>
  </Modal>
}

function ProductFields({ form, setForm }: { form: ProductDraft; setForm: (form: ProductDraft) => void }) {
  const update = (field: 'name' | 'sku' | 'category' | 'unit' | 'cost' | 'threshold', value: string | number) => setForm({ ...form, [field]: value })
  return <><div className="form-grid"><Field label="Nom du produit"><input autoFocus required value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Ex. Riz parfumé"/></Field>
    <Field label="Référence / SKU"><input required value={form.sku} onChange={(event) => update('sku', event.target.value)} placeholder="Ex. AL-005"/></Field>
    <Field label="Catégorie"><input value={form.category} onChange={(event) => update('category', event.target.value)} placeholder="Ex. Épicerie"/></Field>
    <Field label="Unité de référence du stock"><select disabled={Boolean(form.id)} value={form.unit} onChange={(event) => update('unit', event.target.value)}>{['pièce', 'kg', 'g', 'litre', 'carton', 'sac', 'bidon', 'boîte', 'bouteille', 'paquet'].map((unit) => <option key={unit}>{unit}</option>)}</select></Field>
    <Field label={`Coût d'achat par ${form.unit} (FCFA)`}><input type="number" required min="0" value={form.cost} onChange={(event) => update('cost', event.target.value === '' ? '' : Number(event.target.value))}/></Field>
    <Field label={`Seuil d'alerte (${form.unit})`}><input type="number" required min="0" step="1" value={form.threshold} onChange={(event) => update('threshold', event.target.value === '' ? '' : Number(event.target.value))}/></Field>
  </div>{form.id && <p className="form-hint">L'unité de référence est conservée pour protéger le stock et l'historique.</p>}
    <section className="packaging-editor"><div><b>Unités de conditionnement</b><p>Choisissez de préférence la plus petite unité comme référence. Exemple : 1 paquet = 12 bouteilles. Si l'unité de référence est le paquet, 1 bouteille = 0,083333 paquet.</p></div>
      {form.packagingUnits.map((item, index) => <div className="packaging-row" key={index}><Field label="Nom"><input value={item.name} placeholder="Paquet" onChange={(event) => setForm({ ...form, packagingUnits: form.packagingUnits.map((unit, row) => row === index ? { ...unit, name: event.target.value } : unit) })}/></Field><Field label={`Équivalent en ${form.unit}`}><input type="number" min="0.000000001" step="any" value={item.factor} placeholder="12" onChange={(event) => setForm({ ...form, packagingUnits: form.packagingUnits.map((unit, row) => row === index ? { ...unit, factor: event.target.value === '' ? '' : Number(event.target.value) } : unit) })}/></Field><button className="packaging-remove" type="button" aria-label={`Supprimer ${item.name || 'cette unité'}`} onClick={() => setForm({ ...form, packagingUnits: form.packagingUnits.filter((_, row) => row !== index) })}>×</button></div>)}
      <button className="packaging-add-button" type="button" onClick={() => setForm({ ...form, packagingUnits: [...form.packagingUnits, { name: '', factor: '' }] })}><span className="packaging-add-icon"><Icon name="plus" size={16}/></span><span className="packaging-add-copy"><b>Ajouter une unité</b><small>Ex. carton, paquet ou bouteille</small></span></button>
    </section>
  </>
}
