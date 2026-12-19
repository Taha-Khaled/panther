import { act } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import GlobalError from '@/app/global-error'

afterEach(() => {
  document.cookie = 'locale=; Max-Age=0; Path=/'
})

describe('global error page language', () => {
  it("switches to Arabic in the browser when the visitor's cookie says so", async () => {
    const retry = vi.fn()
    const ui = <GlobalError error={new Error('layout failed')} retry={retry} />
    document.documentElement.innerHTML = renderToString(ui).replace(/^<html[^>]*>|<\/html>$/g, '')
    document.cookie = 'locale=ar; Path=/'
    let root: ReturnType<typeof hydrateRoot> | undefined
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    await act(async () => {
      root = hydrateRoot(document, ui, { onRecoverableError: () => {} })
    })
    expect(document.documentElement).toHaveAttribute('lang', 'ar')
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(document.body).toHaveTextContent('حصلت مشكلة')
    expect(document.title).toBe('حصلت مشكلة | Panther')
    errors.mockRestore()
    await act(async () => root?.unmount())
  })
})
