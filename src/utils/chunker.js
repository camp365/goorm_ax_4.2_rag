/**
 * 문서를 청크 길이(chunkSize)와 중첩값(chunkOverlap) 기준으로 분할합니다.
 * splitByParagraph가 true이면 문단(\n\n), 줄바꿈(\n), 문장 끝(. ! ? 등) 경계를 우선 탐색합니다.
 */
export function splitTextIntoChunks(
  rawText,
  { chunkSize = 500, chunkOverlap = 100, splitByParagraph = true } = {}
) {
  const text = (rawText || '').trim();
  if (!text) return [];

  const safeChunkSize = Math.max(50, Math.floor(Number(chunkSize) || 500));
  const safeOverlap = Math.max(
    0,
    Math.min(safeChunkSize - 20, Math.floor(Number(chunkOverlap) || 0))
  );

  const chunks = [];
  let start = 0;
  let index = 0;

  while (start < text.length) {
    let end = Math.min(start + safeChunkSize, text.length);

    // 마지막 청크가 아니고 스마트 경계 분할이 켜져 있으면 자연스러운 경계를 찾음
    if (splitByParagraph && end < text.length) {
      const minAcceptableEnd = start + Math.floor(safeChunkSize * 0.6);
      const slice = text.slice(minAcceptableEnd, end);

      const breakPatterns = ['\n\n', '\n', '. ', '! ', '? ', '다. ', '요. ', ' '];
      let bestRelativeIdx = -1;
      let delimiterLen = 0;

      for (const pattern of breakPatterns) {
        const foundIdx = slice.lastIndexOf(pattern);
        if (foundIdx !== -1) {
          bestRelativeIdx = foundIdx;
          delimiterLen = pattern.length;
          break;
        }
      }

      if (bestRelativeIdx !== -1) {
        end = minAcceptableEnd + bestRelativeIdx + delimiterLen;
      }
    }

    const rawChunk = text.slice(start, end);
    const trimmedChunk = rawChunk.trim();

    if (trimmedChunk.length > 0) {
      const prevChunk = chunks[chunks.length - 1];
      const overlapLength = prevChunk ? Math.max(0, prevChunk.end - start) : 0;

      chunks.push({
        id: `chunk-${index + 1}`,
        index,
        chunkNumber: index + 1,
        text: trimmedChunk,
        start,
        end,
        charCount: trimmedChunk.length,
        overlapLength: Math.min(overlapLength, trimmedChunk.length),
      });
      index += 1;
    }

    if (end >= text.length) {
      break;
    }

    const nextStart = end - safeOverlap;
    // 무한 루프 방지: 최소 1글자 이상 전진
    start = nextStart > start ? nextStart : end;
  }

  return chunks;
}

export function getChunkStatistics(chunks, totalCharCount) {
  if (!chunks || chunks.length === 0) {
    return {
      count: 0,
      avgLength: 0,
      minLength: 0,
      maxLength: 0,
      totalChunkChars: 0,
      overlapRatio: 0,
    };
  }

  const lengths = chunks.map((c) => c.charCount);
  const totalChunkChars = lengths.reduce((sum, len) => sum + len, 0);
  const totalOverlapChars = chunks.reduce((sum, c) => sum + (c.overlapLength || 0), 0);

  return {
    count: chunks.length,
    avgLength: Math.round(totalChunkChars / chunks.length),
    minLength: Math.min(...lengths),
    maxLength: Math.max(...lengths),
    totalChunkChars,
    overlapRatio:
      totalCharCount > 0 ? Math.round((totalOverlapChars / totalCharCount) * 100) : 0,
  };
}
