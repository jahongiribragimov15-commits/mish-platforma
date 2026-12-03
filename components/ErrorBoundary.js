'use client'
import { Component } from 'react'

// Кутилмаган хатолик сабабли оппоқ экран чиқмаслиги учун ҳимоя қатлами.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch() {}

  render() {
    if (this.state.hasError) {
      return (
        <div className="offline-wrap">
          <div className="offline-card">
            <img src="/logo.svg" alt="MIŞ" width="88" height="88" className="offline-logo" />
            <h1>MIŞ</h1>
            <p className="offline-title">Kutilmagan xatolik yuz berdi</p>
            <p className="offline-sub">Sahifani yangilab, qayta urinib ko&apos;ring.</p>
            <button
              className="btn btn-primary"
              onClick={() => { try { window.location.reload() } catch {} }}
            >
              🔄 Yangilash
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
