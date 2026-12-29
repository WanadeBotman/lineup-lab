import { useEffect } from 'react'
import { SHOP } from '../shared/shop.ts'
import { Backdrop, BookButton, Footer, Header } from './components/Chrome.tsx'
import { Link, useLocation } from './lib/router.tsx'
import { Admin } from './pages/Admin.tsx'
import { Book } from './pages/Book.tsx'
import { Home } from './pages/Home.tsx'
import { Manage } from './pages/Manage.tsx'

const TITLES: Record<string, string> = { '/book': 'Book a chair', '/booking': 'My booking', '/admin': 'The book' }

export function App() {
  const { path, query } = useLocation()
  const manage = /^\/booking(?:\/([A-Za-z0-9]{0,12}))?$/.exec(path)

  useEffect(() => {
    const key = manage ? '/booking' : path
    document.title = TITLES[key] ? `${TITLES[key]} · ${SHOP.name}` : path === '/' ? `${SHOP.name} · Barbershop in Brakpan` : `Page not found · ${SHOP.name}`
  }, [path, manage])

  if (path === '/') return <Home />
  if (path === '/book') return <Book key={query.toString()} query={query} />
  if (manage) return <Manage key={manage[1] ?? ''} code={manage[1] ?? ''} />
  if (path === '/admin') return <Admin />
  return <NotFound />
}

function NotFound() {
  return (
    <>
      <Header />
      <Backdrop src="/img/g-chairs.webp" />
      <main className="wrap notfound">
        <p className="eyebrow">404</p>
        <h1>This chair's empty</h1>
        <p className="lede">The page you're after isn't here. It may have moved, or the link has a typo.</p>
        <div className="confirm-actions">
          <Link href="/" className="btn">
            Back to the shop
          </Link>
          <BookButton ghost />
        </div>
      </main>
      <Footer />
    </>
  )
}
