import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { HomePage } from './pages/HomePage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="*"
          element={
            <main>
              <h1>页面不存在</h1>
              <Link to="/">返回首页</Link>
            </main>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}
