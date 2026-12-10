import { client } from './client'

export const getAnalyticsSummary = () => client.get('/api/analytics/').then((res) => res.data)