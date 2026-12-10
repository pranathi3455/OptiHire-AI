import { client } from './client'

export const listPipelineEvents = (limit = 50) =>
  client.get('/api/pipeline/', { params: { limit } }).then((res) => res.data)

export const getJobPipeline = (jobId) =>
  client.get(`/api/pipeline/job/${jobId}`).then((res) => res.data)
