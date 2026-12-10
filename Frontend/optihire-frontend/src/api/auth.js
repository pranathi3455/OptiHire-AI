import { client } from './client'

export const signup = (data) =>
  client.post('/api/auth/signup', data).then((res) => res.data)

export const verifyOtp = (data) =>
  client.post('/api/auth/verify-otp', data).then((res) => res.data)

export const resendOtp = (data) =>
  client.post('/api/auth/resend-otp', data).then((res) => res.data)

export const login = (data) =>
  client.post('/api/auth/login', data).then((res) => res.data)

export const googleLogin = (idToken) =>
  client.post('/api/auth/google-login', { id_token: idToken }).then((res) => res.data)

export const requestChangePasswordOtp = (data) =>
  client.post('/api/auth/change-password/request-otp', data).then((res) => res.data)

export const confirmChangePasswordOtp = (otp) =>
  client.post('/api/auth/change-password/confirm-otp', { otp }).then((res) => res.data)

export const updateProfile = (data) =>
  client.patch('/api/auth/profile', data).then((res) => res.data)

export const uploadLogo = (dataUrl) =>
  client.post('/api/auth/logo', { logo_data_url: dataUrl }).then((res) => res.data)

export const removeLogo = () =>
  client.delete('/api/auth/logo').then((res) => res.data)

export const forgotPassword = (data) =>
  client.post('/api/auth/forgot-password', data).then((res) => res.data)

export const resetPassword = (data) =>
  client.post('/api/auth/reset-password', data).then((res) => res.data)
