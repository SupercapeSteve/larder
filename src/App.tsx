import { Route, Routes, useParams } from 'react-router-dom'
import { AuthProvider } from '@/hooks/useAuth'
import { PreferencesProvider } from '@/hooks/usePreferences'
import { OutboxProvider } from '@/hooks/useOutbox'
import { useAuthLinkLanding } from '@/hooks/useAuthLinkLanding'
import { ToastProvider } from '@/components/Toast'
import { ProtectedRoute, PublicOnlyRoute } from '@/components/ProtectedRoute'
import { InstallHint } from '@/components/InstallHint'
import { OfflineBanner } from '@/components/OfflineBanner'
import { WhatsNewModal } from '@/components/WhatsNewModal'
import SignIn from '@/routes/SignIn'
import SignUp from '@/routes/SignUp'
import ForgotPassword from '@/routes/ForgotPassword'
import UpdatePassword from '@/routes/UpdatePassword'
import Confirm from '@/routes/Confirm'
import HouseholdGate from '@/routes/HouseholdGate'
import Setup from '@/routes/Setup'
import HouseholdPicker from '@/routes/HouseholdPicker'
import HouseholdDetail from '@/routes/HouseholdDetail'
import ListScreen from '@/routes/ListScreen'
import ListsHome from '@/routes/ListsHome'
import Aisles from '@/routes/Aisles'
import SiriSettings from '@/routes/SiriSettings'
import Account from '@/routes/Account'
import PatchNotes from '@/routes/PatchNotes'
import NotFound from '@/routes/NotFound'
import { SiriGuide } from '@/routes/SiriGuide'
import { lazy, Suspense } from 'react'

const DevMotion = import.meta.env.DEV ? lazy(() => import('@/routes/DevMotion')) : null

/** A new household is a fresh screen: its own remembered list, search and filters. */
function HouseholdList() {
  const { householdId } = useParams<{ householdId: string }>()
  return <ListScreen key={householdId} />
}

function AuthLinkLanding() {
  useAuthLinkLanding()
  return null
}

export default function App() {
  return (
    // PreferencesProvider is nested inside AuthProvider on purpose: preferences
    // are stored against the account, so it has to know who is signed in.
    <AuthProvider>
      <PreferencesProvider>
        <OutboxProvider>
          <ToastProvider>
            <div className="flex h-full min-h-0 w-full flex-col overflow-x-clip">
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-larder-600 focus:px-4 focus:py-2 focus:text-white"
              >
                Skip to content
              </a>

              <AuthLinkLanding />
              <OfflineBanner />

              <div className="min-h-0 flex-1">
                <Routes>
                  {/* Reachable signed out or signed in: these links establish a
                      session themselves, so gating them either way locks someone out. */}
                  <Route path="/update-password" element={<UpdatePassword />} />
                  <Route path="/confirm" element={<Confirm />} />
                  <Route path="/siri-guide" element={<SiriGuide />} />
                  {DevMotion ? (
                    <Route path="/dev/motion" element={<Suspense fallback={null}><DevMotion /></Suspense>} />
                  ) : null}

                  <Route element={<PublicOnlyRoute />}>
                    <Route path="/signin" element={<SignIn />} />
                    <Route path="/signup" element={<SignUp />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                  </Route>

                  <Route element={<ProtectedRoute />}>
                    <Route path="/" element={<HouseholdGate />} />
                    <Route path="/setup" element={<Setup />} />
                    <Route path="/households" element={<HouseholdPicker />} />
                    <Route path="/h/:householdId" element={<HouseholdList />} />
                    <Route path="/h/:householdId/lists" element={<ListsHome />} />
                    <Route path="/h/:householdId/household" element={<HouseholdDetail />} />
                    <Route path="/h/:householdId/aisles" element={<Aisles />} />
                    <Route path="/h/:householdId/siri" element={<SiriSettings />} />
                    <Route path="/account" element={<Account />} />
                    <Route path="/patch-notes" element={<PatchNotes />} />
                  </Route>

                  <Route path="*" element={<NotFound />} />
                </Routes>
              </div>

              <WhatsNewModal />
              <InstallHint />
            </div>
          </ToastProvider>
        </OutboxProvider>
      </PreferencesProvider>
    </AuthProvider>
  )
}
