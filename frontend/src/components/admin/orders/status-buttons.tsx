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
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { changeOrderStatusAction } from '@/lib/admin/orders/actions'
import { orderStatusActions } from '@/lib/admin/orders/status-actions'
import type { OrderStatus } from '@/lib/api/types'

interface StatusButtonsProps {
  orderId: number
  orderNumber: string
  allowedNextStatuses: OrderStatus[]
}

type Message = { kind: 'status' | 'alert'; text: string }

interface ConfirmButtonProps {
  label: string
  confirmation: string
  disabled: boolean
  loading: boolean
  onConfirm: () => void
}

function ConfirmButton({ label, confirmation, disabled, loading, onConfirm }: Readonly<ConfirmButtonProps>) {
  const text = useT().admin.orders
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" disabled={disabled} loading={loading}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{text.cancelTitle}</AlertDialogTitle>
          <AlertDialogDescription>{confirmation}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{text.keep}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {text.cancelOrder}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * One button per status the API allows next (spec US5, research R9); none for Delivered or
 * Cancelled orders. The action revalidates the page, so the new status and its buttons appear; the
 * message stays after that refresh. The button being saved shows a spinner; the others wait.
 */
export function StatusButtons({ orderId, orderNumber, allowedNextStatuses }: Readonly<StatusButtonsProps>) {
  const [pending, startTransition] = useTransition()
  const [target, setTarget] = useState<OrderStatus | null>(null)
  const [message, setMessage] = useState<Message | null>(null)
  const text = useT().admin.orders
  const actions = orderStatusActions(orderNumber, allowedNextStatuses, text)
  const busy = (status: OrderStatus) => pending && target === status

  const change = (status: OrderStatus) => {
    setMessage(null)
    setTarget(status)
    startTransition(async () => {
      const result = await changeOrderStatusAction({ orderId, status })
      if (result.ok) {
        setMessage(result.notice ? { kind: 'status', text: result.notice } : null)
        return
      }
      setMessage({ kind: 'alert', text: result.message })
    })
  }

  return (
    <section aria-labelledby="order-actions" className="flex flex-col gap-3">
      <h2 id="order-actions" className="text-lg font-semibold">
        {text.actions}
      </h2>
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {actions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{text.noActions}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) =>
            action.confirmation ? (
              <ConfirmButton
                key={action.status}
                label={action.label}
                confirmation={action.confirmation}
                disabled={pending}
                loading={busy(action.status)}
                onConfirm={() => change(action.status)}
              />
            ) : (
              <Button key={action.status} disabled={pending} loading={busy(action.status)} onClick={() => change(action.status)}>
                {action.label}
              </Button>
            ),
          )}
        </div>
      )}
    </section>
  )
}
