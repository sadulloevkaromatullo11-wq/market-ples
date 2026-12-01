import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'
import { emailConfirmed, supabase } from './supabase'

const PENDING_KEY = 'pendingEmail'
const SENT_KEY = 'codeSentAt'

function rememberPending(email, sentAt) {
  sessionStorage.setItem(PENDING_KEY, email)
  sessionStorage.setItem(SENT_KEY, String(sentAt))
}

function clearPendingStorage() {
  sessionStorage.removeItem(PENDING_KEY)
  sessionStorage.removeItem(SENT_KEY)
}

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

function waitTelegram() {
  return new Promise((resolve) => {
    const started = Date.now()
    const tick = () => {
      const webapp = window.Telegram?.WebApp
      if ((webapp && webapp.initData) || Date.now() - started > 700) resolve(webapp)
      else setTimeout(tick, 40)
    }
    tick()
  })
}

export function Provider({ children }) {
  const [user, setUser] = useState(null)
  const [vendor, setVendor] = useState(null)
  const [unread, setUnread] = useState(0)
  const [ready, setReady] = useState(false)
  const [theme, setThemeState] = useState('light')
  const [cartCount, setCartCount] = useState(0)
  const [toast, setToast] = useState(null)
  const [inTelegram, setInTelegram] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [codeSentAt, setCodeSentAt] = useState(0)

  const showToast = useCallback((text) => {
    setToast(text)
    clearTimeout(showToast._t)
    showToast._t = setTimeout(() => setToast(null), 2200)
  }, [])

  const applyTheme = useCallback((mode) => {
    setThemeState(mode)
    document.documentElement.classList.toggle('dark', mode === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#101311' : '#2f86ff')
    const webapp = window.Telegram?.WebApp
    try {
      webapp?.setHeaderColor(mode === 'dark' ? '#101311' : '#2f86ff')
      webapp?.setBackgroundColor(mode === 'dark' ? '#101311' : '#f3f6fb')
    } catch {
      /* older Telegram clients */
    }
  }, [])

  const refreshCart = useCallback(async () => {
    try {
      const data = await api('/cart')
      setCartCount(data.items.reduce((sum, item) => sum + item.qty, 0))
      return data
    } catch {
      setCartCount(0)
      return { items: [], subtotal: 0, delivery: 0, total: 0 }
    }
  }, [])

  const adopt = useCallback(async (data, keepToken = false) => {
    if (!keepToken && data.token) localStorage.setItem('token', data.token)
    setUser(data.user)
    setVendor(data.vendor || null)
    setUnread(data.unread || 0)
    await refreshCart()
  }, [refreshCart])

  useEffect(() => {
    const bag = { detach: () => {}, sub: null, dead: false }
    ;(async () => {
      const webapp = await waitTelegram()
      const inside = !!(webapp && webapp.initData)
      setInTelegram(inside)
      webapp?.ready?.()
      webapp?.expand?.()
      const preferred = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
      const scheme = inside ? (webapp.colorScheme || 'light') : (localStorage.getItem('theme') || preferred)
      applyTheme(scheme)
      if (inside && webapp.onEvent) {
        const onTheme = () => applyTheme(webapp.colorScheme || 'light')
        webapp.onEvent('themeChanged', onTheme)
        bag.detach = () => webapp.offEvent?.('themeChanged', onTheme)
      }
      try {
        if (inside) {
          await adopt(await api('/auth/telegram', { method: 'POST', body: { initData: webapp.initData } }))
          clearPendingStorage()
          setPendingEmail('')
          setCodeSentAt(0)
        } else {
          let confirmedSession = null
          if (supabase) {
            const { data } = await supabase.auth.getSession()
            if (data.session?.user && emailConfirmed(data.session.user)) confirmedSession = data.session
          }
          if (confirmedSession) {
            await adopt(await api('/auth/supabase', { method: 'POST', body: { accessToken: confirmedSession.access_token } }))
            clearPendingStorage()
            setPendingEmail('')
            setCodeSentAt(0)
          } else {
            const pending = sessionStorage.getItem(PENDING_KEY) || ''
            if (pending) {
              setPendingEmail(pending)
              setCodeSentAt(Number(sessionStorage.getItem(SENT_KEY) || 0))
            } else if (localStorage.getItem('token')) {
              await adopt(await api('/me'), true)
            }
          }
        }
      } catch {
        localStorage.removeItem('token')
      } finally {
        setReady(true)
      }
      if (!inside && supabase && !bag.dead) {
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
          if (event !== 'SIGNED_IN' && event !== 'INITIAL_SESSION') return
          if (!session?.access_token || !emailConfirmed(session.user)) return
          adopt(api('/auth/supabase', { method: 'POST', body: { accessToken: session.access_token } }))
            .then(() => {
              clearPendingStorage()
              setPendingEmail('')
              setCodeSentAt(0)
            })
            .catch(() => {})
        })
        bag.sub = data.subscription
        if (bag.dead) bag.sub.unsubscribe()
      }
    })()
    return () => {
      bag.dead = true
      bag.detach()
      bag.sub?.unsubscribe()
    }
  }, [adopt, applyTheme])

  const loginDemo = async (role) => {
    clearPendingStorage()
    setPendingEmail('')
    setCodeSentAt(0)
    await adopt(await api('/auth/demo', { method: 'POST', body: { role } }))
  }

  const sendEmailCode = async (email) => {
    const address = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      const error = new Error('Почта нодуруст аст')
      error.tajik = true
      throw error
    }
    let data
    try {
      data = await api('/auth/email/send', { method: 'POST', body: { email: address } })
    } catch (error) {
      if (!/нома фиристода|аллакай дар қуттӣ|интизор шавед/i.test(error.message)) throw error
      data = { alreadySent: true }
    }
    const sentAt = Date.now()
    rememberPending(address, sentAt)
    setPendingEmail(address)
    setCodeSentAt(sentAt)
    return data
  }

  const verifyEmailCode = async (token) => {
    const email = pendingEmail || sessionStorage.getItem(PENDING_KEY) || ''
    const code = String(token || '').trim()
    if (!email) {
      const error = new Error('Аввал почтаро нависед')
      error.tajik = true
      throw error
    }
    if (!code) {
      const error = new Error('Рамзро аз нома нависед')
      error.tajik = true
      throw error
    }
    await adopt(await api('/auth/email/verify', { method: 'POST', body: { email, token: code } }))
    clearPendingStorage()
    setPendingEmail('')
    setCodeSentAt(0)
  }

  const resendEmailCode = async () => {
    const email = pendingEmail || sessionStorage.getItem(PENDING_KEY) || ''
    if (!email) {
      const error = new Error('Аввал почтаро нависед')
      error.tajik = true
      throw error
    }
    let data
    try {
      data = await api('/auth/email/send', { method: 'POST', body: { email } })
    } catch (error) {
      if (!/нома фиристода|аллакай дар қуттӣ|интизор шавед/i.test(error.message)) throw error
      data = { alreadySent: true }
    }
    if (data?.alreadySent) return data
    const sentAt = Date.now()
    rememberPending(email, sentAt)
    setCodeSentAt(sentAt)
    return data
  }

  const cancelEmailSignup = async () => {
    clearPendingStorage()
    setPendingEmail('')
    setCodeSentAt(0)
    await supabase?.auth.signOut().catch(() => {})
    if (localStorage.getItem('token')) {
      try { await adopt(await api('/me'), true) } catch { localStorage.removeItem('token') }
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    clearPendingStorage()
    setPendingEmail('')
    setCodeSentAt(0)
    supabase?.auth.signOut().catch(() => {})
    setUser(null)
    setVendor(null)
    setUnread(0)
    setCartCount(0)
  }

  const setTheme = (mode) => {
    localStorage.setItem('theme', mode)
    applyTheme(mode)
  }

  const refreshMe = async () => {
    const data = await api('/me')
    setUser(data.user)
    setVendor(data.vendor || null)
    setUnread(data.unread || 0)
    return data
  }

  return (
    <Ctx.Provider value={{ user, setUser, vendor, setVendor, unread, ready, theme, setTheme, cartCount, refreshCart, refreshMe, toast, showToast, inTelegram, loginDemo, logout, pendingEmail, codeSentAt, sendEmailCode, verifyEmailCode, resendEmailCode, cancelEmailSignup }}>
      {children}
      {toast && <div className="toast">{toast}</div>}
    </Ctx.Provider>
  )
}
