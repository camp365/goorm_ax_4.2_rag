import OpenAI from 'openai';

const EMBEDDING_MODEL = 'text-embedding-3-small';
const MAX_BATCH_SIZE = 50;

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_openai_api_key_here') {
    const err = new Error(
      '서버에 OPENAI_API_KEY 환경변수가 설정되지 않았습니다. .env 파일 또는 Vercel 환경변수를 확인해주세요.'
    );
    err.statusCode = 500;
    throw err;
  }
  return new OpenAI({ apiKey });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: '허용되지 않은 HTTP 메서드입니다.' });
  }

  try {
    const startTime = Date.now();
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const rawInput = body.texts ?? (body.text ? [body.text] : null);

    if (!Array.isArray(rawInput) || rawInput.length === 0) {
      return res.status(400).json({ error: '임베딩할 텍스트(texts 배열 또는 text)가 필요합니다.' });
    }

    if (rawInput.length > MAX_BATCH_SIZE) {
      return res.status(400).json({
        error: `한 번에 최대 ${MAX_BATCH_SIZE}개까지 임베딩할 수 있습니다.`,
      });
    }

    const sanitizedTexts = rawInput.map((item) => String(item ?? '').trim());
    if (sanitizedTexts.some((t) => t.length === 0)) {
      return res.status(400).json({ error: '빈 텍스트는 임베딩할 수 없습니다.' });
    }

    const openai = getOpenAIClient();
    const response = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: sanitizedTexts,
    });

    const sortedData = [...response.data].sort((a, b) => a.index - b.index);
    const embeddings = sortedData.map((item) => item.embedding);
    const dimensions = embeddings[0]?.length || 0;
    const durationMs = Date.now() - startTime;

    return res.status(200).json({
      model: response.model || EMBEDDING_MODEL,
      dimensions,
      count: embeddings.length,
      embeddings,
      usage: response.usage || null,
      durationMs,
    });
  } catch (error) {
    console.error('[api/embeddings] 임베딩 생성 오류:', error);
    const status = error?.statusCode || error?.status || 500;
    const message =
      error?.error?.message ||
      error?.message ||
      '임베딩 API 호출 중 오류가 발생했습니다.';
    return res.status(status).json({ error: message });
  }
}
