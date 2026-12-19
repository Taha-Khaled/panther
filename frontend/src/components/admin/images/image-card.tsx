'use client'

import { Trash2 } from 'lucide-react'
import Image from 'next/image'
import { type FormEvent, useState, useTransition } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n/client'
import type { AdminActionResult } from '@/lib/admin/action-result'
import { deleteImageAction, updateImageAction } from '@/lib/admin/images/actions'
import { imageSchemas, MAX_DISPLAY_ORDER } from '@/lib/admin/images/schema'
import type { PanelMessage } from '@/components/admin/variants/variants-table'

export interface ImageCardImage {
  id: number
  /** Absolute: the page resolves it with the images base URL. */
  src: string
  alt: string
  displayOrder: number
  isMain: boolean
}

interface ImageCardProps {
  productId: number
  image: ImageCardImage
  /** "Black image 2", for accessible names and messages. */
  label: string
  /** The images panel shows the outcome, so it stays after the page refreshes. */
  onResult: (message: PanelMessage | null) => void
}

/** One image with its main badge and display order: Make main, change the order, delete (FR-021). */
export function ImageCard({ productId, image, label, onResult }: Readonly<ImageCardProps>) {
  const [order, setOrder] = useState(String(image.displayOrder))
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  // The button whose action is running shows the spinner; the others wait.
  const [running, setRunning] = useState<'main' | 'order' | 'delete' | null>(null)
  const orderId = `image-order-${image.id}`
  const { t, format } = useI18n()
  const text = t.admin.images
  const busy = (which: 'main' | 'order' | 'delete') => pending && running === which

  const run = (which: 'main' | 'order' | 'delete', action: () => Promise<AdminActionResult>, success: (notice?: string) => string) => {
    onResult(null)
    setError(null)
    setRunning(which)
    startTransition(async () => {
      const result = await action()
      if (result.ok) {
        onResult({ kind: 'status', text: success(result.notice) })
        return
      }
      if (result.fieldErrors?.displayOrder) setError(result.fieldErrors.displayOrder)
      else onResult({ kind: 'alert', text: result.message })
    })
  }

  const makeMain = () =>
    run('main', () => updateImageAction({ productId, imageId: image.id, isMain: true }), () => format(text.nowMain, { image: label }))

  const saveOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = imageSchemas(t.admin.validation).displayOrder.safeParse(order.trim() === '' ? Number.NaN : Number(order))
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    run(
      'order',
      () => updateImageAction({ productId, imageId: image.id, displayOrder: parsed.data }),
      () => format(text.orderSaved, { image: label, order: parsed.data }),
    )
  }

  const remove = () =>
    run('delete', () => deleteImageAction({ productId, imageId: image.id }), (notice) => notice ?? format(text.deleted, { image: label }))

  return (
    <li className="flex flex-col gap-2 rounded-lg border p-2" aria-label={label}>
      <div className="relative aspect-square overflow-hidden rounded-md bg-muted">
        <Image src={image.src} alt={image.alt} fill sizes="(min-width: 768px) 200px, 50vw" className="object-cover" />
        {image.isMain && <Badge className="absolute start-2 top-2">{text.main}</Badge>}
      </div>
      <form onSubmit={saveOrder} noValidate className="flex items-center gap-2" aria-label={format(text.orderFor, { image: label })}>
        <Input
          id={orderId}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_DISPLAY_ORDER}
          step={1}
          className="w-20"
          aria-label={format(text.orderFor, { image: label })}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${orderId}-error` : undefined}
          value={order}
          onChange={(event) => setOrder(event.target.value)}
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending} loading={busy('order')}>
          {t.admin.common.save}
        </Button>
      </form>
      {error && (
        <p id={`${orderId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        {image.isMain ? (
          <span className="text-sm text-muted-foreground">{text.mainImage}</span>
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            loading={busy('main')}
            onClick={makeMain}
            aria-label={format(text.makeMainLabel, { image: label })}
          >
            {text.makeMain}
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={format(text.deleteLabel, { image: label })} disabled={pending} loading={busy('delete')}>
              <Trash2 aria-hidden="true" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{format(text.deleteTitle, { image: label })}</AlertDialogTitle>
              <AlertDialogDescription>{text.deleteBody}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{text.keep}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={remove}>
                {t.admin.common.delete}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  )
}
