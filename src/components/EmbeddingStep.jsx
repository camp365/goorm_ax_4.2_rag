import { useState } from 'react';
import {
  Cpu,
  Database,
  Play,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
} from 'lucide-react';
import { requestEmbeddings } from '../utils/api';
import { estimateVectorStoreMemoryKB, vectorL2Norm } from '../utils/vectorSearch';

const BATCH_SIZE = 10;

export default function EmbeddingStep({
  chunks,
  chunkSignature,
  vectorStore,
  embeddingMeta,
  apiKeyConfigured,
  onEmbeddingComplete,
  onAddLog,
}) {
  const [isEmbedding, setIsEmbedding] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [errorMessage, setErrorMessage] = useState('');

  const isStale =
    vectorStore.length > 0 &&
    embeddingMeta?.configSignature &&
    embeddingMeta.configSignature !== chunkSignature;

  const isReadyAndSynced = vectorStore.length > 0 && !isStale;
  const memoryKB = estimateVectorStoreMemoryKB(vectorStore);

  const handleRunEmbedding = async () => {
    if (!chunks.length || isEmbedding) return;

    setIsEmbedding(true);
    setErrorMessage('');
    setProgress({ current: 0, total: chunks.length });

    const startedAt = Date.now();
    onAddLog?.({
      step: 3,
      level: 'info',
      title: '임베딩 파이프라인 시작',
      detail: `총 ${chunks.length}개 청크를 ${BATCH_SIZE}개씩 배치로 POST /api/embeddings 호출`,
    });

    try {
      const nextVectorStore = [];
      let totalTokens = 0;
      let modelName = 'text-embedding-3-small';
      let providerName = 'openai';
      let dimensions = 0;
      let providerNotice = '';

      for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
        const batchChunks = chunks.slice(i, i + BATCH_SIZE);
        const batchTexts = batchChunks.map((c) => c.text);

        const result = await requestEmbeddings(batchTexts);
        modelName = result.model || modelName;
        providerName = result.provider || providerName;
        dimensions = result.dimensions || dimensions;
        totalTokens += result.usage?.total_tokens || 0;
        if (result.notice) providerNotice = result.notice;

        batchChunks.forEach((chunk, idx) => {
          nextVectorStore.push({
            id: chunk.id,
            index: chunk.index,
            chunkNumber: chunk.chunkNumber,
            text: chunk.text,
            start: chunk.start,
            end: chunk.end,
            charCount: chunk.charCount,
            embedding: result.embeddings[idx],
          });
        });

        setProgress({
          current: Math.min(i + batchChunks.length, chunks.length),
          total: chunks.length,
        });
      }

      const durationMs = Date.now() - startedAt;
      const meta = {
        model: modelName,
        provider: providerName,
        notice: providerNotice,
        dimensions,
        totalTokens,
        durationMs,
        embeddedAt: new Date().toISOString(),
        configSignature: chunkSignature,
      };

      onEmbeddingComplete(nextVectorStore, meta);
      onAddLog?.({
        step: 3,
        level: providerName === 'local' ? 'warn' : 'success',
        title:
          providerName === 'local'
            ? '로컬 임베딩으로 인메모리 저장 완료'
            : '인메모리 벡터 저장 완료',
        detail: `${nextVectorStore.length}개 벡터 (${dimensions}차원, ${modelName}) · ${totalTokens} tokens · ${durationMs}ms · 메모리 약 ${estimateVectorStoreMemoryKB(nextVectorStore)} KB`,
      });
      if (providerNotice) {
        onAddLog?.({
          step: 3,
          level: 'warn',
          title: '임베딩 공급자 안내',
          detail: providerNotice,
        });
      }
    } catch (error) {
      const msg = error.message || '임베딩 생성 중 오류가 발생했습니다.';
      setErrorMessage(msg);
      onAddLog?.({
        step: 3,
        level: 'error',
        title: '임베딩 생성 실패',
        detail: msg,
      });
    } finally {
      setIsEmbedding(false);
    }
  };

  const progressPercent =
    progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* 단계 설명 배너 */}
      <div className="bg-indigo-50/80 border border-indigo-100 rounded-xl p-4 flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
          <Cpu className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">
            3단계: Embedding & 인메모리 벡터 저장
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            백엔드 프록시(<code className="text-xs bg-white px-1.5 py-0.5 rounded border border-indigo-200 font-mono">POST /api/embeddings</code>)를 통해 각 청크를 벡터로 변환하고 메모리(In-Memory) 벡터 스토어에 저장합니다. OpenAI 임베딩 모델 접근이 없으면 로컬 해시 임베딩으로 자동 폴백합니다.
          </p>
        </div>
      </div>

      {/* API 키 미설정 경고 */}
      {apiKeyConfigured === false && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">서버에 OPENAI_API_KEY가 설정되지 않았습니다</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              로컬 환경이라면 프로젝트 루트의 <code className="font-mono bg-white px-1 rounded">.env</code> 파일에 <code className="font-mono bg-white px-1 rounded">OPENAI_API_KEY=sk-...</code>를 입력하고 서버를 재시작하세요. Vercel 배포 환경이라면 프로젝트 설정의 Environment Variables에 등록해주세요.
            </p>
          </div>
        </div>
      )}

      {/* 청킹 변경으로 인한 재임베딩 안내 */}
      {isStale && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-semibold">2단계 Chunking 설정이 변경되었습니다</p>
            <p className="text-xs mt-0.5">
              최신 청크({chunks.length}개)를 반영하려면 아래 버튼으로 임베딩을 다시 실행해주세요.
            </p>
          </div>
        </div>
      )}

      {/* 실행 제어 카드 */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-indigo-600" />
              메모리 벡터 저장소 생성
            </h3>
            <p className="text-xs text-slate-500">
              대상 청크: <strong className="text-slate-800">{chunks.length}개</strong> · 선호 모델:{' '}
              <strong className="text-slate-800">text-embedding-3-small (자동 폴백 지원)</strong> · 저장 위치:{' '}
              <strong className="text-slate-800">클라이언트 메모리(In-Memory)</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunEmbedding}
            disabled={isEmbedding || chunks.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition shadow-sm cursor-pointer"
          >
            {isEmbedding ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                임베딩 생성 중... ({progress.current}/{progress.total})
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                {vectorStore.length > 0 ? '임베딩 다시 생성하기' : '임베딩 생성 & 메모리 저장'}
              </>
            )}
          </button>
        </div>

        {/* 진행률 바 */}
        {(isEmbedding || progress.total > 0) && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-600">
              <span>{isEmbedding ? 'OpenAI 임베딩 API 호출 중...' : '배치 임베딩 처리 완료'}</span>
              <span className="font-bold text-indigo-600">
                {progress.current} / {progress.total} ({progressPercent}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* 에러 표시 */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">임베딩 호출 오류</p>
              <p className="mt-0.5 break-all">{errorMessage}</p>
            </div>
          </div>
        )}
      </div>

      {/* 메모리 벡터 저장소 요약 & 인스펙터 */}
      {vectorStore.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-emerald-200">
              <p className="text-xs text-slate-500">저장된 벡터 수</p>
              <p className="text-xl font-extrabold text-emerald-600 mt-0.5">
                {vectorStore.length}개
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <p className="text-xs text-slate-500">모델 / 차원</p>
              <p className="text-sm font-extrabold text-slate-800 mt-1">
                {embeddingMeta?.model || 'embedding'} · {embeddingMeta?.dimensions || '-'}D
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <p className="text-xs text-slate-500">사용 토큰 / 소요시간</p>
              <p className="text-sm font-bold text-slate-800 mt-1">
                {embeddingMeta?.totalTokens?.toLocaleString() || 0} tok · {embeddingMeta?.durationMs || 0}ms
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <p className="text-xs text-slate-500">인메모리 사용량</p>
              <p className="text-xl font-extrabold text-indigo-600 mt-0.5">{memoryKB} KB</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                인메모리 벡터 스토어 인스펙터
              </h3>
              {isReadyAndSynced && (
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  동기화 완료 · 다음 단계 진행 가능
                </span>
              )}
            </div>

            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {vectorStore.map((item) => {
                const previewDims = item.embedding.slice(0, 6);
                const visualBars = item.embedding.slice(0, 24);
                const norm = vectorL2Norm(item.embedding);

                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                          Chunk #{item.chunkNumber}
                        </span>
                        <span className="text-xs text-slate-500 truncate max-w-xs sm:max-w-md">
                          {item.text.slice(0, 80)}
                          {item.text.length > 80 ? '...' : ''}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        {item.embedding.length}D · ||v||={norm.toFixed(3)}
                      </span>
                    </div>

                    {/* 벡터 값 시각화 미니 바 */}
                    <div className="flex items-center gap-2">
                      <div className="flex items-end gap-0.5 h-5 px-2 py-0.5 bg-white rounded-md border border-slate-200">
                        {visualBars.map((val, idx) => {
                          const heightPct = Math.min(100, Math.max(15, Math.abs(val) * 900));
                          return (
                            <span
                              key={idx}
                              title={`dim[${idx}]: ${val.toFixed(5)}`}
                              className={`w-1 rounded-xs ${
                                val >= 0 ? 'bg-indigo-500' : 'bg-rose-400'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          );
                        })}
                      </div>
                      <code className="text-[11px] font-mono text-slate-600 truncate">
                        [{previewDims.map((v) => v.toFixed(4)).join(', ')}, ...]
                      </code>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
