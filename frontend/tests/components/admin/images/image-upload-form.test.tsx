import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ImageUploadForm } from '@/components/admin/images/image-upload-form'
import { MAX_IMAGE_BYTES } from '@/lib/admin/images/upload'
import { navigateTo } from '@/lib/browser/navigate'
import { renderWithI18n } from '../../../helpers/i18n'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/lib/browser/navigate', () => ({ navigateTo: vi.fn() }))

const fetchMock = vi.fn<typeof fetch>()
const onResult = vi.fn()
const user = () => userEvent.setup({ applyAccept: false })
const SESSION_ENDED = '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F7'

const fileOf = (name: string, type: string, size = 100) => new File([new Uint8Array(size)], name, { type })
const png = () => fileOf('shirt.png', 'image/png')

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}

function html(redirected: boolean) {
  const response = new Response('<!DOCTYPE html><title>Log in</title>', { status: 200, headers: { 'content-type': 'text/html' } })
  Object.defineProperty(response, 'redirected', { value: redirected })
  return response
}

function renderForm() {
  render(<ImageUploadForm productId={7} colors={[{ id: 1, name: 'Black' }, { id: 3, name: 'Navy' }]} onResult={onResult} />)
}

async function chooseAndSend(file: File | null, options: { color?: string; main?: boolean } = {}) {
  const u = user()
  if (file) await u.upload(screen.getByLabelText('Image files'), file)
  if (options.color) await u.selectOptions(screen.getByLabelText('Color'), options.color)
  if (options.main) await u.click(screen.getByLabelText('Make main'))
  await u.click(screen.getByRole('button', { name: 'Upload image' }))
}

const sentForm = () => fetchMock.mock.calls[0][1]?.body as FormData

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  onResult.mockReset()
  refresh.mockReset()
  vi.mocked(navigateTo).mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ImageUploadForm', () => {
  it('offers only the product variant colors, "No color" first', () => {
    renderForm()
    expect([...(screen.getByLabelText('Color') as HTMLSelectElement).options].map((o) => o.text)).toEqual(['No color', 'Black', 'Navy'])
    expect(screen.getByLabelText('Image files')).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp')
  })

  it('posts the file, color and main flag to the store route, then resets and refreshes (AC 4)', async () => {
    fetchMock.mockResolvedValue(json({ ok: true }))
    renderForm()
    await chooseAndSend(png(), { color: 'Navy', main: true })
    expect(fetchMock).toHaveBeenCalledWith('/admin/products/7/images/upload', expect.objectContaining({ method: 'POST' }))
    expect(sentForm().get('file')).toMatchObject({ size: 100, type: 'image/png' })
    expect(sentForm().get('colorId')).toBe('3')
    expect(sentForm().get('isMain')).toBe('true')
    expect(onResult).toHaveBeenLastCalledWith({ kind: 'status', text: 'Image uploaded.' })
    expect(refresh).toHaveBeenCalled()
    expect(screen.getByLabelText('Color')).toHaveValue('')
    expect(screen.getByLabelText('Make main')).not.toBeChecked()
  })

  it('sends no color and no main flag by default', async () => {
    fetchMock.mockResolvedValue(json({ ok: true }))
    renderForm()
    await chooseAndSend(png())
    expect(sentForm().get('colorId')).toBe('')
    expect(sentForm().get('isMain')).toBeNull()
  })

  it.each([
    ['no file', null, 'Choose an image to upload.'],
    ['a text file named .jpg', fileOf('notes.jpg', 'text/plain'), 'Use a JPEG, PNG or WebP image of up to 10 MB.'],
    ['an image over 10 MB', fileOf('big.png', 'image/png', MAX_IMAGE_BYTES + 1), 'Use a JPEG, PNG or WebP image of up to 10 MB.'],
  ])('refuses %s in the browser and sends nothing (AC 5)', async (_, file, message) => {
    renderForm()
    await chooseAndSend(file)
    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.getByLabelText('Image files')).toHaveAccessibleDescription(expect.stringContaining(message))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("shows the route's field errors on the fields", async () => {
    fetchMock.mockResolvedValueOnce(json({ ok: false, message: 'Please check the highlighted fields.', fieldErrors: { file: 'This file is not a JPEG, PNG or WebP image.' } }, 400))
    fetchMock.mockResolvedValueOnce(json({ ok: false, message: 'Please check the highlighted fields.', fieldErrors: { colorId: "Choose one of the product's colors." } }, 400))
    renderForm()
    await chooseAndSend(png())
    expect(await screen.findByText('This file is not a JPEG, PNG or WebP image.')).toBeInTheDocument()
    await chooseAndSend(png(), { color: 'Black' })
    expect(await screen.findByText("Choose one of the product's colors.")).toBeInTheDocument()
    expect(screen.getByLabelText('Color')).toHaveAccessibleDescription("Choose one of the product's colors.")
    expect(onResult).not.toHaveBeenCalledWith(expect.objectContaining({ kind: 'alert' }))
    expect(refresh).not.toHaveBeenCalled()
  })

  it('shows other failures in the panel', async () => {
    fetchMock.mockImplementation(async () => json({ ok: false, message: 'Please try again.' }, 409))
    renderForm()
    await chooseAndSend(png())
    expect(onResult).toHaveBeenLastCalledWith({ kind: 'alert', text: 'Please try again.' })
  })

  it.each([
    ['a redirected HTML answer (the proxy sent it to login)', () => html(true)],
    ['a 200 HTML answer (the "not allowed" page)', () => html(false)],
    ['an answer without a content type', () => new Response(null, { status: 200 })],
    ['sessionEnded from the route', () => json({ ok: false, message: 'Your session has ended.', sessionEnded: true }, 401)],
  ])('sends the admin to log in and back for %s, never showing a parse error', async (_, answer) => {
    fetchMock.mockResolvedValue(answer())
    renderForm()
    await chooseAndSend(png())
    expect(navigateTo).toHaveBeenCalledWith(SESSION_ENDED)
    expect(onResult).not.toHaveBeenCalledWith(expect.objectContaining({ kind: 'alert' }))
    expect(screen.queryByText(/JSON|Unexpected token/i)).not.toBeInTheDocument()
  })

  it('shows the generic message when the store cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    renderForm()
    await chooseAndSend(png())
    expect(onResult).toHaveBeenLastCalledWith({ kind: 'alert', text: 'Something went wrong. Please try again.' })
    expect(screen.getByRole('button', { name: 'Upload image' })).toBeEnabled()
  })

  it('sends one upload at a time', async () => {
    let finish: (response: Response) => void = () => {}
    fetchMock.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    renderForm()
    const u = user()
    await u.upload(screen.getByLabelText('Image files'), png())
    await u.click(screen.getByRole('button', { name: 'Upload image' }))
    expect(screen.getByRole('button', { name: 'Uploading…' })).toBeDisabled()
    const form = screen.getByRole('form', { name: 'Upload images' }) as HTMLFormElement
    form.requestSubmit()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    finish(json({ ok: true }))
    expect(await screen.findByRole('button', { name: 'Upload image' })).toBeEnabled()
  })

  it('shows a spinner on the button while the image is sent', async () => {
    let finish: (response: Response) => void = () => {}
    fetchMock.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    renderForm()
    const u = user()
    await u.upload(screen.getByLabelText('Image files'), png())
    await u.click(screen.getByRole('button', { name: 'Upload image' }))
    const button = screen.getByRole('button', { name: 'Uploading…' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button.querySelector('svg.animate-spin')).not.toBeNull()
    finish(json({ ok: true }))
    expect(await screen.findByRole('button', { name: 'Upload image' })).not.toHaveAttribute('aria-busy')
  })
})

describe('ImageUploadForm with several files', () => {
  const named = (name: string) => fileOf(name, 'image/png')
  const progress = () => within(screen.getByRole('list', { name: 'Upload progress' }))
  const statusOf = (name: string) => progress().getByText(name).closest('li')

  it('lets the admin choose several images, listing them before sending', async () => {
    renderForm()
    expect(screen.getByLabelText('Image files')).toHaveAttribute('multiple')
    await user().upload(screen.getByLabelText('Image files'), [named('a.png'), named('b.png'), named('c.png')])
    expect(screen.getByRole('button', { name: 'Upload 3 images' })).toBeInTheDocument()
    expect(progress().getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'a.png— Waiting',
      'b.png— Waiting',
      'c.png— Waiting',
    ])
    expect(screen.getByText('The first image becomes the main one.')).toBeInTheDocument()
  })

  it('uploads them one after another with the same color, the first one as main, then refreshes once', async () => {
    const order: string[] = []
    fetchMock.mockImplementation(async (_url, init) => {
      const body = init?.body as FormData
      order.push(`${(body.get('file') as File).name}:${body.get('colorId')}:${body.get('isMain')}`)
      return json({ ok: true })
    })
    renderForm()
    const u = user()
    await u.upload(screen.getByLabelText('Image files'), [named('a.png'), named('b.png')])
    await u.selectOptions(screen.getByLabelText('Color'), 'Black')
    await u.click(screen.getByLabelText('Make main'))
    await u.click(screen.getByRole('button', { name: 'Upload 2 images' }))
    await waitFor(() => expect(onResult).toHaveBeenLastCalledWith({ kind: 'status', text: '2 images uploaded.' }))
    expect(order).toEqual(['a.png:1:true', 'b.png:1:null'])
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('list', { name: 'Upload progress' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upload image' })).toBeEnabled()
  })

  it('checks each file first and reports failures per file, uploading the rest', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ ok: true }))
      .mockResolvedValueOnce(json({ ok: false, message: 'Please check the highlighted fields.', fieldErrors: { file: 'This file is not a JPEG, PNG or WebP image.' } }, 400))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    renderForm()
    const u = user()
    const files = [named('good.png'), fileOf('notes.txt', 'text/plain'), named('fake.png'), named('offline.png'), fileOf('huge.png', 'image/png', MAX_IMAGE_BYTES + 1)]
    await u.upload(screen.getByLabelText('Image files'), files)
    await u.click(screen.getByRole('button', { name: 'Upload 5 images' }))
    await waitFor(() => expect(onResult).toHaveBeenLastCalledWith({ kind: 'alert', text: '1 of 5 images uploaded. The others failed (see below).' }))
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(statusOf('good.png')).toHaveTextContent('Uploaded')
    expect(statusOf('notes.txt')).toHaveTextContent('Failed: Use a JPEG, PNG or WebP image of up to 10 MB.')
    expect(statusOf('fake.png')).toHaveTextContent('Failed: This file is not a JPEG, PNG or WebP image.')
    expect(statusOf('offline.png')).toHaveTextContent('Failed: Something went wrong. Please try again.')
    expect(statusOf('huge.png')).toHaveTextContent('Failed: Use a JPEG, PNG or WebP image of up to 10 MB.')
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('does not refresh when nothing was uploaded, and keeps "Make main" for the first image that arrives', async () => {
    fetchMock.mockResolvedValueOnce(json({ ok: false, message: 'Please try again.' }, 409)).mockResolvedValueOnce(json({ ok: true }))
    renderForm()
    const u = user()
    await u.upload(screen.getByLabelText('Image files'), [named('a.png'), named('b.png')])
    await u.click(screen.getByLabelText('Make main'))
    await u.click(screen.getByRole('button', { name: 'Upload 2 images' }))
    await waitFor(() => expect(onResult).toHaveBeenLastCalledWith({ kind: 'alert', text: '1 of 2 images uploaded. The others failed (see below).' }))
    const sent = fetchMock.mock.calls.map(([, init]) => (init?.body as FormData).get('isMain'))
    expect(sent).toEqual(['true', 'true'])
    expect(statusOf('a.png')).toHaveTextContent('Failed: Please try again.')

    fetchMock.mockReset()
    refresh.mockReset()
    fetchMock.mockImplementation(async () => json({ ok: false, message: 'Please try again.' }, 409))
    await u.upload(screen.getByLabelText('Image files'), [named('c.png'), named('d.png')])
    await u.click(screen.getByRole('button', { name: 'Upload 2 images' }))
    await waitFor(() => expect(onResult).toHaveBeenLastCalledWith({ kind: 'alert', text: '0 of 2 images uploaded. The others failed (see below).' }))
    expect(refresh).not.toHaveBeenCalled()
  })

  it('stops and sends the admin to log in when the session ended', async () => {
    fetchMock.mockResolvedValue(html(true))
    renderForm()
    const u = user()
    await u.upload(screen.getByLabelText('Image files'), [named('a.png'), named('b.png')])
    await u.click(screen.getByRole('button', { name: 'Upload 2 images' }))
    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith(SESSION_ENDED))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('takes images dropped on the file area', async () => {
    fetchMock.mockImplementation(async () => json({ ok: true }))
    renderForm()
    const zone = screen.getByTestId('image-drop-zone')
    const files = [named('x.png'), named('y.png')]
    fireEvent.dragOver(zone, { dataTransfer: { types: ['Files'], files } })
    expect(zone.className).toContain('border-primary')
    fireEvent.drop(zone, { dataTransfer: { types: ['Files'], files } })
    expect(zone.className).not.toContain('border-primary')
    await user().click(screen.getByRole('button', { name: 'Upload 2 images' }))
    await waitFor(() => expect(onResult).toHaveBeenLastCalledWith({ kind: 'status', text: '2 images uploaded.' }))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('ignores a drag without files', () => {
    renderForm()
    const zone = screen.getByTestId('image-drop-zone')
    fireEvent.dragOver(zone, { dataTransfer: { types: ['text/plain'], files: [] } })
    expect(zone.className).not.toContain('border-primary')
    fireEvent.drop(zone, { dataTransfer: { types: ['text/plain'], files: [] } })
    expect(screen.getByRole('button', { name: 'Upload image' })).toBeInTheDocument()
  })

  it('speaks Egyptian Arabic for an Arabic admin', async () => {
    renderWithI18n(<ImageUploadForm productId={7} colors={[{ id: 1, name: 'Black' }]} onResult={onResult} />, 'ar')
    expect(screen.getByRole('form', { name: 'رفع الصور' })).toBeInTheDocument()
    await user().upload(screen.getByLabelText('ملفات الصور'), [named('a.png'), named('b.png'), named('c.png')])
    expect(screen.getByRole('button', { name: 'ارفع 3 صور' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'من غير لون' })).toBeInTheDocument()
  })
})
