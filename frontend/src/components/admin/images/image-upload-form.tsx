'use client'

import { Check, Loader2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type DragEvent, type FormEvent, useRef, useState } from 'react'
import { NativeSelect } from '@/components/admin/native-select'
import type { PanelMessage } from '@/components/admin/variants/variants-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useI18n } from '@/i18n/client'
import type { AdminActionResult } from '@/lib/admin/action-result'
import { checkImageFile, IMAGE_ACCEPT } from '@/lib/admin/images/upload'
import { navigateTo } from '@/lib/browser/navigate'
import { cn } from '@/lib/utils'

interface ImageUploadFormProps {
  productId: number
  /** The colors the product has variants in: the only colors an image can belong to. */
  colors: { id: number; name: string }[]
  onResult: (message: PanelMessage | null) => void
}

type FieldErrors = Partial<Record<'file' | 'colorId', string>>

/** One chosen file on its way up: waiting, being sent, sent, or refused (with the reason). */
export interface UploadItem {
  key: string
  name: string
  status: 'pending' | 'uploading' | 'done' | 'failed'
  reason?: string
}

const SESSION_ENDED = 'sessionEnded'

const isJson = (response: Response) => response.headers.get('content-type')?.includes('application/json') ?? false

/**
 * Posts one image to the store's upload route (contracts/upload.md). The route sits under `/admin`,
 * so an ended session gets the proxy's redirect to login and a non-admin its HTML page: any
 * redirected or non-JSON answer, like `sessionEnded`, means "log in again" and is never parsed.
 */
async function postUpload(productId: number, body: FormData): Promise<AdminActionResult | typeof SESSION_ENDED> {
  const response = await fetch(`/admin/products/${productId}/images/upload`, { method: 'POST', body })
  if (response.redirected || !isJson(response)) return SESSION_ENDED
  const result = (await response.json()) as AdminActionResult
  return !result.ok && result.sessionEnded ? SESSION_ENDED : result
}

function fieldId(field: keyof FieldErrors) {
  return field === 'file' ? 'image-file' : 'image-color'
}

function FieldError({ field, errors }: Readonly<{ field: keyof FieldErrors; errors: FieldErrors }>) {
  const message = errors[field]
  if (!message) return null
  return (
    <p id={`${fieldId(field)}-error`} className="text-sm text-destructive">
      {message}
    </p>
  )
}

const describedBy = (field: keyof FieldErrors, errors: FieldErrors, extra?: string) =>
  [errors[field] ? `${fieldId(field)}-error` : undefined, extra].filter(Boolean).join(' ') || undefined

/** The reason a failed upload gives: its file or color message, else the route's message. */
const failureReason = (result: Extract<AdminActionResult, { ok: false }>) =>
  result.fieldErrors?.file ?? result.fieldErrors?.colorId ?? result.message

function StatusIcon({ status }: Readonly<{ status: UploadItem['status'] }>) {
  if (status === 'uploading') return <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" />
  if (status === 'done') return <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />
  if (status === 'failed') return <X aria-hidden="true" className="size-4 shrink-0 text-destructive" />
  return <span aria-hidden="true" className="size-4 shrink-0 rounded-full border" />
}

/** Each file of a several-file upload with its status, announced as it changes. */
export function UploadProgress({ items }: Readonly<{ items: readonly UploadItem[] }>) {
  const { t, format } = useI18n()
  const text = t.admin.images
  const statusText = (item: UploadItem) => {
    if (item.status === 'uploading') return text.fileUploading
    if (item.status === 'done') return text.fileDone
    if (item.status === 'failed') return format(text.fileFailed, { reason: item.reason ?? t.errors.generic })
    return text.filePending
  }
  return (
    <ul aria-label={text.progress} aria-live="polite" className="flex flex-col gap-1 text-sm sm:col-span-4">
      {items.map((item) => (
        <li
          key={item.key}
          data-status={item.status}
          className={cn('flex items-center gap-2', item.status === 'failed' && 'text-destructive')}
        >
          <StatusIcon status={item.status} />
          <bdi className="min-w-0 truncate font-medium">{item.name}</bdi>
          <span className="text-muted-foreground">— {statusText(item)}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * One or several images at once, all for the same color, with "Make main" for the first (spec
 * FR-021, AC 4, AC 5). Each file is checked in the browser, then sent one after another to the
 * single-image upload route; several files show their own status as they go. One file keeps the
 * field messages under the fields. The gallery refreshes once something was uploaded.
 */
export function ImageUploadForm({ productId, colors, onResult }: Readonly<ImageUploadFormProps>) {
  const router = useRouter()
  const { t, plural, format } = useI18n()
  const text = t.admin.images
  const formRef = useRef<HTMLFormElement>(null)
  const sending = useRef(false)
  const [files, setFiles] = useState<File[]>([])
  const [items, setItems] = useState<UploadItem[] | null>(null)
  const [dragging, setDragging] = useState(false)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  const choose = (chosen: File[]) => {
    setFiles(chosen)
    setItems(null)
    setErrors({})
  }

  const update = (key: string, change: Partial<UploadItem>) =>
    setItems((current) => current?.map((item) => (item.key === key ? { ...item, ...change } : item)) ?? null)

  const sessionEnded = () => navigateTo(`/auth/session-ended?returnUrl=${encodeURIComponent(`/admin/products/${productId}`)}`)

  const finishAll = (done: number, total: number) => {
    if (done > 0) {
      formRef.current?.reset()
      setFiles([])
      router.refresh()
    }
    if (done === total) {
      setItems(null)
      onResult({ kind: 'status', text: plural(text.uploaded, done) })
    } else {
      onResult({ kind: 'alert', text: format(text.someFailed, { done, total }) })
    }
  }

  /** One file: field messages on the fields, other failures in the panel (the original form). */
  const uploadOne = async (file: File, colorId: string, isMain: boolean) => {
    const result = await postUpload(productId, formFor(file, colorId, isMain))
    if (result === SESSION_ENDED) return sessionEnded()
    if (result.ok) return finishAll(1, 1)
    const fieldErrors = { file: result.fieldErrors?.file, colorId: result.fieldErrors?.colorId }
    setErrors(fieldErrors)
    if (!fieldErrors.file && !fieldErrors.colorId) onResult({ kind: 'alert', text: result.message })
  }

  /** Several files: each checked, then sent one after another with its own status. */
  const uploadMany = async (chosen: File[], colorId: string, isMain: boolean) => {
    const queue: UploadItem[] = chosen.map((file, index) => {
      const problem = checkImageFile(file, text)
      return { key: `${index}-${file.name}`, name: file.name, status: problem ? 'failed' : 'pending', reason: problem ?? undefined }
    })
    setItems(queue)
    let done = 0
    let mainSent = false
    for (const [index, item] of queue.entries()) {
      if (item.status === 'failed') continue
      update(item.key, { status: 'uploading' })
      try {
        // "Make main" goes with the first image that arrives.
        const result = await postUpload(productId, formFor(chosen[index], colorId, isMain && !mainSent))
        if (result === SESSION_ENDED) return sessionEnded()
        if (result.ok) {
          mainSent = true
          done += 1
          update(item.key, { status: 'done' })
        } else {
          update(item.key, { status: 'failed', reason: failureReason(result) })
        }
      } catch {
        update(item.key, { status: 'failed', reason: t.errors.generic })
      }
    }
    finishAll(done, queue.length)
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (sending.current) return
    onResult(null)
    const data = new FormData(event.currentTarget)
    const colorId = String(data.get('colorId') ?? '')
    const isMain = data.get('isMain') === 'true'
    if (files.length <= 1) {
      const fileError = checkImageFile(files[0], text)
      if (fileError) {
        setErrors({ file: fileError })
        return
      }
    }
    setErrors({})
    sending.current = true
    setPending(true)
    try {
      if (files.length === 1) await uploadOne(files[0], colorId, isMain)
      else await uploadMany(files, colorId, isMain)
    } catch {
      onResult({ kind: 'alert', text: t.errors.generic })
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (pending || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setDragging(true)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    if (pending) return
    const dropped = [...event.dataTransfer.files]
    if (dropped.length > 0) choose(dropped)
  }

  const count = Math.max(files.length, 1)

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate aria-label={text.uploadForm} aria-busy={pending} className="grid items-start gap-3 sm:grid-cols-4">
      <div
        data-testid="image-drop-zone"
        onDragOver={onDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex flex-col gap-1.5 rounded-lg border border-dashed p-3 sm:col-span-2',
          dragging && 'border-primary bg-primary/5',
        )}
      >
        <Label htmlFor="image-file">{text.files}</Label>
        <Input
          id="image-file"
          name="file"
          type="file"
          multiple
          accept={IMAGE_ACCEPT}
          disabled={pending}
          aria-invalid={errors.file ? true : undefined}
          aria-describedby={describedBy('file', errors, 'image-file-hint')}
          onChange={(event) => choose([...(event.currentTarget.files ?? [])])}
        />
        <FieldError field="file" errors={errors} />
        <p id="image-file-hint" className="text-xs text-muted-foreground">
          {text.filesHint} {text.dropHint}.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="image-color">{text.color}</Label>
        <NativeSelect
          id="image-color"
          name="colorId"
          defaultValue=""
          disabled={pending}
          aria-invalid={errors.colorId ? true : undefined}
          aria-describedby={describedBy('colorId', errors)}
        >
          <option value="">{t.admin.common.noColor}</option>
          {colors.map((color) => (
            <option key={color.id} value={color.id}>
              {color.name}
            </option>
          ))}
        </NativeSelect>
        <FieldError field="colorId" errors={errors} />
      </div>
      <div className="flex flex-col gap-3 sm:mt-6">
        <div className="flex items-center gap-2">
          <input id="image-main" name="isMain" type="checkbox" value="true" disabled={pending} className="size-4 accent-primary" />
          <Label htmlFor="image-main">{text.makeFirstMain}</Label>
        </div>
        {files.length > 1 && <p className="text-xs text-muted-foreground">{text.makeFirstMainHint}</p>}
        <Button type="submit" loading={pending}>
          {pending ? text.uploading : plural(text.upload, count)}
        </Button>
      </div>
      {items ? (
        <UploadProgress items={items} />
      ) : (
        files.length > 1 && <UploadProgress items={files.map((file, index) => ({ key: `${index}-${file.name}`, name: file.name, status: 'pending' }))} />
      )}
    </form>
  )
}

function formFor(file: File, colorId: string, isMain: boolean): FormData {
  const form = new FormData()
  form.set('file', file)
  form.set('colorId', colorId)
  if (isMain) form.set('isMain', 'true')
  return form
}
