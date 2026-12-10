
import { client } from './client'

// Load the logged-in company's recruitment settings
export const getRecruitmentSettings = () =>
  client.get('/api/settings/').then((res) => res.data)

// Save the logged-in company's recruitment settings
export const updateRecruitmentSettings = (settings) =>
  client.put('/api/settings/', { settings }).then((res) => res.data)
