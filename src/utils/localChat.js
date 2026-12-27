/**
 * OpenAI 채팅 모델 접근이 없을 때 사용하는 추출형(extractive) 답변 생성기.
 * 검색된 청크를 근거로 요약형 답변을 구성합니다.
 */
export function generateExtractiveAnswer(question, contexts = []) {
  if (!contexts.length) {
    return {
      answer:
        '제공된 문서의 검색된 청크에서 해당 정보를 찾을 수 없습니다. (로컬 추출형 답변 모드)',
      model: 'local-extractive-v1',
      provider: 'local',
    };
  }

  const top = contexts.slice(0, 3);
  const bulletLines = top.map((ctx, idx) => {
    const snippet = String(ctx.text || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 220);
    const sim =
      typeof ctx.similarity === 'number'
        ? `유사도 ${(ctx.similarity * 100).toFixed(1)}%`
        : '유사도 정보 없음';
    return `- [청크 #${ctx.chunkNumber ?? idx + 1}] (${sim}) ${snippet}${
      String(ctx.text || '').length > 220 ? '…' : ''
    }`;
  });

  const answer = [
    `질문: ${question}`,
    '',
    '현재 OpenAI 채팅 모델 접근이 없어 로컬 추출형(extractive) 답변 모드로 응답합니다.',
    '검색된 상위 청크를 근거로 정리한 내용입니다.',
    '',
    ...bulletLines,
    '',
    '참고: OpenAI 프로젝트에서 gpt-4o-mini 등 채팅 모델 접근을 허용하면 GPT 생성 답변으로 자동 전환됩니다.',
  ].join('\n');

  return {
    answer,
    model: 'local-extractive-v1',
    provider: 'local',
    notice:
      'OpenAI 채팅 모델 접근이 없어 로컬 추출형 답변으로 대체했습니다. 프로젝트 Model access에서 채팅 모델을 허용해주세요.',
  };
}
