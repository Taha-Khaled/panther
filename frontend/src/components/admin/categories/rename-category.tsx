'use client'

import { type FormEvent, useState, useTransition } from 'react'
import type { PanelMessage } from '@/components/admin/variants/variants-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n/client'
import { renameCategoryAction } from '@/lib/admin/categories/actions'
import { categorySchemas } from '@/lib/admin/categories/schema'

interface RenameCategoryProps {
  categoryId: number
  name: string
  slug: string
  onResult: (message: PanelMessage | null) => void
}

/** Renames a category in place; the slug stays, and the form says so (spec FR-025). */
export function RenameCategory({ categoryId, name, slug, onResult }: Readonly<RenameCategoryProps>) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(name)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const inputId = `category-rename-${categoryId}`
  const { t, format } = useI18n()
  const text = t.admin.categories

  const close = () => {
    setOpen(false)
    setValue(name)
    setError(null)
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = categorySchemas(t.admin.validation).name.safeParse(value)
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    setError(null)
    onResult(null)
    startTransition(async () => {
      const result = await renameCategoryAction({ categoryId, name: parsed.data })
      if (result.ok) {
        onResult({ kind: 'status', text: result.notice ?? format(text.renamed, { name: parsed.data, slug }) })
        setOpen(false)
        return
      }
      if (result.fieldErrors?.name) setError(result.fieldErrors.name)
      else onResult({ kind: 'alert', text: result.message })
    })
  }

  if (!open) {
    return (
      <Button variant="outline" size="sm" aria-label={format(text.renameLabel, { name })} onClick={() => setOpen(true)}>
        {text.rename}
      </Button>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label={format(text.renameLabel, { name })} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={inputId}
          className="w-48"
          aria-label={format(text.newNameFor, { name })}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error ${inputId}-note` : `${inputId}-note`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <Button type="submit" size="sm" loading={pending}>
          {t.admin.common.save}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={close} disabled={pending}>
          {t.admin.common.cancel}
        </Button>
      </div>
      {error && (
        <p id={`${inputId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p id={`${inputId}-note`} className="text-sm text-muted-foreground">
        {format(text.slugStays, { slug })}
      </p>
    </form>
  )
}
