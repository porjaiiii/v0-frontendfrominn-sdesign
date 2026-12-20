// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const liffState = vi.hoisted(() => ({ isReady: true }))

vi.mock('next/navigation', () => ({ useParams: () => ({ lineUserId: 'Uscanned' }) }))
vi.mock('@line/liff', () => ({ default: { login: vi.fn(), isLoggedIn: () => false } }))
vi.mock('@/lib/liff-context', () => ({
  useLiffContext: () => ({ profile: { userId: 'Ustaff' }, isReady: liffState.isReady }),
}))
vi.mock('@/components/page-header', () => ({ PageHeader: () => null }))
vi.mock('@/components/branded-qr-code', () => ({ BrandedQRCode: () => null }))
vi.mock('@/components/waste-cart', () => ({ WasteCart: () => null }))
vi.mock('@/components/admin/admin-points-card', () => ({ AdminPointsCard: () => null }))

import { AdminProvider } from '@/lib/admin-context'
import ProfileViewPage from './page'

// Where LINE's QR scanner lands staff. Without an admin session the page used
// to sit on its loading spinner forever; it must ask for the admin key instead.

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })

describe('ProfileViewPage', () => {
  let container: HTMLDivElement
  let root: Root
  /** Whether the "server" currently accepts this browser's admin cookie. */
  let cookieValid: boolean
  let sessionSaysAdmin: boolean
  let fetchMock: ReturnType<typeof vi.fn>

  const keyInput = () => container.querySelector('input[placeholder="Admin Key"]') as HTMLInputElement | null
  const button = (text: string) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(text))
  const click = (el: Element | null | undefined) =>
    act(async () => {
      el!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
  const profileCalls = () =>
    fetchMock.mock.calls.filter(([url]) => String(url).includes('/api/admin/profile/'))

  const render = () =>
    act(async () => {
      root.render(
        <AdminProvider>
          <ProfileViewPage />
        </AdminProvider>,
      )
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

  const logIn = async () => {
    await act(async () => {
      const input = keyInput()!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'KEY')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await click(container.querySelector('button[type="submit"]'))
  }

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    liffState.isReady = true
    cookieValid = false
    sessionSaysAdmin = false
    fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/admin/session')) return json(200, { isAdmin: sessionSaysAdmin })
      if (url.includes('/api/admin/verify-key')) {
        cookieValid = true
        return json(200, { success: true })
      }
      if (url.includes('/api/admin/profile/')) {
        return cookieValid ? json(200, { lineUserId: 'Uscanned' }) : json(401, { error: 'Unauthorized' })
      }
      throw new Error(`Unexpected fetch in this test: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  it('asks for the admin key when there is no admin session', async () => {
    await render()

    expect(keyInput()).not.toBeNull()
    expect(profileCalls()).toHaveLength(0)
  })

  it('shows the scanned user once staff have logged in', async () => {
    await render()
    await logIn()
    await click(button('ดำเนินการต่อ'))

    expect(container.textContent).toContain('ข้อมูลการสแกน')
    expect(button('ดำเนินการต่อ')).toBeUndefined()
    expect(profileCalls()).toHaveLength(1)
  })

  it('does not ask staff who already have a session', async () => {
    sessionSaysAdmin = true
    cookieValid = true
    await render()

    expect(keyInput()).toBeNull()
    expect(container.textContent).toContain('ข้อมูลการสแกน')
  })

  it('asks again when the session turns out to be dead, then loads the user', async () => {
    sessionSaysAdmin = true
    await render()

    expect(keyInput()).not.toBeNull()

    await logIn()
    await click(button('ดำเนินการต่อ'))
    expect(container.textContent).toContain('ข้อมูลการสแกน')
  })

  it('can be dismissed and reopened rather than trapping the visitor', async () => {
    await render()
    await click(container.querySelector('button[aria-label="ปิด"]'))

    expect(keyInput()).toBeNull()

    await click(button('เข้าสู่ระบบผู้ดูแล'))
    expect(keyInput()).not.toBeNull()
  })

  // Activating a key needs the LINE ID token, which only exists after LIFF init.
  it('waits for LIFF before asking', async () => {
    liffState.isReady = false
    await render()

    expect(keyInput()).toBeNull()
  })
})
