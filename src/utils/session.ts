import { readonly, ref } from 'vue'

const storedToken = () => localStorage.getItem('token') || ''
const token = ref(storedToken())
const version = ref(0)
let lifecycleInstalled = false
export const sessionToken = readonly(token)
export const sessionVersion = readonly(version)

const applyToken = (value: string) => {
  if (value === token.value) return false
  token.value = value
  version.value++
  return true
}
export const syncSessionFromStorage = () => {
  const changed = applyToken(storedToken())
  if (changed && lifecycleInstalled)
    window.location.replace(token.value ? '/admin/overview' : '/login')
  return changed
}
export const setSessionToken = (value: string) => {
  if (value) localStorage.setItem('token', value)
  else localStorage.removeItem('token')
  applyToken(value)
}
export const clearSession = () => setSessionToken('')

let redirecting = false
export const returnToLogin = () => {
  clearSession()
  if (!redirecting) {
    redirecting = true
    window.location.replace('/login')
  }
}

// Authentication changes start a new document: previous pages, forms and pending
// UI work must not survive into another account's session.
export const installSessionLifecycle = () => {
  if (lifecycleInstalled) return
  lifecycleInstalled = true
  const synchronize = () => {
    syncSessionFromStorage()
  }
  window.addEventListener('storage', (event) => {
    if (event.storageArea === localStorage && (event.key === 'token' || event.key === null))
      synchronize()
  })
  window.addEventListener('focus', synchronize)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') synchronize()
  })
  window.addEventListener('pagehide', () => {
    document.documentElement.classList.add('session-restoring')
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      const changed = syncSessionFromStorage()
      if (changed) return
      if (!sessionToken.value) window.location.replace('/login')
      else window.location.reload()
      return
    }
    document.documentElement.classList.remove('session-restoring')
    synchronize()
  })
}
