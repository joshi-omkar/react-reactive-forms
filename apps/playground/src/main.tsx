import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'

// No StrictMode: it renders twice in development, which would double the
// numbers in the "Render counts" example.
ReactDOM.createRoot(document.getElementById('root')!).render(<App />)
