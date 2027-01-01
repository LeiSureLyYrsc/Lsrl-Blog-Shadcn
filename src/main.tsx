import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { createPage, loadFailure, titleFor } from './App'
import { resolvePage } from './lib/blog'
import './index.css'

async function start() {
  const root = document.getElementById('root')!
  const path = location.pathname
  history.scrollRestoration = 'manual'
  try {
    const app = <BrowserRouter>{await createPage(path)}</BrowserRouter>
    if (root.hasChildNodes()) hydrateRoot(root, app)
    else {
      document.title = titleFor(resolvePage(path))
      createRoot(root).render(app)
    }
  } catch (error) {
    console.error(error)
    createRoot(root).render(<BrowserRouter>{loadFailure(path)}</BrowserRouter>)
  }
}

void start()
