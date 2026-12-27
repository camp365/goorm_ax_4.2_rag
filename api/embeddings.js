import OpenAI from 'openai';
import { createLocalEmbeddings } from '../src/utils/localEmbeddings.js';

const DEFAULT_OPENAI_EMBEDDING_MODEL = 'text-embedding-3-small';
const LOCAL_EMBEDDING_MODEL = 'local-hash-v1';
const LOCAL_EMBEDDING_DIMENSIONS = 384;
const MAX_BATCH_SIZE = 50;

function getEmbeddingProvider() {
  const provider = (process.env.EMBEDDING_PROVIDER || 'auto').trim().toLowerCase();
  if (provider === 'local' || provider === 'openai' || provider === 'auto') {
    return provider;
  }
  return 'auto';
}

function getOpenAIEmbeddingModel() {
  return (process.env.OPENAI_EMBEDDING_MODEL || DEFAULT_OPENAI_EMBEDDING_MODEL).trim();
}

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

function isModelAccessError(error) {
  const message = error?.error?.message || error?.message || '';
  return (
    error?.status === 403 ||
    /does not have access to model/i.test(message) ||
    /model_not_found/i.test(message) ||
    /404/.test(String(error?.status || ''))
  );
}

function buildLocalResponse(texts, startTime) {
  const embeddings = createLocalEmbeddings(texts, LOCAL_EMBEDDING_DIMENSIONS);
  return {
    model: LOCAL_EMBEDDING_MODEL,
    provider: 'local',
    dimensions: LOCAL_EMBEDDING_DIMENSIONS,
    count: embeddings.length,
    embeddings,
    usage: {
      prompt_tokens: texts.reduce((sum, text) => sum + Math.ceil(text.length / 4), 0),
      total_tokens: texts.reduce((sum, text) => sum + Math.ceil(text.length / 4), 0),
    },
    durationMs: Date.now() - startTime,
    notice:
      'OpenAI 임베딩 모델 접근이 없어 로컬 해시 임베딩으로 대체했습니다. 프로젝트에서 text-embedding-3-small 접근을 허용하면 더 정확한 검색이 가능합니다.',
  };
}

async function createOpenAIEmbeddings(texts) {
  const model = getOpenAIEmbeddingModel();
  const openai = getOpenAIClient();
  const response = await openai.embeddings.create({
    model,
    input: texts,
  });

  const sortedData = [...response.data].sort((a, b) => a.index - b.index);
  return {
    model: response.model || model,
    provider: 'openai',
    dimensions: sortedData[0]?.embedding?.length || 0,
    embeddings: sortedData.map((item) => item.embedding),
    usage: response.usage || null,
  };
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

    const provider = getEmbeddingProvider();

    if (provider === 'local') {
      return res.status(200).json(buildLocalResponse(sanitizedTexts, startTime));
    }

    try {
      const result = await createOpenAIEmbeddings(sanitizedTexts);
      return res.status(200).json({
        ...result,
        count: result.embeddings.length,
        durationMs: Date.now() - startTime,
      });
    } catch (error) {
      if (provider === 'auto' && isModelAccessError(error)) {
        console.warn(
          '[api/embeddings] OpenAI 임베딩 접근 불가 → 로컬 임베딩으로 폴백:',
          error?.error?.message || error.message
        );
        return res.status(200).json(buildLocalResponse(sanitizedTexts, startTime));
      }
      throw error;
    }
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
