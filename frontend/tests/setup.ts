import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { setTestEnv } from './helpers/env'
import { resetCallCounts } from './msw/handlers'
import { server } from './msw/server'
import { resetAdminState } from './msw/admin'
import { resetGovernorateState } from './msw/governorates'
import { resetShoppingState } from './msw/shopping'

setTestEnv()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))

afterEach(() => {
  server.resetHandlers()
  resetCallCounts()
  resetShoppingState()
  resetAdminState()
  resetGovernorateState()
  if (typeof document !== 'undefined') {
    cleanup()
    // renderWithI18n sets the document's language and direction.
    document.documentElement.removeAttribute('lang')
    document.documentElement.removeAttribute('dir')
  }
})

afterAll(() => server.close())
