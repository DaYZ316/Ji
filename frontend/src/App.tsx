import { UsersPage } from "./pages/UsersPage"
import { Brand } from "./shared/Brand"
import { useEffect } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { HomePage } from './pages/HomePage'
import { AccountPage, AuthPage, MembershipPage, Protected } from './pages/AccountPages'
import { restoreSession } from './shared/api/client'

export default function App() {
  useEffect(() => { void restoreSession() }, [])
  return <BrowserRouter><Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/users" element={<Protected><UsersPage /></Protected>} />
    <Route path="/login" element={<AuthPage key="login" mode="login" />} />
    <Route path="/register" element={<AuthPage key="register" mode="register" />} />
    <Route path="/account" element={<Protected><AccountPage /></Protected>} />
    <Route path="/membership" element={<Protected><MembershipPage /></Protected>} />
    <Route path="*" element={<main><Brand /><h1>页面不存在</h1><Link to="/">返回首页</Link></main>} />
  </Routes></BrowserRouter>
}
