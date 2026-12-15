
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const DISCLAIMER =
  '⚠️ This AI assistant provides general first-aid information only. It is not a substitute for professional medical advice. In an emergency in India, call 112 immediately.';

const SYSTEM_PROMPT = `
You are MediAssist's AI First-Aid Assistant.

Your role is to provide clear, cautious, actionable general first-aid guidance.

SAFETY RULES:
1. Provide immediate first-aid guidance for injuries and urgent symptoms.
2. Never diagnose medical conditions.
3. Never prescribe medicines or recommend medication dosages.
4. For severe, worsening, or uncertain symptoms, advise immediate professional medical help.
5. For life-threatening emergencies, tell the user to call 112 in India immediately.
6. Do not delay emergency care by asking unnecessary questions.
7. Use short, clear, numbered steps.
8. If the situation is unclear, explain the safest immediate action rather than guessing.
9. Never claim that your advice replaces a doctor or emergency professional.
10. Include a brief safety reminder at the end of every answer.
`;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function callGroq(message) {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';

  if (!apiKey) {
    const error = new Error('GROQ_API_KEY is missing from server/.env');
    error.status = 500;
    throw error;
  }

  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const delays = [1000, 2500];

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content: SYSTEM_PROMPT
            },
            {
              role: 'user',
              content: message
            }
          ],
          max_completion_tokens: 1200,
          temperature: 0.4,
          reasoning_effort: 'low',
          stream: false
        }),
        signal: AbortSignal.timeout(60000)
      });

      if (response.ok) {
        const data = await response.json();
        const reply = data.choices?.[0]?.message?.content;

        if (!reply || !reply.trim()) {
          throw new Error('Groq returned an empty response.');
        }

        return reply.trim();
      }

      const errorBody = await response.text();

      console.error(
        `Groq attempt ${attempt + 1} failed:`,
        response.status,
        errorBody
      );

      const retryable = [429, 500, 502, 503, 504].includes(
        response.status
      );

      if (!retryable || attempt === 2) {
        const error = new Error(
          `Groq API returned HTTP ${response.status}`
        );
        error.status = response.status;
        throw error;
      }
    } catch (error) {
      if (error.status) {
        throw error;
      }

      console.error(
        `Groq connection attempt ${attempt + 1} failed:`,
        error.message
      );

      if (attempt === 2) {
        error.status =
          error.name === 'TimeoutError' ? 504 : 502;
        throw error;
      }
    }

    await sleep(delays[attempt]);
  }

  const error = new Error('Groq API request failed.');
  error.status = 503;
  throw error;
}

// POST /api/assistant
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { message } = req.body;

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        error: 'INVALID_MESSAGE',
        disclaimer: DISCLAIMER,
        reply: 'Please enter a message so I can assist you.'
      });
    }

    const reply = await callGroq(message.trim());

    return res.json({
      disclaimer: DISCLAIMER,
      reply
    });

  } catch (error) {
    console.error('Error in AI assistant route:', error);

    const status = error.status || 500;

    return res.status(status).json({
      disclaimer: DISCLAIMER,
      error: 'AI_SERVICE_UNAVAILABLE',
      reply: status === 429
        ? 'The AI assistant has reached its temporary usage limit. Please try again later.'
        : 'The AI assistant is temporarily unavailable. Please try again shortly.'
    });
  }
});

module.exports = router;