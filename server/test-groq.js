
require('dotenv').config();

async function testGroq() {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';

  if (!apiKey) {
    console.log('ERROR: GROQ_API_KEY not found in .env');
    return;
  }

  console.log('Testing Groq API...');
  console.log('Model:', model);

  try {
    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'user',
              content: 'Reply with only: Hello MediAssist'
            }
          ],
          max_completion_tokens: 256,
          reasoning_effort: 'low',
          stream: false
        }),
        signal: AbortSignal.timeout(60000)
      }
    );

    const data = await response.json();

    console.log('HTTP Status:', response.status);

    if (!response.ok) {
      console.log('API Error:', JSON.stringify(data, null, 2));
      return;
    }

    console.log('SUCCESS!');
    console.log('AI Response:', data.choices?.[0]?.message?.content);

  } catch (error) {
    console.log('Request failed:', error.message);
  }
}

testGroq();
