export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: '허용되지 않은 HTTP 메서드입니다.' });
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const isConfigured = Boolean(apiKey && apiKey !== 'your_openai_api_key_here');

  return res.status(200).json({
    status: 'ok',
    apiKeyConfigured: isConfigured,
    embeddingModel: 'text-embedding-3-small',
    chatModel: 'gpt-4o-mini',
    timestamp: new Date().toISOString(),
  });
}
