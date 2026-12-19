'use client'

import { useState, useTransition } from 'react'
import { Notice } from '@/components/admin/notice'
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
import { useI18n } from '@/i18n/client'
import { interpolate } from '@/i18n/format'
import type { AdminActionFailure } from '@/lib/admin/action-result'
import { type AdminText, EN_ADMIN } from '@/lib/admin/i18n'
import { setProductStatusAction } from '@/lib/admin/products/actions'

interface StatusPanelProps {
  productId: number
  productName: string
  isActive: boolean
}

type Message = { kind: 'status' | 'alert'; text: string; missing?: string }

/** "It has no variants and no images yet." for a `productNotReady` result (FR-014). */
export function missingText(
  missing: NonNullable<AdminActionFailure['missing']>,
  m: AdminText['status'] = EN_ADMIN.status,
): string | undefined {
  const parts = [missing.variants && m.noVariants, missing.images && m.noImages].filter(Boolean)
  return parts.length > 0 ? interpolate(m.missing, { parts: parts.join(m.and) }) : undefined
}

/**
 * The product's status with Activate, or Deactivate after a confirmation that says it leaves the
 * store at once (spec FR-014, FR-015). The message stays after the page refreshes with the new status.
 */
export function StatusPanel({ productId, productName, isActive }: Readonly<StatusPanelProps>) {
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<Message | null>(null)
  const { t, format } = useI18n()
  const text = t.admin.status

  const change = (active: boolean) => {
    setMessage(null)
    startTransition(async () => {
      const result = await setProductStatusAction({ productId, active })
      if (result.ok) {
        setMessage(result.notice ? { kind: 'status', text: result.notice } : null)
        return
      }
      setMessage({ kind: 'alert', text: result.message, missing: result.missing && missingText(result.missing, text) })
    })
  }

  return (
    <section aria-labelledby="product-status" className="flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="product-status" className="font-semibold">
          {text.title}
        </h2>
        <Badge variant={isActive ? 'default' : 'outline'}>{isActive ? t.admin.common.active : t.admin.common.inactive}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">{isActive ? text.activeHint : text.inactiveHint}</p>
      {isActive ? (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="self-start" loading={pending}>
              {text.deactivate}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{format(text.deactivateTitle, { name: productName })}</AlertDialogTitle>
              <AlertDialogDescription>{text.deactivateBody}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{text.keepActive}</AlertDialogCancel>
              <AlertDialogAction onClick={() => change(false)}>{text.deactivate}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        <Button className="self-start" loading={pending} onClick={() => change(true)}>
          {text.activate}
        </Button>
      )}
      {message && (
        <Notice kind={message.kind}>
          {message.text}
          {message.missing && ` ${message.missing}`}
        </Notice>
      )}
    </section>
  )
}
