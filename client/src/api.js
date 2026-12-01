export function apiRoot() {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname
    if (host === 'marketplec.pp.ua' || host === 'www.marketplec.pp.ua' || host.endsWith('.vercel.app')) return ''
  }
  return (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
}

export async function api(path, { method = 'GET', body, form = false } = {}) {
  const headers = {}
  const token = localStorage.getItem('token')
  if (token) headers.Authorization = `Bearer ${token}`
  let payload
  if (form) payload = body
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let response
  try {
    response = await fetch(`${apiRoot()}/api${path}`, { method, headers, body: payload })
  } catch {
    throw new Error('Пайванд нашуд. Интернет ро санҷед')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Хатогӣ рӯй дод')
  return data
}
