// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@line/liff', () => ({ default: { login: vi.fn(), isLoggedIn: () => false } }))
vi.mock('@/lib/liff-context', () => ({
  useLiffContext: () => ({
    profile: { userId: 'Ustaff' },
    isReady: true,
    isInClient: true,
    scanCode: async () => ({ value: 'Uscanned' }),
  }),
}))
vi.mock('@/components/page-header', () => ({ PageHeader: () => null }))
vi.mock('@/components/bottom-nav', () => ({ BottomNav: () => null }))
vi.mock('@/components/branded-qr-code', () => ({ BrandedQRCode: () => null }))
vi.mock('@/components/waste-cart', () => ({ WasteCart: () => null }))
vi.mock('@/components/admin/admin-points-card', () => ({ AdminPointsCard: () => null }))

import { AdminProvider } from '@/lib/admin-context'
import ProfileScannerPage from './page'

// The in-app scanner. A 401 used to be reported as "profile not found"; it
// means staff need to log in, after which the scan should carry on by itself.

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })

const scannedUser = {
  name: 'สมชาย',
  avatar: '/placeholder-user.jpg',
  co2Reduced: 0,
  treesPlanted: 0,
  totalRecycled: 0,
}

describe('ProfileScannerPage', () => {
  let container: HTMLDivElement
  let root: Root
  let cookieValid: boolean

  const keyInput = () => container.querySelector('input[placeholder="Admin Key"]') as HTMLInputElement | null
  const button = (text: string) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(text))
  const click = (el: Element | null | undefined) =>
    act(async () => {
      el!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

  beforeEach(async () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    cookieValid = false
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('/api/admin/session')) return json(200, { isAdmin: cookieValid })
        if (url.includes('/api/admin/verify-key')) {
          cookieValid = true
          return json(200, { success: true })
        }
        if (url.endsWith('/api/admin/profile/Uscanned')) {
          return cookieValid ? json(200, scannedUser) : json(401, { error: 'Unauthorized' })
        }
        throw new Error(`Unexpected fetch in this test: ${url}`)
      }),
    )
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root.render(
        <AdminProvider>
          <ProfileScannerPage />
        </AdminProvider>,
      )
    })
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  it('asks for the admin key after a scan without a session, then shows that user', async () => {
    await click(button('สแกน QR Code'))

    expect(keyInput()).not.toBeNull()
    expect(container.textContent).not.toContain('ไม่พบข้อมูลโปรไฟล์นี้')

    await act(async () => {
      const input = keyInput()!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'KEY')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await click(container.querySelector('button[type="submit"]'))
    await click(button('ดำเนินการต่อ'))

    expect(container.textContent).toContain('สมชาย')
  })

  it('says a login is needed when the modal is dismissed', async () => {
    await click(button('สแกน QR Code'))
    await click(container.querySelector('button[aria-label="ปิด"]'))

    expect(keyInput()).toBeNull()
    expect(container.textContent).toContain('กรุณาเข้าสู่ระบบผู้ดูแล')
  })
})
