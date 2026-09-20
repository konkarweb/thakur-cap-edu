import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap/dist/js/bootstrap.bundle.min.js'
import './styles/layout.css'
import './styles/tables.css'
import './styles/courseware.css'
import './styles/dashboard.css'
import './styles/interface.css'
import './styles/trackers.css'
import './styles/trading-ledger-responsive.css'
import './pages/assignmentSubmissions/review-composer.css'
import './pages/assignmentSubmissions/student-submission-composer.css'
import './pages/assignmentSubmissions/image-buttons.css'
import './pages/assignmentSubmissions/submission-replies.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch((error) => console.error('Service worker registration failed:', error)))
}
