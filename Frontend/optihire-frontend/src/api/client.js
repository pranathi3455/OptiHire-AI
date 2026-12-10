import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000'

export const client = axios.create({
  baseURL: BASE_URL,
  timeout: 90000, // 90s — evaluating 8 answers or parsing a big JD is a real Gemini round-trip
})

// Attach JWT to every outgoing request
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('optihire_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Global 401 handling: clear session and bounce to /login
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('optihire_token')
      localStorage.removeItem('optihire_company')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

// Normalizes error responses from Flask into a plain message string
export function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.msg) return error.response.data.msg
  if (error?.response?.data?.message) return error.response.data.message
  if (error?.response?.data?.error) return error.response.data.error
  if (error?.code === 'ECONNABORTED') {
    return "This is taking longer than expected — the AI call may still be running. Please check back or try again."
  }
  if (error?.message === 'Network Error') {
    return "Couldn't reach the backend. Confirm your Flask server is still running at 127.0.0.1:5000 and check its terminal for errors."
  }
  if (error?.message) return error.message
  return fallback
}
