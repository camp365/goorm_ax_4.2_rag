// 메모리 기반 벡터 연산 유틸리티

export function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length || vecA.length === 0) {
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i += 1) {
    const a = vecA[i];
    const b = vecB[i];
    dotProduct += a * b;
    normA += a * a;
    normB += b * b;
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) return 0;
  return dotProduct / denominator;
}

export function vectorL2Norm(vec) {
  if (!vec || vec.length === 0) return 0;
  const sumSq = vec.reduce((sum, v) => sum + v * v, 0);
  return Math.sqrt(sumSq);
}

/**
 * 전체 메모리 벡터 스토어에 대해 코사인 유사도를 계산하고,
 * 유사도 내림차순 정렬 + Top-K 및 threshold 기준 통과 결과를 함께 반환합니다.
 */
export function searchInMemoryVectors(queryEmbedding, vectorStore, { topK = 3, threshold = 0.2 } = {}) {
  const scoredAll = vectorStore
    .map((item) => ({
      ...item,
      similarity: cosineSimilarity(queryEmbedding, item.embedding),
    }))
    .sort((a, b) => b.similarity - a.similarity);

  const topResults = scoredAll.slice(0, topK);
  const passedResults = topResults.filter((item) => item.similarity >= threshold);

  // 임계값을 넘은 결과가 하나도 없으면 참고용으로 최상위 1개는 표시하되 flag로 구분
  return {
    allRanked: scoredAll,
    topResults,
    selectedContexts: passedResults.length > 0 ? passedResults : topResults.slice(0, 1),
    thresholdFallbackUsed: passedResults.length === 0 && topResults.length > 0,
  };
}

/**
 * 메모리 벡터 저장소의 대략적인 사용량(KB)을 추정합니다. (float64 = 8 bytes)
 */
export function estimateVectorStoreMemoryKB(vectorStore) {
  if (!vectorStore || vectorStore.length === 0) return 0;
  let totalBytes = 0;
  for (const item of vectorStore) {
    totalBytes += (item.text?.length || 0) * 2;
    totalBytes += (item.embedding?.length || 0) * 8;
  }
  return Math.round((totalBytes / 1024) * 10) / 10;
}
