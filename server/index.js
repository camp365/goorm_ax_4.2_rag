import 'dotenv/config';
import express from 'express';
import healthHandler from '../api/health.js';
import uploadHandler from '../api/upload.js';
import embeddingsHandler from '../api/embeddings.js';
import chatHandler from '../api/chat.js';

const app = express();
const PORT = process.env.API_PORT || 3001;

// JSON 바디 파서 (/api/upload는 multipart 스트림이므로 json 파서가 자동으로 건너뜀)
app.use(express.json({ limit: '10mb' }));

app.all('/api/health', (req, res) => healthHandler(req, res));
app.all('/api/upload', (req, res) => uploadHandler(req, res));
app.all('/api/embeddings', (req, res) => embeddingsHandler(req, res));
app.all('/api/chat', (req, res) => chatHandler(req, res));

app.listen(PORT, () => {
  const hasKey = Boolean(
    process.env.OPENAI_API_KEY &&
      process.env.OPENAI_API_KEY.trim() !== 'your_openai_api_key_here'
  );
  console.log(`[API Proxy] http://localhost:${PORT} 실행 중`);
  console.log(`[API Proxy] OPENAI_API_KEY 설정 상태: ${hasKey ? '완료' : '미설정 (.env 확인 필요)'}`);
});
