import { client } from './client'

export const getPublicInterview = (token) =>
  client.get(`/api/public/interview/${token}`).then((res) => res.data)

export const submitPublicInterview = (token, answers, terminatedReason) =>
  client
    .post(`/api/public/interview/${token}/submit`, { answers, terminated_reason: terminatedReason || null })
    .then((res) => res.data)
