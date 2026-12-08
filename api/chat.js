import OpenAI from 'openai';

const CHAT_MODEL = 'gpt-4o-mini';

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
    const question = String(body.question ?? '').trim();
    const contexts = Array.isArray(body.contexts) ? body.contexts : [];

    if (!question) {
      return res.status(400).json({ error: '질문(question)을 입력해주세요.' });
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

    const openai = getOpenAIClient();
    const response = await openai.chat.completions.create({
      model: CHAT_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
    });

    const answer = response.choices[0]?.message?.content?.trim() || '';
    const durationMs = Date.now() - startTime;

    return res.status(200).json({
      model: response.model || CHAT_MODEL,
      answer,
      usage: response.usage || null,
      durationMs,
    });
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
