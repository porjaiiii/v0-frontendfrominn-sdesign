'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Image from 'next/image'
import { AdminLoginModal } from '@/components/admin-login-modal'
import { AdminPointsCard } from '@/components/admin/admin-points-card'
import { PageHeader } from '@/components/page-header'
import { WasteCart } from '@/components/waste-cart'
import { AlertCircle, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAdmin } from '@/lib/admin-context'
import { apiFetch } from '@/lib/api-client'
import { useLiffContext } from '@/lib/liff-context'

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#154212] mx-auto mb-4" />
        <p className="text-[#666666]">กำลังโหลดข้อมูล...</p>
      </div>
    </div>
  )
}

/**
 * Where a user's QR code leads, usually opened straight from LINE's scanner —
 * so staff can arrive here without an admin session and have to be asked.
 */
export default function ProfileViewPage() {
  const params = useParams()
  const lineUserId = decodeURIComponent(params.lineUserId as string)
  const { isAdmin, isInitializing } = useAdmin()
  const { isReady } = useLiffContext()
  const [loginOpen, setLoginOpen] = useState(false)

  // Activating an admin key needs the LINE ID token, so wait for LIFF as well.
  const checking = isInitializing || !isReady

  useEffect(() => {
    if (!checking && !isAdmin) setLoginOpen(true)
  }, [checking, isAdmin])

  return (
    <>
      {isAdmin ? (
        <ScannedProfile lineUserId={lineUserId} />
      ) : checking ? (
        <LoadingScreen />
      ) : (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6">
          <Lock className="w-16 h-16 text-[#154212] mb-4" />
          <h1 className="text-xl font-semibold text-[#154212] mb-2">สำหรับผู้ดูแลระบบ</h1>
          <p className="text-center text-[#666666] mb-6">กรุณาเข้าสู่ระบบผู้ดูแลเพื่อดูข้อมูลผู้ใช้</p>
          <Button onClick={() => setLoginOpen(true)} className="bg-[#154212] hover:bg-[#154212]/90 text-white">
            เข้าสู่ระบบผู้ดูแล
          </Button>
        </div>
      )}

      {/* Outside the branches above: isAdmin flips before the modal's last step. */}
      <AdminLoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={() => setLoginOpen(false)}
      />
    </>
  )
}

/** Rendered only for admins. */
function ScannedProfile({ lineUserId }: { lineUserId: string }) {
  const { adminSessionLost } = useAdmin()

  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [totalWeight, setTotalWeight] = useState(0)
  // Bumped whenever the cart changes, so the balance reflects a just-confirmed record.
  const [pointsRefresh, setPointsRefresh] = useState(0)
  const [sortMode, setSortMode] = useState<'date' | 'weight'>('date')

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true)
        setError(null)
        // Reading somebody else's profile is an admin action, so it goes to the
        // admin route. /api/profile/[id] now serves only the caller's own row.
        // The admin session cookie is sent automatically.
        const response = await apiFetch(`/api/admin/profile/${encodeURIComponent(lineUserId)}`)
        if (response.status === 401) {
          // Expired or revoked since the session check; asks for the key again.
          adminSessionLost()
          return
        }
        if (!response.ok) {
          setError(
            response.status === 404
              ? 'ไม่พบผู้ใช้งานนี้ในระบบ'
              : 'ไม่สามารถดึงข้อมูลโปรไฟล์ได้ โปรดลองใหม่อีกครั้ง',
          )
          return
        }
        const data = await response.json()
        setProfile(data)
      } catch {
        setError('เกิดข้อผิดพลาดในการโหลดข้อมูล')
      } finally {
        setLoading(false)
      }
    }
    if (lineUserId) fetchProfile()
  }, [lineUserId, adminSessionLost])

  if (loading) return <LoadingScreen />

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <AlertCircle className="w-16 h-16 text-[#f44336] mb-4" />
          <h1 className="text-xl font-semibold text-[#154212] mb-2">เกิดข้อผิดพลาด</h1>
          <p className="text-center text-[#666666] mb-6">{error || 'ไม่สามารถโหลดข้อมูลโปรไฟล์ได้'}</p>
          <Button onClick={() => window.history.back()} className="bg-[#154212] hover:bg-[#154212]/90 text-white">
            กลับไป
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white pb-10">
      <PageHeader />

      <main className="max-w-sm mx-auto px-4 pt-5 space-y-4">
        {/* Page Title */}
        <h1 className="text-3xl font-extrabold text-[#154212] text-balance">ข้อมูลการสแกน</h1>

        <AdminPointsCard userId={profile.lineUserId || lineUserId} refreshKey={pointsRefresh} />

        {/* Waste section banner */}
        <div className="bg-[#154212] rounded-lg px-4 py-3 flex items-center justify-between">
          <span className="text-white font-bold text-base">รายการขยะ</span>
          <span className="text-white font-semibold text-sm">
            น้ำหนักรวม : {totalWeight > 0 ? `${totalWeight.toFixed(0)} กก.` : '0 กก.'}
          </span>
        </div>

        {/* Sort buttons */}
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => setSortMode('date')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              sortMode === 'date'
                ? 'bg-[#154212] text-white border-[#154212]'
                : 'bg-white text-[#154212] border-[#154212]'
            }`}
          >
            เรียงตามวันที่ล่าสุด
          </button>
          <button
            onClick={() => setSortMode('weight')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              sortMode === 'weight'
                ? 'bg-[#154212] text-white border-[#154212]'
                : 'bg-white text-[#154212] border-[#154212]'
            }`}
          >
            เรียงตามน้ำหนักมากสุด
          </button>
        </div>

        {/* Waste Cart */}
        <WasteCart
          userId={profile.lineUserId || lineUserId}
          onTotalWeightChange={(weight) => {
            setTotalWeight(weight)
            setPointsRefresh((n) => n + 1)
          }}
          sortMode={sortMode}
          // Someone else's records, so this reads through the staff route.
          admin
        />
      </main>
    </div>
  )
}
