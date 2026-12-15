
require('dotenv').config();

async function testNvidia() {
  const apiKey = process.env.NVIDIA_API_KEY;

  if (!apiKey) {
    console.log('ERROR: NVIDIA_API_KEY not found in .env');
    return;
  }

  console.log('Testing NVIDIA API...');
  console.log('Model:', process.env.NVIDIA_MODEL || 'openai/gpt-oss-20b');
  console.log('Sending a short test request...');

  const start = Date.now();

  try {
    const response = await fetch(
      'https://integrate.api.nvidia.com/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: process.env.NVIDIA_MODEL || 'openai/gpt-oss-20b',
          messages: [
            { role: 'user', content: 'Reply with only: Hello MediAssist' }
          ],
          max_tokens: 256,
          temperature: 0.2,
          reasoning_effort: 'low',
          stream: false
        }),
        signal: AbortSignal.timeout(180000)
      }
    );

    console.log('HTTP Status:', response.status);
    console.log('Time taken:', ((Date.now() - start) / 1000).toFixed(1), 'seconds');

    const data = await response.json();

    if (!response.ok) {
      console.log('NVIDIA API Error:', JSON.stringify(data, null, 2));
      return;
    }

    console.log('SUCCESS!');
    console.log('AI Response:', data.choices?.[0]?.message?.content);
  } catch (error) {
    console.log('Request failed:', error.message);
    console.log('Time taken:', ((Date.now() - start) / 1000).toFixed(1), 'seconds');
  }
}

testNvidia();
