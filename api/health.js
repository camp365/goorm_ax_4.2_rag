export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: '허용되지 않은 HTTP 메서드입니다.' });
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const isConfigured = Boolean(apiKey && apiKey !== 'your_openai_api_key_here');
  const embeddingProvider = (process.env.EMBEDDING_PROVIDER || 'auto').trim().toLowerCase();
  const chatProvider = (process.env.CHAT_PROVIDER || 'auto').trim().toLowerCase();
  const embeddingModel =
    embeddingProvider === 'local'
      ? 'local-hash-v1'
      : (process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small').trim();
  const chatModel =
    chatProvider === 'local'
      ? 'local-extractive-v1'
      : (process.env.OPENAI_CHAT_MODEL || 'gpt-6-luna').trim();

  return res.status(200).json({
    status: 'ok',
    apiKeyConfigured: isConfigured,
    embeddingProvider,
    embeddingModel,
    chatProvider,
    chatModel,
    timestamp: new Date().toISOString(),
  });
}
