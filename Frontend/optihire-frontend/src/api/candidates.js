import { client } from './client'

// Accepts either resumeText for JSON submission or a File for multipart upload
export const createCandidate = ({ jobId, candidateName, candidateEmail, resumeText, file, source }) => {
  if (file) {
    const formData = new FormData()
    formData.append('job_id', jobId)
    formData.append('candidate_name', candidateName)
    formData.append('candidate_email', candidateEmail)
    formData.append('file', file)
    if (source) formData.append('source', source)
    return client
      .post('/api/candidates/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((res) => res.data)
  }
  return client
    .post('/api/candidates/', {
      job_id: jobId,
      candidate_name: candidateName,
      candidate_email: candidateEmail,
      resume_text: resumeText,
      source,
    })
    .then((res) => res.data)
}

export const listCandidates = (jobId) =>
  client
    .get('/api/candidates/', { params: jobId ? { job_id: jobId } : {} })
    .then((res) => res.data)

export const getCandidate = (candidateId) =>
  client.get(`/api/candidates/${candidateId}`).then((res) => res.data)

export const generateQuestions = (candidateId) =>
  client.post(`/api/candidates/${candidateId}/questions`).then((res) => res.data)

export const sendShortlistEmail = (candidateId) =>
  client.post(`/api/candidates/${candidateId}/email`).then((res) => res.data)

export const evaluateAnswers = (candidateId, answers) =>
  client.post(`/api/candidates/${candidateId}/evaluate`, { answers }).then((res) => res.data)

export const scheduleCandidate = (candidateId) =>
  client.post(`/api/candidates/${candidateId}/schedule`).then((res) => res.data)

export const generateInterviewInvite = (candidateId) =>
  client.post(`/api/candidates/${candidateId}/interview-invite`).then((res) => res.data)

export const compareCandidates = (candidateIds) =>
  client
    .get('/api/candidates/compare', { params: { ids: candidateIds.join(',') } })
    .then((res) => res.data)

export const deleteCandidate = (candidateId) =>
  client.delete(`/api/candidates/${candidateId}`).then((res) => res.data)

export const sendOffer = (candidateId) =>
  client.post(`/api/candidates/${candidateId}/offer`).then((res) => res.data)

export const respondToOffer = (candidateId, response) =>
  client.post(`/api/candidates/${candidateId}/offer/respond`, { response }).then((res) => res.data)

export const proposeInterviewSlots = (candidateId, slots) =>
  client.post(`/api/candidates/${candidateId}/interview-slots`, { slots }).then((res) => res.data)

export const confirmInterviewSlot = (candidateId, slotIndex) =>
  client.post(`/api/candidates/${candidateId}/interview-slots/confirm`, { slot_index: slotIndex }).then((res) => res.data)

export const sendInterviewReminder = (candidateId) =>
  client.post(`/api/candidates/${candidateId}/interview-slots/remind`).then((res) => res.data)

export const rescheduleInterview = (candidateId) =>
  client.post(`/api/candidates/${candidateId}/interview-slots/reschedule`).then((res) => res.data)

export const addNote = (candidateId, text, mentions) =>
  client.post(`/api/candidates/${candidateId}/notes`, { text, mentions }).then((res) => res.data)

export const deleteNote = (candidateId, noteId) =>
  client.delete(`/api/candidates/${candidateId}/notes/${noteId}`).then((res) => res.data)

export const rateCandidate = (candidateId, rating) =>
  client.post(`/api/candidates/${candidateId}/rating`, { rating }).then((res) => res.data)

export const assignInterviewer = (candidateId, interviewerName) =>
  client.post(`/api/candidates/${candidateId}/assign-interviewer`, { interviewer_name: interviewerName }).then((res) => res.data)

export const runRiskCheck = (candidateId) =>
  client.post(`/api/candidates/${candidateId}/risk-check`).then((res) => res.data)

export const getCareerFit = (candidateId) =>
  client.get(`/api/candidates/${candidateId}/career-fit`).then((res) => res.data)

export const sendInterviewInvite = (candidateId) =>
  client.post(`/api/candidates/${candidateId}/interview-invite/send`).then((res) => res.data)
