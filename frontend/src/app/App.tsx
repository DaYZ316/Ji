import { useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { HomePage } from '@/pages/home/HomePage'
import { AuthPage } from '@/pages/account/AuthPage'
import { AccountPage } from '@/pages/account/AccountPage'
import { MembershipPage } from '@/pages/account/MembershipPage'
import { UsersPage } from '@/pages/users/UsersPage'
import { NotFoundPage } from '@/pages/not-found/NotFoundPage'
import { restoreSession } from '@/shared/api/client'
import { CurrentUserProvider } from './providers/CurrentUserProvider'
import { Protected } from './routing/Protected'

export function App() {
  useEffect(() => {
    void restoreSession()
  }, [])
  return (
    <BrowserRouter>
      <CurrentUserProvider>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route
            path="/users"
            element={
              <Protected>
                <UsersPage />
              </Protected>
            }
          />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route
            path="/account"
            element={
              <Protected>
                <AccountPage />
              </Protected>
            }
          />
          <Route
            path="/membership"
            element={
              <Protected>
                <MembershipPage />
              </Protected>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </CurrentUserProvider>
    </BrowserRouter>
  )
}
