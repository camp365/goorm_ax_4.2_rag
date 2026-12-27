# 바이브코딩 RAG 웹앱 – 단계별 문서 이해 도우미

TXT, PDF 문서를 업로드하고 **4단계 진행형 UI(① 업로드 → ② Chunking → ③ Embedding → ④ Retrieval 테스트)**를 따라가며 RAG(Retrieval-Augmented Generation) 파이프라인을 직접 실습할 수 있는 React + Vite 웹 애플리케이션입니다.

> 기반 소스: [junsang-dong/vibe-1118-rag](https://github.com/junsang-dong/vibe-1118-rag)

## 기술 스택

- 프론트엔드: React 19, Vite, Tailwind CSS, lucide-react
- 백엔드: Vercel Serverless Functions (`api/*.js`), 로컬 개발용 Express
- 문서 파싱: busboy(multipart 업로드), unpdf(PDF 텍스트 추출)
- AI: OpenAI SDK (`text-embedding-3-small`, `gpt-6-luna`)

## 주요 기능

- **4단계 진행형 UI (Next/Prev 내비게이션)**
  1. **① 문서 업로드 (`FileUploader`)**: TXT, PDF(및 MD) 파일을 드래그&드롭 또는 선택하면 백엔드 프록시(`POST /api/upload`)로 전송해 텍스트를 파싱합니다. 최대 4MB까지 업로드할 수 있으며, 실습용 샘플 문서를 원클릭으로 불러올 수 있습니다.
  2. **② Chunking (`ChunkingStep`)**: 슬라이더와 입력창으로 청크 길이(Chunk Size)와 중첩값(Chunk Overlap), 문단·문장 경계 우선 분할 옵션을 실시간으로 조정하고, 중첩 구간 하이라이트와 함께 분할 결과를 즉시 확인합니다.
  3. **③ Embedding (`EmbeddingStep`)**: `POST /api/embeddings` 프록시를 통해 OpenAI `text-embedding-3-small` 벡터(1536차원)를 생성하고 **클라이언트 메모리(In-Memory)** 벡터 저장소에 보관합니다. 진행률 및 벡터 차원·분포 인스펙터를 제공합니다.
  4. **④ Retrieval 테스트 (`RetrievalStep`)**: 질의를 입력하면 질의 임베딩 → 메모리 벡터 스토어 코사인 유사도 계산(Top-K/임계값 조정) → 가장 유사한 청크와 함께 `POST /api/chat`으로 GPT(`gpt-6-luna`) 답변을 생성합니다.
- **실시간 파이프라인 로그 (`PipelineLogger`)**: 각 단계의 API 요청/응답, 토큰 사용량, 소요 시간, 메모리 사용량 스냅샷을 실시간 출력합니다.
- **안전한 API 키 프록시 구조**: OpenAI API 키는 브라우저 번들에 포함되지 않으며, 서버 전용 `.env` (`OPENAI_API_KEY`)와 Vercel Serverless Functions(`api/*.js`)를 통해서만 안전하게 호출합니다.
- **모델 장애 대비 폴백**: OpenAI 모델에 접근할 수 없으면 로컬 대체 방식으로 실습을 이어가고, 대체 사유를 화면과 로그에 안내합니다.

## 작업 내역

1. **기반 프로젝트 재구성**: 원본 SmartRAG 소스를 가져와 4단계 실습형 SPA로 다시 구성했습니다.
2. **API 키 보호**: 브라우저에서 직접 OpenAI를 호출하던 구조를 서버 프록시 방식으로 변경했습니다.
3. **PDF 업로드 지원**: 서버에서 TXT와 PDF 파일의 텍스트를 추출하도록 구현했습니다.
4. **청킹 실험 기능**: 청크 길이와 중첩값을 바꾸면 분할 결과가 바로 갱신됩니다.
5. **인메모리 벡터 저장소**: 생성된 벡터를 클라이언트 메모리에 저장하고 코사인 유사도로 검색합니다.
6. **모델 설정 분리**: 임베딩·채팅 모델과 공급자를 환경변수로 바꿀 수 있게 했습니다.
7. **임베딩 폴백 추가**: 임베딩 모델 접근 권한이 없을 때 로컬 해시 임베딩(384차원)으로 대체합니다.
8. **채팅 폴백 추가**: 채팅 모델이 지원 종료되었거나 접근 권한이 없을 때 검색된 청크를 정리한 로컬 추출형 답변으로 대체합니다.
9. **`gpt-6-luna` 전환**: 기본 채팅 모델을 `gpt-6-luna`로 바꾸고, 최신 모델 호출 방식과 재시도 로직을 적용했습니다.

## 모델 및 폴백 동작

### 임베딩 (`api/embeddings.js`)

- 기본 모델: `text-embedding-3-small`
- 한 번의 요청에 최대 50개 텍스트를 처리하며, 프론트엔드는 10개씩 나누어 요청합니다.
- `EMBEDDING_PROVIDER=auto`이면 OpenAI를 먼저 사용하고, 모델 접근 오류가 나면 `local-hash-v1`로 전환합니다.
- 로컬 해시 임베딩은 단어와 문자 바이그램을 해시해 벡터를 만드는 실습용 대체 방식입니다.

### 채팅 (`api/chat.js`)

- 기본 모델: `gpt-6-luna`
- `gpt-5`, `gpt-6`, o 시리즈 모델은 `max_completion_tokens`(1200)를 지정하고 `temperature`는 생략합니다.
- 그 외 모델은 `temperature: 0.3`, `max_tokens: 1200`으로 호출합니다.
- 모델 접근 오류나 요청 한도 초과(429)가 발생하면 최대 5회까지 시도합니다.
- `CHAT_PROVIDER=auto`이면 재시도 후에도 모델을 사용할 수 없을 때 `local-extractive-v1`로 전환합니다.
- 로컬 추출형 답변은 상위 청크 최대 3개의 내용을 발췌해 보여줍니다.

## 프로젝트 구조

```text
├── api/                         # Vercel Serverless Functions (백엔드 프록시)
│   ├── health.js                # GET  /api/health (서버 상태, 키 설정 여부, 모델 정보)
│   ├── upload.js                # POST /api/upload (TXT/PDF multipart 파싱)
│   ├── embeddings.js            # POST /api/embeddings (임베딩 프록시 및 폴백)
│   └── chat.js                  # POST /api/chat (GPT RAG 답변 프록시 및 폴백)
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
│   │   ├── vectorSearch.js      # 코사인 유사도 및 메모리 검색 유틸
│   │   ├── localEmbeddings.js   # 로컬 해시 임베딩 폴백
│   │   └── localChat.js         # 로컬 추출형 답변 폴백
│   └── App.jsx                  # 4단계 상태 관리 및 SPA 레이아웃
├── .env.example
└── vercel.json
```

## 환경변수

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `OPENAI_API_KEY` | 없음 | 서버 전용 OpenAI API 키 |
| `CHAT_PROVIDER` | `auto` | `auto`, `openai`, `local` 중 선택 |
| `OPENAI_CHAT_MODEL` | `gpt-6-luna` | 답변 생성에 사용할 모델 |
| `EMBEDDING_PROVIDER` | `auto` | `auto`, `openai`, `local` 중 선택 |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | 임베딩에 사용할 모델 |
| `API_PORT` | `3001` | 로컬 API 프록시 포트 |

실제 API 키는 `.env` 파일에만 입력하세요. `.env`는 Git 추적에서 제외되어 있으며, `.env.example`에는 예시 값만 둡니다.

## 로컬 실행 방법

```bash
# 1. 의존성 설치
npm install

# 2. 환경변수 설정 (Windows PowerShell: Copy-Item .env.example .env)
cp .env.example .env
# .env 파일을 열어 OPENAI_API_KEY=sk-... 입력

# 3. 개발 서버 실행 (Express API 프록시 + Vite 프론트엔드 동시 실행)
npm run dev
```

- 프론트엔드: `http://localhost:5173` (포트가 사용 중이면 다음 빈 포트에서 실행)
- 백엔드 프록시: `http://localhost:3001` (Vite가 `/api/*` 요청을 자동 프록시)
- `.env`나 `api/*.js`를 수정한 뒤에는 개발 서버를 다시 시작해야 반영됩니다.

### 기타 명령어

```bash
npm run lint       # 코드 검사
npm run build      # 프로덕션 빌드
npm run dev:api    # API 프록시만 실행
npm run dev:client # 프론트엔드만 실행
```

## 문제 해결

- **`does not have access to model`**: OpenAI 프로젝트의 모델 접근 권한을 확인하고, 허용된 모델명을 `OPENAI_CHAT_MODEL` 또는 `OPENAI_EMBEDDING_MODEL`에 지정하세요.
- **`has been deprecated`**: 지원이 종료된 모델입니다. 현재 지원되는 모델로 환경변수를 변경하세요.
- **`API 키 미설정` 표시**: `.env`에 `OPENAI_API_KEY`를 입력한 뒤 개발 서버를 재시작하세요.
- **GitHub Push Protection으로 푸시 차단**: 커밋에 실제 API 키가 포함되지 않았는지 확인하세요.

## Vercel 배포 방법

1. 본 프로젝트를 GitHub 리포지토리에 푸시합니다.
2. [Vercel](https://vercel.com) 대시보드에서 **Add New Project** → 해당 GitHub 리포지토리를 Import 합니다.
3. **Environment Variables**에 `OPENAI_API_KEY`를 등록합니다. 모델을 바꾸려면 `OPENAI_CHAT_MODEL`, `OPENAI_EMBEDDING_MODEL`도 함께 등록합니다.
4. **Deploy**를 클릭하면 `dist/` 정적 앱과 `api/*.js` 서버리스 함수가 함께 배포됩니다.
