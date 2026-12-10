import { createContext, useContext, useState, useCallback } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('optihire_token'))
  const [company, setCompany] = useState(() => {
    const raw = localStorage.getItem('optihire_company')
    return raw ? JSON.parse(raw) : null
  })

  const loginSession = useCallback((accessToken, companyData) => {
    localStorage.setItem('optihire_token', accessToken)
    localStorage.setItem('optihire_company', JSON.stringify(companyData))
    setToken(accessToken)
    setCompany(companyData)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('optihire_token')
    localStorage.removeItem('optihire_company')
    setToken(null)
    setCompany(null)
  }, [])

  const updateCompany = useCallback((patch) => {
    setCompany((prev) => {
      const next = { ...prev, ...patch }
      localStorage.setItem('optihire_company', JSON.stringify(next))
      return next
    })
  }, [])

  const isAuthenticated = Boolean(token)

  return (
    <AuthContext.Provider value={{ token, company, isAuthenticated, loginSession, logout, updateCompany }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
