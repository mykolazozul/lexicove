// The browser's own "Please fill out this field" bubble is in the browser's language and looks
// like no part of Lexicove. Every form keeps its `required`/`type="email"` checks, but when one
// fails the native bubble is swapped for the app's own hint: a red frame on the field, a toast in
// the interface language, and the cursor in the first field to fix.
import i18n from './i18n'
import { toast } from '../stores/toast'

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

function message(field: Field): string {
  const v = field.validity
  if (v.valueMissing) return i18n.t('errors.required')
  if (v.typeMismatch && field.type === 'email') return i18n.t('errors.badEmail')
  if (v.tooShort) return i18n.t('errors.tooShort', { count: (field as HTMLInputElement).minLength })
  return i18n.t('errors.checkField')
}

let lastToast = 0

export function installFormHints() {
  if (typeof document === 'undefined') return
  document.addEventListener(
    'invalid',
    (event) => {
      const field = event.target as Field
      if (!('validity' in field)) return
      event.preventDefault()
      field.setAttribute('aria-invalid', 'true')
      const clear = () => {
        field.removeAttribute('aria-invalid')
        field.removeEventListener('input', clear)
      }
      field.addEventListener('input', clear)
      // One hint per submit, for the first field that needs fixing.
      const now = Date.now()
      if (now - lastToast < 300) return
      lastToast = now
      field.focus()
      toast(message(field), 'error')
    },
    true,
  )
}
