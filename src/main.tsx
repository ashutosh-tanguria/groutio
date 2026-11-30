import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import "@fontsource-variable/bricolage-grotesque"
import './ui/style.css'

createRoot(document.getElementById('root')!).render(<App />)
