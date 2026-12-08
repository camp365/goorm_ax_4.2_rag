# 바이브코딩 RAG 웹앱 – 단계별 문서 이해 도우미

TXT, PDF 문서를 업로드하고 **4단계 진행형 UI(① 업로드 → ② Chunking → ③ Embedding → ④ Retrieval 테스트)**를 따라가며 RAG(Retrieval-Augmented Generation) 파이프라인을 직접 실습할 수 있는 React + Vite 웹 애플리케이션입니다.

> 기반 소스: [junsang-dong/vibe-1118-rag](https://github.com/junsang-dong/vibe-1118-rag)

## 주요 기능

- **4단계 진행형 UI (Next/Prev 내비게이션)**
  1. **① 문서 업로드 (`FileUploader`)**: TXT, PDF(및 MD) 파일을 드래그&드롭 또는 선택하면 백엔드 프록시(`POST /api/upload`)로 전송해 텍스트를 파싱합니다. 실습용 샘플 문서 원클릭 로드 지원.
  2. **② Chunking (`ChunkingStep`)**: 슬라이더와 입력창으로 청크 길이(Chunk Size)와 중첩값(Chunk Overlap), 문단·문장 경계 우선 분할 옵션을 실시간으로 조정하고, 중첩 구간 하이라이트와 함께 분할 결과를 즉시 확인합니다.
  3. **③ Embedding (`EmbeddingStep`)**: `POST /api/embeddings` 프록시를 통해 OpenAI `text-embedding-3-small` 벡터(1536차원)를 생성하고 **클라이언트 메모리(In-Memory)** 벡터 저장소에 보관합니다. 진행률 및 벡터 차원·분포 인스펙터를 제공합니다.
  4. **④ Retrieval 테스트 (`RetrievalStep`)**: 질의를 입력하면 질의 임베딩 → 메모리 벡터 스토어 코사인 유사도 계산(Top-K/임계값 조정) → 가장 유사한 청크와 함께 `POST /api/chat`으로 GPT(`gpt-4o-mini`) 답변을 생성합니다.
- **실시간 파이프라인 로그 (`PipelineLogger`)**: 각 단계의 API 요청/응답, 토큰 사용량, 소요 시간, 메모리 사용량 스냅샷을 실시간 출력합니다.
- **안전한 API 키 프록시 구조**: OpenAI API 키는 브라우저 번들에 포함되지 않으며, 서버 전용 `.env` (`OPENAI_API_KEY`)와 Vercel Serverless Functions(`api/*.js`)를 통해서만 안전하게 호출합니다.

## 프로젝트 구조

```text
├── api/                         # Vercel Serverless Functions (백엔드 프록시)
│   ├── health.js                # GET  /api/health (서버 상태 & 키 설정 여부)
│   ├── upload.js                # POST /api/upload (TXT/PDF multipart 파싱)
│   ├── embeddings.js            # POST /api/embeddings (OpenAI 임베딩 프록시)
│   └── chat.js                  # POST /api/chat (GPT RAG 답변 프록시)
├── server/
│   └── index.js                 # 로컬 개발용 Express 프록시 서버 (api/*.js 재사용)
├── public/
│   └── sample-document.txt      # 원클릭 실습용 샘플 문서
├── src/
│   ├── components/
│   │   ├── StepIndicator.jsx    # 4단계 진행 상태 표시 컴포넌트
│   │   ├── FileUploader.jsx     # 1단계: 파일 업로드 컴포넌트
│   │   ├── ChunkingStep.jsx     # 2단계: 청킹 실험 컴포넌트
│   │   ├── EmbeddingStep.jsx    # 3단계: 임베딩 & 메모리 저장 컴포넌트
│   │   ├── RetrievalStep.jsx    # 4단계: 유사도 검색 & GPT 답변 컴포넌트
│   │   └── PipelineLogger.jsx   # 실시간 로그/결과 출력 패널 컴포넌트
│   ├── utils/
│   │   ├── api.js               # 프록시 API 클라이언트
│   │   ├── chunker.js           # 청킹 분할 및 통계 유틸
│   │   └── vectorSearch.js      # 코사인 유사도 및 메모리 검색 유틸
│   └── App.jsx                  # 4단계 상태 관리 및 SPA 레이아웃
├── .env.example
└── vercel.json
```

## 로컬 실행 방법

```bash
# 1. 의존성 설치
npm install

# 2. 환경변수 설정
cp .env.example .env
# .env 파일을 열어 OPENAI_API_KEY=sk-... 입력

# 3. 개발 서버 실행 (Express API 프록시 + Vite 프론트엔드 동시 실행)
npm run dev
```

- 프론트엔드: `http://localhost:5173`
- 백엔드 프록시: `http://localhost:3001` (Vite가 `/api/*` 요청을 자동 프록시)

## Vercel 배포 방법

1. 본 프로젝트를 GitHub 리포지토리에 푸시합니다.
2. [Vercel](https://vercel.com) 대시보드에서 **Add New Project** → 해당 GitHub 리포지토리를 Import 합니다.
3. **Environment Variables**에 아래 변수를 등록합니다:
   - Key: `OPENAI_API_KEY`
   - Value: 본인의 OpenAI API 키 (`sk-...`)
4. **Deploy**를 클릭하면 `dist/` 정적 앱과 `api/*.js` 서버리스 함수가 함께 배포됩니다.
