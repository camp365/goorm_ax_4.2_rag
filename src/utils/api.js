// 백엔드 프록시 API 클라이언트 (OpenAI API 키는 서버 .env에서만 사용)

async function parseJsonResponse(res) {
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || `서버 응답 파싱 실패 (HTTP ${res.status})` };
  }

  if (!res.ok) {
    throw new Error(data.error || `요청이 실패했습니다. (HTTP ${res.status})`);
  }
  return data;
}

export async function fetchServerHealth() {
  const res = await fetch('/api/health');
  return parseJsonResponse(res);
}

export async function uploadDocumentFile(file) {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });

  return parseJsonResponse(res);
}

export async function requestEmbeddings(texts) {
  const res = await fetch('/api/embeddings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts }),
  });

  return parseJsonResponse(res);
}

export async function requestRagAnswer({ question, contexts }) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, contexts }),
  });

  return parseJsonResponse(res);
}
