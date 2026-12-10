import { client, extractErrorMessage } from './client'

/**
 * Ask the AI Hiring Copilot a question, grounded in this company's own
 * jobs + candidates data.
 *
 * @param {string} message - the recruiter's natural-language question
 * @param {object} [options]
 * @param {string} [options.jobId] - optional, scope the question to one job
 * @param {Array}  [options.conversationHistory] - optional, prior turns for multi-turn chat
 *        shape: [{ role: 'user' | 'model', parts: [text] }, ...]
 *
 * @returns {Promise<{answer: string|null, error: string|null}>}
 */
export async function askCopilot(message, { jobId, conversationHistory } = {}) {
  try {
    const response = await client.post('/api/copilot/ask', {
      message,
      job_id: jobId,
      conversation_history: conversationHistory,
    })
    return { answer: response.data.answer, error: null }
  } catch (error) {
    return {
      answer: null,
      error: extractErrorMessage(error, 'The copilot could not respond right now.'),
    }
  }
}
