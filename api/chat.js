import OpenAI from 'openai';
import { generateExtractiveAnswer } from '../src/utils/localChat.js';

const DEFAULT_CHAT_MODEL = 'gpt-6-luna';

function getChatModel() {
  return (process.env.OPENAI_CHAT_MODEL || DEFAULT_CHAT_MODEL).trim();
}

function getChatProvider() {
  const provider = (process.env.CHAT_PROVIDER || 'auto').trim().toLowerCase();
  if (provider === 'local' || provider === 'openai' || provider === 'auto') {
    return provider;
  }
  return 'auto';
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

function isChatModelUnavailableError(error) {
  const message = error?.error?.message || error?.message || '';
  return (
    /deprecated/i.test(message) ||
    /does not have access to model/i.test(message) ||
    /does not exist or you do not have access/i.test(message) ||
    /model_not_found/i.test(message) ||
    error?.status === 403 ||
    error?.status === 404
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function createChatCompletionWithRetry(openai, completionParams, { retries = 3 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      return await openai.chat.completions.create(completionParams);
    } catch (error) {
      lastError = error;
      const retryable = isChatModelUnavailableError(error) || error?.status === 429;
      if (!retryable || attempt === retries) {
        throw error;
      }
      const waitMs = 500 * attempt;
      console.warn(
        `[api/chat] 시도 ${attempt}/${retries} 실패 → ${waitMs}ms 후 재시도:`,
        error?.error?.message || error.message
      );
      await sleep(waitMs);
    }
  }
  throw lastError;
}

function buildLocalResponse(question, contexts, startTime, notice) {
  const local = generateExtractiveAnswer(question, contexts);
  return {
    model: local.model,
    provider: local.provider,
    answer: local.answer,
    usage: null,
    durationMs: Date.now() - startTime,
    notice: notice || local.notice,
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
    const question = String(body.question ?? '').trim();
    const contexts = Array.isArray(body.contexts) ? body.contexts : [];
    const model = getChatModel();
    const provider = getChatProvider();

    if (!question) {
      return res.status(400).json({ error: '질문(question)을 입력해주세요.' });
    }

    if (provider === 'local') {
      return res.status(200).json(buildLocalResponse(question, contexts, startTime));
    }

    const formattedContext =
      contexts.length > 0
        ? contexts
            .map(
              (ctx, idx) =>
                `[참고 청크 #${ctx.chunkNumber ?? idx + 1} | 유사도 ${((ctx.similarity ?? 0) * 100).toFixed(1)}%]\n${ctx.text}`
            )
            .join('\n\n---\n\n')
        : '(유사도 기준을 충족하는 청크가 검색되지 않았습니다.)';

    const systemPrompt = `당신은 RAG(Retrieval-Augmented Generation) 실습 도우미 AI입니다.
반드시 아래 규칙을 지켜 한국어로 답변하세요:
1. 제공된 [참고 청크] 내용만을 근거로 정확하고 이해하기 쉽게 답변하세요.
2. 답변할 때 근거가 된 청크 번호를 예: [청크 #1] 처럼 자연스럽게 인용하세요.
3. 제공된 청크에서 답을 찾을 수 없는 내용은 추측하지 말고, "제공된 문서의 검색된 청크에서 해당 정보를 찾을 수 없습니다."라고 명확히 안내하세요.`;

    const userPrompt = `다음은 사용자 질문과 유사도가 높은 문서 청크입니다.

${formattedContext}

사용자 질문: ${question}`;

    try {
      const openai = getOpenAIClient();
      // gpt-5/gpt-6/o-series: temperature 커스텀 불가, max_completion_tokens 필수
      const isModernModel = /^gpt-[56]/i.test(model) || /^o[0-9]/i.test(model) || /luna/i.test(model);
      const completionParams = {
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      };
      if (isModernModel) {
        completionParams.max_completion_tokens = 1200;
      } else {
        completionParams.temperature = 0.3;
        completionParams.max_tokens = 1200;
      }

      const response = await createChatCompletionWithRetry(openai, completionParams, {
        retries: 5,
      });
      const answer = response.choices[0]?.message?.content?.trim() || '';

      return res.status(200).json({
        model: response.model || model,
        provider: 'openai',
        answer,
        usage: response.usage || null,
        durationMs: Date.now() - startTime,
      });
    } catch (error) {
      if (provider === 'auto' && isChatModelUnavailableError(error)) {
        console.warn(
          '[api/chat] OpenAI 채팅 모델 접근 불가 → 로컬 추출형 답변으로 폴백:',
          error?.error?.message || error.message
        );
        return res.status(200).json(
          buildLocalResponse(
            question,
            contexts,
            startTime,
            `OpenAI 채팅 모델(${model}) 사용 불가: ${error?.error?.message || error.message}`
          )
        );
      }
      throw error;
    }
  } catch (error) {
    console.error('[api/chat] 답변 생성 오류:', error);
    const status = error?.statusCode || error?.status || 500;
    const message =
      error?.error?.message ||
      error?.message ||
      'GPT API 호출 중 오류가 발생했습니다.';
    return res.status(status).json({ error: message });
  }
}
