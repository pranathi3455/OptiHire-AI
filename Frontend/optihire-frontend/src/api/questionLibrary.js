import { client } from './client'

export const listQuestions = (filters = {}) =>
  client.get('/api/question-library/', { params: filters }).then((res) => res.data)

export const createQuestion = (question) =>
  client.post('/api/question-library/', question).then((res) => res.data)

export const updateQuestion = (questionId, updates) =>
  client.put(`/api/question-library/${questionId}`, updates).then((res) => res.data)

export const deleteQuestion = (questionId) =>
  client.delete(`/api/question-library/${questionId}`).then((res) => res.data)

export const toggleFavoriteQuestion = (questionId, favorite) =>
  client.post(`/api/question-library/${questionId}/favorite`, { favorite }).then((res) => res.data)

export const listQuestionSets = () => client.get('/api/question-library/sets').then((res) => res.data)

export const createQuestionSet = (name, questionIds) =>
  client.post('/api/question-library/sets', { name, question_ids: questionIds }).then((res) => res.data)

export const deleteQuestionSet = (setId) =>
  client.delete(`/api/question-library/sets/${setId}`).then((res) => res.data)