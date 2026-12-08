import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  BookOpenCheck,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import StepIndicator from './components/StepIndicator';
import FileUploader from './components/FileUploader';
import ChunkingStep from './components/ChunkingStep';
import EmbeddingStep from './components/EmbeddingStep';
import RetrievalStep from './components/RetrievalStep';
import PipelineLogger from './components/PipelineLogger';
import { splitTextIntoChunks } from './utils/chunker';
import { fetchServerHealth } from './utils/api';

function formatNowTime() {
  return new Date().toLocaleTimeString('ko-KR', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const DEFAULT_CHUNK_CONFIG = {
  chunkSize: 500,
  chunkOverlap: 100,
  splitByParagraph: true,
};

export default function App() {
  const [currentStep, setCurrentStep] = useState(1);
  const [documentData, setDocumentData] = useState(null);
  const [chunkConfig, setChunkConfig] = useState(DEFAULT_CHUNK_CONFIG);
  const [vectorStore, setVectorStore] = useState([]);
  const [embeddingMeta, setEmbeddingMeta] = useState(null);
  const [retrievalResult, setRetrievalResult] = useState(null);
  const [serverStatus, setServerStatus] = useState({
    checked: false,
    online: false,
    apiKeyConfigured: null,
  });
  const [logs, setLogs] = useState(() => [
    {
      id: 'init-1',
      step: 0,
      level: 'info',
      title: 'RAG 실습 워크벤치 준비 완료',
      detail: '1단계에서 TXT 또는 PDF 문서를 업로드하고 다음(Next) 버튼으로 진행하세요.',
      time: formatNowTime(),
    },
  ]);

  const addLog = useCallback(({ step = 0, level = 'info', title, detail = '' }) => {
    setLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        step,
        level,
        title,
        detail,
        time: formatNowTime(),
      },
      ...prev,
    ]);
  }, []);

  // 서버 프록시 상태 및 API 키 설정 여부 조회 (키 원문은 절대 노출되지 않음)
  useEffect(() => {
    let active = true;
    fetchServerHealth()
      .then((data) => {
        if (!active) return;
        setServerStatus({
          checked: true,
          online: true,
          apiKeyConfigured: Boolean(data.apiKeyConfigured),
        });
        addLog({
          step: 0,
          level: data.apiKeyConfigured ? 'success' : 'warn',
          title: '백엔드 프록시 연결됨',
          detail: data.apiKeyConfigured
            ? `OPENAI_API_KEY 서버 설정 확인 완료 (${data.embeddingModel}, ${data.chatModel})`
            : '서버는 실행 중이나 OPENAI_API_KEY가 미설정 상태입니다 (.env 확인 필요)',
        });
      })
      .catch((err) => {
        if (!active) return;
        setServerStatus({
          checked: true,
          online: false,
          apiKeyConfigured: false,
        });
        addLog({
          step: 0,
          level: 'error',
          title: '백엔드 프록시 연결 실패',
          detail: err.message || '/api/health 응답을 받을 수 없습니다.',
        });
      });

    return () => {
      active = false;
    };
  }, [addLog]);

  // 2단계 실시간 청킹 계산
  const chunks = useMemo(() => {
    if (!documentData?.text) return [];
    return splitTextIntoChunks(documentData.text, chunkConfig);
  }, [documentData, chunkConfig]);

  const chunkSignature = useMemo(() => {
    if (!documentData) return '';
    return `${documentData.fileName}:${documentData.charCount}:${chunkConfig.chunkSize}:${chunkConfig.chunkOverlap}:${chunkConfig.splitByParagraph}`;
  }, [documentData, chunkConfig]);

  const isEmbeddingSynced =
    vectorStore.length > 0 && embeddingMeta?.configSignature === chunkSignature;

  // 단계별 완료 여부 및 도달 가능한 최대 단계 계산
  const completedSteps = {
    1: Boolean(documentData),
    2: Boolean(documentData) && chunks.length > 0 && currentStep > 2,
    3: isEmbeddingSynced,
    4: Boolean(retrievalResult),
  };

  let maxReachableStep = 1;
  if (documentData) maxReachableStep = 2;
  if (documentData && chunks.length > 0) maxReachableStep = 3;
  if (isEmbeddingSynced) maxReachableStep = 4;

  const stepSummaries = {
    1: documentData ? `${documentData.fileName} (${documentData.charCount.toLocaleString()}자)` : null,
    2: chunks.length > 0 ? `${chunks.length}개 청크 (${chunkConfig.chunkSize}자 / 중첩 ${chunkConfig.chunkOverlap})` : null,
    3: isEmbeddingSynced ? `${vectorStore.length}개 벡터 메모리 저장됨` : vectorStore.length > 0 ? '재임베딩 필요' : null,
    4: retrievalResult ? `최근 유사도 ${((retrievalResult.selectedContexts[0]?.similarity || 0) * 100).toFixed(1)}%` : null,
  };

  const handleUploadSuccess = (doc) => {
    setDocumentData(doc);
    setVectorStore([]);
    setEmbeddingMeta(null);
    setRetrievalResult(null);
  };

  const handleChunkConfigChange = (nextConfig) => {
    setChunkConfig(nextConfig);
  };

  const handleEmbeddingComplete = (newStore, meta) => {
    setVectorStore(newStore);
    setEmbeddingMeta(meta);
    setRetrievalResult(null);
  };

  const handleResetAll = () => {
    setCurrentStep(1);
    setDocumentData(null);
    setChunkConfig(DEFAULT_CHUNK_CONFIG);
    setVectorStore([]);
    setEmbeddingMeta(null);
    setRetrievalResult(null);
    addLog({
      step: 0,
      level: 'info',
      title: '파이프라인 초기화 완료',
      detail: '메모리 벡터 스토어와 문서 상태를 비웠습니다.',
    });
  };

  // Next 버튼 활성화 조건 및 안내 문구
  const getNextGuard = () => {
    if (currentStep === 1) {
      return {
        canNext: Boolean(documentData),
        reason: '문서(TXT/PDF)를 먼저 업로드해주세요.',
        nextLabel: '다음: Chunking (Next)',
      };
    }
    if (currentStep === 2) {
      return {
        canNext: chunks.length > 0,
        reason: '생성된 청크가 없습니다.',
        nextLabel: '다음: Embedding (Next)',
      };
    }
    if (currentStep === 3) {
      return {
        canNext: isEmbeddingSynced,
        reason:
          vectorStore.length > 0
            ? '청킹 설정이 변경되었습니다. 임베딩을 다시 생성해주세요.'
            : '임베딩 생성을 완료해야 4단계로 이동할 수 있습니다.',
        nextLabel: '다음: Retrieval 테스트 (Next)',
      };
    }
    return { canNext: false, reason: '', nextLabel: '' };
  };

  const nextGuard = getNextGuard();

  const handleNextStep = () => {
    if (!nextGuard.canNext || currentStep >= 4) return;

    if (currentStep === 2) {
      addLog({
        step: 2,
        level: 'success',
        title: 'Chunking 설정 확정',
        detail: `청크 길이 ${chunkConfig.chunkSize}자, 중첩 ${chunkConfig.chunkOverlap}자, 경계 우선=${chunkConfig.splitByParagraph ? 'ON' : 'OFF'} → 총 ${chunks.length}개 청크`,
      });
    }

    setCurrentStep((prev) => Math.min(4, prev + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevStep = () => {
    if (currentStep <= 1) return;
    setCurrentStep((prev) => Math.max(1, prev - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-indigo-50/30 to-slate-100 text-slate-900">
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-200">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                바이브코딩 RAG 웹앱 – 단계별 문서 이해 도우미
              </h1>
              <p className="text-xs text-slate-500">
                Upload → Chunking → Embedding → Retrieval & GPT 파이프라인 인터랙티브 실습
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* 서버 프록시 상태 배지 */}
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border ${
                !serverStatus.checked
                  ? 'bg-slate-100 text-slate-600 border-slate-200'
                  : serverStatus.online && serverStatus.apiKeyConfigured
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {serverStatus.online && serverStatus.apiKeyConfigured ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  API 프록시 정상
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {!serverStatus.checked
                    ? '서버 확인 중...'
                    : serverStatus.online
                    ? 'API 키 미설정'
                    : '프록시 오프라인'}
                </>
              )}
            </div>

            {documentData && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-rose-600 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                초기화
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 메인 컨테이너 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* 4단계 진행 표시 컴포넌트 */}
        <StepIndicator
          currentStep={currentStep}
          completedSteps={completedSteps}
          stepSummaries={stepSummaries}
          onStepSelect={(step) => setCurrentStep(step)}
          maxReachableStep={maxReachableStep}
        />

        {/* 좌측 메인 단계 패널 + 우측 로그/결과 출력 영역 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 sm:p-6">
              {currentStep === 1 && (
                <FileUploader
                  documentData={documentData}
                  onUploadSuccess={handleUploadSuccess}
                  onAddLog={addLog}
                />
              )}

              {currentStep === 2 && (
                <ChunkingStep
                  documentData={documentData}
                  chunkConfig={chunkConfig}
                  onChangeConfig={handleChunkConfigChange}
                  chunks={chunks}
                />
              )}

              {currentStep === 3 && (
                <EmbeddingStep
                  chunks={chunks}
                  chunkSignature={chunkSignature}
                  vectorStore={vectorStore}
                  embeddingMeta={embeddingMeta}
                  apiKeyConfigured={serverStatus.apiKeyConfigured}
                  onEmbeddingComplete={handleEmbeddingComplete}
                  onAddLog={addLog}
                />
              )}

              {currentStep === 4 && (
                <RetrievalStep
                  vectorStore={vectorStore}
                  retrievalResult={retrievalResult}
                  onRetrievalComplete={setRetrievalResult}
                  onAddLog={addLog}
                />
              )}
            </div>

            {/* 단계 이동 푸터 (이전 / 다음 Next 버튼) */}
            <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    이전 단계 (Prev)
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">
                    Step {currentStep} / 4 · 문서를 업로드하면 다음 단계가 열립니다.
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {currentStep < 4 && !nextGuard.canNext && (
                  <span className="text-xs text-amber-700 font-medium hidden sm:inline">
                    {nextGuard.reason}
                  </span>
                )}

                {currentStep < 4 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    disabled={!nextGuard.canNext}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed transition shadow-sm cursor-pointer"
                  >
                    {nextGuard.nextLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-sm cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    새 문서로 다시 실습하기
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* 분리된 실시간 로그/결과 출력 영역 */}
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <PipelineLogger
              logs={logs}
              onClearLogs={() => setLogs([])}
              documentData={documentData}
              chunks={chunks}
              vectorStore={vectorStore}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
