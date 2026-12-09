import axios from 'axios'

export const TOKEN_KEY = 'staffsync.token'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Only treat a 401 as an expired session when the user was signed in;
    // a failed sign-in attempt must not fire a global sign-out.
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      window.dispatchEvent(new Event('staffsync:unauthorized'))
    }
    return Promise.reject(error)
  },
)

/** Pull the API's message out of an axios error. */
export function apiMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error?.response?.data?.message || error?.message || fallback
}

export function fieldErrors(error) {
  const errors = error?.response?.data?.errors
  if (!Array.isArray(errors)) return {}
  return errors.reduce((acc, item) => ({ ...acc, [item.field]: item.message }), {})
}
