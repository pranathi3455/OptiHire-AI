import { client } from './client'

// Accepts either { jd_text } for JSON submission or a File for multipart upload
export const createJob = ({ jdText, file, salaryMin, salaryMax }) => {
  if (file) {
    const formData = new FormData()
    formData.append('file', file)
    if (salaryMin) formData.append('salary_min', salaryMin)
    if (salaryMax) formData.append('salary_max', salaryMax)
    return client
      .post('/api/jobs/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((res) => res.data)
  }
  return client
    .post('/api/jobs/', { jd_text: jdText, salary_min: salaryMin || null, salary_max: salaryMax || null })
    .then((res) => res.data)
}

export const listJobs = () => client.get('/api/jobs/').then((res) => res.data)

export const getJob = (jobId) =>
  client.get(`/api/jobs/${jobId}`).then((res) => res.data)

export const rediscoverCandidates = (jobId) =>
  client.get(`/api/jobs/${jobId}/rediscover`).then((res) => res.data)

export const inviteRediscoveredCandidate = (jobId, candidateId) =>
  client.post(`/api/jobs/${jobId}/rediscover/invite`, { candidate_id: candidateId }).then((res) => res.data)

export const shortlistTopCandidates = (jobId, count = 20) =>
  client.post(`/api/jobs/${jobId}/shortlist-top`, { count }).then((res) => res.data)

