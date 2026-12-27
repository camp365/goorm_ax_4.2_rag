import { useState } from 'react';
import {
  Search,
  Send,
  Sparkles,
  Loader2,
  FileSearch,
  AlertCircle,
  Sliders,
  BarChart3,
} from 'lucide-react';
import { requestEmbeddings, requestRagAnswer } from '../utils/api';
import { searchInMemoryVectors } from '../utils/vectorSearch';

const EXAMPLE_QUESTIONS = [
  '이 문서의 핵심 내용을 3줄로 요약해줘.',
  'RAG 파이프라인의 주요 단계는 무엇인가요?',
  '청킹할 때 중첩(Overlap)을 두는 이유가 무엇인가요?',
];

export default function RetrievalStep({
  vectorStore,
  retrievalResult,
  onRetrievalComplete,
  onAddLog,
}) {
  const [question, setQuestion] = useState(retrievalResult?.question || '');
  const [topK, setTopK] = useState(3);
  const [threshold, setThreshold] = useState(0.2);
  const [isRunning, setIsRunning] = useState(false);
  const [phaseLabel, setPhaseLabel] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const maxK = Math.max(1, Math.min(8, vectorStore.length));

  const runRetrieval = async (overrideQuestion) => {
    const queryText = (overrideQuestion ?? question).trim();
    if (!queryText || !vectorStore.length || isRunning) return;

    setQuestion(queryText);
    setIsRunning(true);
    setErrorMessage('');

    const startedAt = Date.now();
    onAddLog?.({
      step: 4,
      level: 'info',
      title: 'Retrieval & 답변 생성 시작',
      detail: `질의: "${queryText}" (Top-${topK}, 임계값 ${(threshold * 100).toFixed(0)}%)`,
    });

    try {
      // 1) 질의 임베딩
      setPhaseLabel('1/3 질의를 임베딩 벡터로 변환 중...');
      const embedRes = await requestEmbeddings([queryText]);
      const queryEmbedding = embedRes.embeddings[0];

      // 2) 인메모리 코사인 유사도 검색
      setPhaseLabel('2/3 메모리 벡터 스토어에서 코사인 유사도 계산 중...');
      const searchRes = searchInMemoryVectors(queryEmbedding, vectorStore, {
        topK: Math.min(topK, vectorStore.length),
        threshold,
      });

      const topSummary = searchRes.selectedContexts
        .map((c) => `#${c.chunkNumber}(${(c.similarity * 100).toFixed(1)}%)`)
        .join(', ');

      onAddLog?.({
        step: 4,
        level: 'info',
        title: '코사인 유사도 검색 완료',
        detail: `선택된 청크 ${searchRes.selectedContexts.length}개: ${topSummary}`,
      });

      // 3) GPT API 답변 생성
      setPhaseLabel('3/3 유사 청크와 함께 GPT API로 답변 생성 중...');
      const chatRes = await requestRagAnswer({
        question: queryText,
        contexts: searchRes.selectedContexts.map((c) => ({
          chunkNumber: c.chunkNumber,
          similarity: c.similarity,
          text: c.text,
        })),
      });

      const totalDurationMs = Date.now() - startedAt;

      const finalResult = {
        question: queryText,
        answer: chatRes.answer,
        model: chatRes.model,
        provider: chatRes.provider || 'openai',
        notice: chatRes.notice || '',
        usage: chatRes.usage,
        chatDurationMs: chatRes.durationMs,
        embedDurationMs: embedRes.durationMs,
        totalDurationMs,
        topK,
        threshold,
        ...searchRes,
        createdAt: new Date().toISOString(),
      };

      onRetrievalComplete(finalResult);
      onAddLog?.({
        step: 4,
        level: chatRes.provider === 'local' ? 'warn' : 'success',
        title:
          chatRes.provider === 'local'
            ? '로컬 추출형 답변 생성 완료'
            : 'GPT 답변 생성 완료',
        detail: `${chatRes.model} · ${chatRes.usage?.total_tokens || 0} tokens · 총 ${totalDurationMs}ms`,
      });
      if (chatRes.notice) {
        onAddLog?.({
          step: 4,
          level: 'warn',
          title: '채팅 공급자 안내',
          detail: chatRes.notice,
        });
      }
    } catch (error) {
      const msg = error.message || '검색 및 답변 생성 중 오류가 발생했습니다.';
      setErrorMessage(msg);
      onAddLog?.({
        step: 4,
        level: 'error',
        title: 'Retrieval / GPT 호출 실패',
        detail: msg,
      });
    } finally {
      setIsRunning(false);
      setPhaseLabel('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runRetrieval();
  };

  return (
    <div className="space-y-5">
      {/* 단계 설명 배너 */}
      <div className="bg-indigo-50/80 border border-indigo-100 rounded-xl p-4 flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
          <Search className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">
            4단계: Retrieval 테스트 & GPT 답변 생성
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            질의를 입력하면 ① 질의 임베딩 → ② 메모리 벡터 스토어 코사인 유사도 검색 → ③ 가장 유사한 청크를 컨텍스트로{' '}
            <code className="text-xs bg-white px-1.5 py-0.5 rounded border border-indigo-200 font-mono">POST /api/chat</code> 호출까지 전체 RAG 과정을 실습합니다.
          </p>
        </div>
      </div>

      {/* 검색 옵션 + 질의 입력 카드 */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
        {/* 검색 하이퍼파라미터 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                상위 검색 청크 수 (Top-K)
              </span>
              <span className="font-bold text-indigo-600">상위 {Math.min(topK, maxK)}개</span>
            </div>
            <input
              type="range"
              min={1}
              max={maxK}
              step={1}
              value={Math.min(topK, maxK)}
              onChange={(e) => setTopK(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">최소 유사도 임계값 (Threshold)</span>
              <span className="font-bold text-indigo-600">{(threshold * 100).toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.75}
              step={0.05}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>
        </div>

        {/* 질의 폼 */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="업로드한 문서에 대해 궁금한 질문을 입력하세요..."
            rows={3}
            disabled={isRunning}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                runRetrieval();
              }
            }}
            className="w-full p-3.5 rounded-xl border border-slate-300 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 mr-1">추천 질문:</span>
              {EXAMPLE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isRunning}
                  onClick={() => runRetrieval(q)}
                  className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200 transition cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={!question.trim() || isRunning}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition shadow-sm cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  실행 중...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  검색 & GPT 답변 생성
                </>
              )}
            </button>
          </div>
        </form>

        {isRunning && phaseLabel && (
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-100 text-xs font-medium text-indigo-700 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            {phaseLabel}
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">실행 오류</p>
              <p className="mt-0.5 break-all">{errorMessage}</p>
            </div>
          </div>
        )}
      </div>

      {/* 실행 결과 영역 */}
      {retrievalResult && (
        <div className="space-y-4">
          {/* GPT 생성 답변 */}
          <div className="bg-white border-2 border-indigo-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">GPT RAG 생성 답변</h3>
                  <p className="text-[11px] text-slate-500">
                    질문: &ldquo;{retrievalResult.question}&rdquo;
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                  {retrievalResult.model}
                </span>
                <span>{retrievalResult.usage?.total_tokens || 0} tok</span>
                <span>{retrievalResult.totalDurationMs}ms</span>
              </div>
            </div>

            {retrievalResult.notice && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                {retrievalResult.notice}
              </div>
            )}

            <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
              {retrievalResult.answer}
            </div>
          </div>

          {/* 검색된 유사 청크 (컨텍스트로 전달됨) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FileSearch className="w-4 h-4 text-indigo-600" />
                GPT에 컨텍스트로 전달된 상위 유사 청크 ({retrievalResult.selectedContexts.length}개)
              </h3>
              {retrievalResult.thresholdFallbackUsed && (
                <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                  임계값 이상 청크가 없어 최상위 1개 청크를 참고로 사용함
                </span>
              )}
            </div>

            <div className="space-y-3">
              {retrievalResult.selectedContexts.map((chunk, rank) => {
                const scorePct = Math.max(0, Math.min(100, chunk.similarity * 100));
                return (
                  <div
                    key={chunk.id}
                    className="p-4 rounded-xl bg-indigo-50/40 border border-indigo-100 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                          Rank #{rank + 1}
                        </span>
                        <span className="text-xs font-bold text-indigo-800">
                          Chunk #{chunk.chunkNumber}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          ({chunk.charCount}자)
                        </span>
                      </div>
                      <span className="text-xs font-extrabold text-indigo-700">
                        코사인 유사도 {scorePct.toFixed(1)}%
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-indigo-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full"
                        style={{ width: `${scorePct}%` }}
                      />
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {chunk.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 전체 청크 유사도 분포 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-slate-600" />
              전체 청크 유사도 점수 비교 (Top 10)
            </h3>
            <div className="space-y-2">
              {retrievalResult.allRanked.slice(0, 10).map((item) => {
                const pct = Math.max(0, Math.min(100, item.similarity * 100));
                const isSelected = retrievalResult.selectedContexts.some((c) => c.id === item.id);
                return (
                  <div key={item.id} className="flex items-center gap-3 text-xs">
                    <span className="w-20 shrink-0 font-mono text-slate-600">
                      Chunk #{item.chunkNumber}
                    </span>
                    <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isSelected ? 'bg-indigo-600' : 'bg-slate-300'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span
                      className={`w-14 text-right font-mono font-semibold ${
                        isSelected ? 'text-indigo-700' : 'text-slate-500'
                      }`}
                    >
                      {pct.toFixed(1)}%
                    </span>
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
