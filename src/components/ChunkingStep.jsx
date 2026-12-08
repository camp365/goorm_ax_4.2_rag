import { Scissors, SlidersHorizontal, Layers, Info } from 'lucide-react';
import { getChunkStatistics } from '../utils/chunker';

const PRESETS = [
  { label: '정밀 검색 (250자 / 중첩 50)', chunkSize: 250, chunkOverlap: 50 },
  { label: '균형 기본 (500자 / 중첩 100)', chunkSize: 500, chunkOverlap: 100 },
  { label: '긴 문맥 (900자 / 중첩 180)', chunkSize: 900, chunkOverlap: 180 },
];

export default function ChunkingStep({
  documentData,
  chunkConfig,
  onChangeConfig,
  chunks,
}) {
  const stats = getChunkStatistics(chunks, documentData?.charCount || 0);
  const maxOverlap = Math.max(0, chunkConfig.chunkSize - 50);

  const handleSizeChange = (rawVal) => {
    const nextSize = Math.max(100, Math.min(2000, Number(rawVal) || 100));
    const nextOverlap = Math.min(chunkConfig.chunkOverlap, Math.max(0, nextSize - 50));
    onChangeConfig({
      ...chunkConfig,
      chunkSize: nextSize,
      chunkOverlap: nextOverlap,
    });
  };

  const handleOverlapChange = (rawVal) => {
    const nextOverlap = Math.max(0, Math.min(maxOverlap, Number(rawVal) || 0));
    onChangeConfig({
      ...chunkConfig,
      chunkOverlap: nextOverlap,
    });
  };

  return (
    <div className="space-y-5">
      {/* 단계 설명 배너 */}
      <div className="bg-indigo-50/80 border border-indigo-100 rounded-xl p-4 flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
          <Scissors className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">2단계: Chunking (문서 분할 실험)</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            슬라이더나 숫자 입력창으로 <strong>청크 길이(Chunk Size)</strong>와 <strong>중첩값(Overlap)</strong>을 바꿔보며 문서가 어떻게 나뉘는지 실시간으로 확인하세요.
          </p>
        </div>
      </div>

      {/* 파라미터 제어 카드 */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            청킹 파라미터 설정
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => {
              const isActive =
                chunkConfig.chunkSize === preset.chunkSize &&
                chunkConfig.chunkOverlap === preset.chunkOverlap;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...chunkConfig,
                      chunkSize: preset.chunkSize,
                      chunkOverlap: preset.chunkOverlap,
                    })
                  }
                  className={`text-xs px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* 청크 길이 */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="chunk-size-input" className="text-sm font-semibold text-slate-800">
                청크 길이 (Chunk Size)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="chunk-size-input"
                  type="number"
                  min={100}
                  max={2000}
                  step={10}
                  value={chunkConfig.chunkSize}
                  onChange={(e) => handleSizeChange(e.target.value)}
                  className="w-20 px-2.5 py-1 text-sm font-bold text-right bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-xs text-slate-500">자</span>
              </div>
            </div>
            <input
              type="range"
              min={100}
              max={2000}
              step={10}
              value={chunkConfig.chunkSize}
              onChange={(e) => handleSizeChange(e.target.value)}
              className="w-full accent-indigo-600 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>100자 (짧게/정밀)</span>
              <span>2,000자 (길게/풍부한 문맥)</span>
            </div>
          </div>

          {/* 중첩 길이 */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="chunk-overlap-input" className="text-sm font-semibold text-slate-800">
                청크 중첩값 (Chunk Overlap)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="chunk-overlap-input"
                  type="number"
                  min={0}
                  max={maxOverlap}
                  step={10}
                  value={chunkConfig.chunkOverlap}
                  onChange={(e) => handleOverlapChange(e.target.value)}
                  className="w-20 px-2.5 py-1 text-sm font-bold text-right bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-xs text-slate-500">자</span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={maxOverlap}
              step={10}
              value={chunkConfig.chunkOverlap}
              onChange={(e) => handleOverlapChange(e.target.value)}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>0자 (중첩 없음)</span>
              <span>최대 {maxOverlap}자</span>
            </div>
          </div>
        </div>

        {/* 분할 기준 토글 */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={chunkConfig.splitByParagraph}
              onChange={(e) =>
                onChangeConfig({
                  ...chunkConfig,
                  splitByParagraph: e.target.checked,
                })
              }
              className="w-4 h-4 rounded accent-indigo-600"
            />
            <span className="text-sm text-slate-700 font-medium">
              문단·문장 경계 우선 분할 (단어가 중간에 잘리는 현상 최소화)
            </span>
          </label>

          <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-300 inline-block" />
            노란색 음영 = 이전 청크와 겹치는 중첩 구간
          </span>
        </div>
      </div>

      {/* 청킹 결과 통계 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500">생성된 청크 수</p>
          <p className="text-xl font-extrabold text-indigo-600 mt-0.5">{stats.count}개</p>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500">평균 청크 길이</p>
          <p className="text-xl font-extrabold text-slate-800 mt-0.5">{stats.avgLength}자</p>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500">최소 ~ 최대 길이</p>
          <p className="text-base font-bold text-slate-800 mt-1">
            {stats.minLength} ~ {stats.maxLength}자
          </p>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500">원문 대비 중첩 비율</p>
          <p className="text-xl font-extrabold text-amber-600 mt-0.5">{stats.overlapRatio}%</p>
        </div>
      </div>

      {/* 청크 미리보기 리스트 */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-800">
              실시간 분할 결과 미리보기 ({chunks.length}개 청크)
            </h3>
          </div>
          <span className="text-xs text-slate-500 flex items-center gap-1">
            <Info className="w-3.5 h-3.5" />
            설정: {chunkConfig.chunkSize}자 / 중첩 {chunkConfig.chunkOverlap}자
          </span>
        </div>

        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {chunks.map((chunk) => {
            const overlapPart =
              chunk.overlapLength > 0 ? chunk.text.slice(0, chunk.overlapLength) : '';
            const mainPart =
              chunk.overlapLength > 0 ? chunk.text.slice(chunk.overlapLength) : chunk.text;

            return (
              <div
                key={chunk.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-indigo-200 transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                      Chunk #{chunk.chunkNumber}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                      범위: {chunk.start}~{chunk.end}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {chunk.overlapLength > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-medium">
                        중첩 {chunk.overlapLength}자
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 font-semibold">
                      {chunk.charCount}자
                    </span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                  {overlapPart && (
                    <mark className="bg-amber-200/80 text-slate-900 rounded px-0.5">
                      {overlapPart}
                    </mark>
                  )}
                  {mainPart}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
