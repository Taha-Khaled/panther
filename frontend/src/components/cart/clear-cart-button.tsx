'use client'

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

interface ClearCartButtonProps {
  onConfirm: () => void
  disabled?: boolean
  /** The cart is being cleared: a spinner, and the button waits. */
  loading?: boolean
}

/** "Clear cart", only after the user confirms (spec FR-014). */
export function ClearCartButton({ onConfirm, disabled = false, loading = false }: Readonly<ClearCartButtonProps>) {
  const t = useT()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" disabled={disabled} loading={loading}>
          {t.cart.clear}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.cart.clearTitle}</AlertDialogTitle>
          <AlertDialogDescription>{t.cart.clearBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.cart.keepItems}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {t.cart.clear}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
