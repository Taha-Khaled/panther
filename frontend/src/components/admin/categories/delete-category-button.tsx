'use client'

import { Trash2 } from 'lucide-react'
import { useTransition } from 'react'
import type { PanelMessage } from '@/components/admin/variants/variants-table'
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
import { useI18n } from '@/i18n/client'
import { deleteCategoryAction } from '@/lib/admin/categories/actions'

interface DeleteCategoryButtonProps {
  categoryId: number
  name: string
  /** The tree shows the outcome, so it stays after the category is gone. */
  onResult: (message: PanelMessage | null) => void
}

/** Deletes a category after a confirmation (spec FR-026): one still in use can't be deleted. */
export function DeleteCategoryButton({ categoryId, name, onResult }: Readonly<DeleteCategoryButtonProps>) {
  const [pending, startTransition] = useTransition()
  const { t, format } = useI18n()
  const text = t.admin.categories

  const remove = () => {
    onResult(null)
    startTransition(async () => {
      const result = await deleteCategoryAction({ categoryId })
      onResult(result.ok ? { kind: 'status', text: format(text.deleted, { name }) } : { kind: 'alert', text: result.message })
    })
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={format(text.deleteLabel, { name })} loading={pending}>
          <Trash2 aria-hidden="true" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{format(text.deleteTitle, { name })}</AlertDialogTitle>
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
  )
}
