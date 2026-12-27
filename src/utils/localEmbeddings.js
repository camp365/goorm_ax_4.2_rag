/**
 * 로컬 해시 기반 임베딩 (OpenAI 임베딩 모델 접근이 없을 때 실습용 폴백)
 * 토큰/바이그램을 고정 차원 벡터에 누적한 뒤 L2 정규화합니다.
 */
export function createLocalEmbedding(text, dimensions = 384) {
  const dims = Math.max(64, Math.floor(dimensions));
  const vector = new Float64Array(dims);
  const normalized = String(text || '')
    .toLowerCase()
    .normalize('NFKC')
    .trim();

  if (!normalized) {
    return Array.from(vector);
  }

  const tokens = normalized.match(/[\p{L}\p{N}]+/gu) || [];

  const addToken = (token, weight) => {
    let hash = 2166136261;
    for (let i = 0; i < token.length; i += 1) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const index = Math.abs(hash) % dims;
    vector[index] += weight;

    // 부호 비트를 하나 더 써서 희소 충돌을 완화
    const sign = (hash & 1) === 0 ? 1 : -1;
    const altIndex = Math.abs(Math.imul(hash, 2654435761)) % dims;
    vector[altIndex] += weight * 0.5 * sign;
  };

  tokens.forEach((token) => {
    addToken(token, 1);
    // 한글 등 짧은 토큰도 커버하기 위해 문자 바이그램 추가
    if (token.length >= 2) {
      for (let i = 0; i < token.length - 1; i += 1) {
        addToken(token.slice(i, i + 2), 0.35);
      }
    }
  });

  // 인접 토큰 바이그램
  for (let i = 0; i < tokens.length - 1; i += 1) {
    addToken(`${tokens[i]}_${tokens[i + 1]}`, 0.6);
  }

  let norm = 0;
  for (let i = 0; i < dims; i += 1) {
    norm += vector[i] * vector[i];
  }
  norm = Math.sqrt(norm) || 1;

  return Array.from(vector, (value) => value / norm);
}

export function createLocalEmbeddings(texts, dimensions = 384) {
  return texts.map((text) => createLocalEmbedding(text, dimensions));
}
