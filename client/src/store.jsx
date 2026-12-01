import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'
import { authError } from './authText'
import { emailConfirmed, requireSupabase, supabase } from './supabase'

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
    let detach = () => {}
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
        detach = () => webapp.offEvent?.('themeChanged', onTheme)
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
    })()
    return () => detach()
  }, [adopt, applyTheme])

  const loginDemo = async (role) => {
    clearPendingStorage()
    setPendingEmail('')
    setCodeSentAt(0)
    await adopt(await api('/auth/demo', { method: 'POST', body: { role } }))
  }

  const signUpEmail = async (email, password) => {
    try {
      const address = email.trim().toLowerCase()
      if (!address || !password) {
        const error = new Error('Почта ва рамзи ҳисобро нависед')
        error.tajik = true
        throw error
      }
      const client = requireSupabase()
      const { data, error } = await client.auth.signUp({ email: address, password })
      if (error) throw error
      if (!data?.session || !emailConfirmed(data.user)) {
        const sentAt = Date.now()
        rememberPending(address, sentAt)
        setPendingEmail(address)
        setCodeSentAt(sentAt)
        return
      }
      await adopt(await api('/auth/supabase', { method: 'POST', body: { accessToken: data.session.access_token } }))
      clearPendingStorage()
      setPendingEmail('')
      setCodeSentAt(0)
    } catch (error) {
      throw new Error(authError(error))
    }
  }

  const verifyEmailCode = async (token) => {
    try {
      const client = requireSupabase()
      const email = pendingEmail || sessionStorage.getItem(PENDING_KEY) || ''
      if (!email) {
        const error = new Error('Аввал почтаро нависед')
        error.tajik = true
        throw error
      }
      if (!String(token || '').trim()) {
        const error = new Error('Рамзро аз нома нависед')
        error.tajik = true
        throw error
      }
      const { data, error } = await client.auth.verifyOtp({ email, token: String(token).trim(), type: 'signup' })
      if (error) throw error
      if (!data?.session || !emailConfirmed(data.user)) {
        const error = new Error('Почта ҳанӯз тасдиқ нашуд')
        error.tajik = true
        throw error
      }
      await adopt(await api('/auth/supabase', { method: 'POST', body: { accessToken: data.session.access_token } }))
      clearPendingStorage()
      setPendingEmail('')
      setCodeSentAt(0)
    } catch (error) {
      throw new Error(authError(error))
    }
  }

  const resendEmailCode = async () => {
    try {
      const client = requireSupabase()
      const email = pendingEmail || sessionStorage.getItem(PENDING_KEY) || ''
      if (!email) {
        const error = new Error('Аввал почтаро нависед')
        error.tajik = true
        throw error
      }
      const { error } = await client.auth.resend({ type: 'signup', email })
      if (error) throw error
      const sentAt = Date.now()
      rememberPending(email, sentAt)
      setCodeSentAt(sentAt)
    } catch (error) {
      throw new Error(authError(error))
    }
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
    <Ctx.Provider value={{ user, setUser, vendor, setVendor, unread, ready, theme, setTheme, cartCount, refreshCart, refreshMe, toast, showToast, inTelegram, loginDemo, logout, pendingEmail, codeSentAt, signUpEmail, verifyEmailCode, resendEmailCode, cancelEmailSignup }}>
      {children}
      {toast && <div className="toast">{toast}</div>}
    </Ctx.Provider>
  )
}
