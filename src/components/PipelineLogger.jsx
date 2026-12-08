import { useState } from 'react';
import { Terminal, Trash2, CheckCircle2, Info, AlertTriangle, XCircle, Database } from 'lucide-react';
import { estimateVectorStoreMemoryKB } from '../utils/vectorSearch';

const LEVEL_STYLES = {
  success: {
    icon: CheckCircle2,
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    iconColor: 'text-emerald-400',
  },
  info: {
    icon: Info,
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    iconColor: 'text-sky-400',
  },
  warn: {
    icon: AlertTriangle,
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    iconColor: 'text-amber-400',
  },
  error: {
    icon: XCircle,
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    iconColor: 'text-rose-400',
  },
};

const STEP_LABELS = {
  0: 'SYS',
  1: '업로드',
  2: '청킹',
  3: '임베딩',
  4: '검색/GPT',
};

export default function PipelineLogger({
  logs,
  onClearLogs,
  documentData,
  chunks,
  vectorStore,
}) {
  const [filterStep, setFilterStep] = useState('all');

  const filteredLogs =
    filterStep === 'all' ? logs : logs.filter((log) => String(log.step) === filterStep);

  const memoryKB = estimateVectorStoreMemoryKB(vectorStore);

  return (
    <aside className="bg-slate-900 text-slate-100 rounded-2xl border border-slate-800 shadow-lg flex flex-col overflow-hidden h-full max-h-[760px]">
      {/* 헤더 */}
      <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-bold tracking-tight">파이프라인 로그 & 상태</h2>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
            {logs.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClearLogs}
          title="로그 지우기"
          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-300 px-2 py-1 rounded-md hover:bg-slate-800 transition cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          지우기
        </button>
      </div>

      {/* 현재 인메모리 상태 스냅샷 */}
      <div className="px-4 py-3 bg-slate-950/60 border-b border-slate-800 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          <Database className="w-3.5 h-3.5 text-indigo-400" />
          실시간 메모리 스냅샷
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
            <p className="text-[10px] text-slate-400">문서 글자</p>
            <p className="text-xs font-bold text-slate-100 mt-0.5">
              {documentData ? documentData.charCount.toLocaleString() : '-'}
            </p>
          </div>
          <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
            <p className="text-[10px] text-slate-400">청크 / 벡터</p>
            <p className="text-xs font-bold text-indigo-300 mt-0.5">
              {chunks.length} / {vectorStore.length}
            </p>
          </div>
          <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
            <p className="text-[10px] text-slate-400">벡터 메모리</p>
            <p className="text-xs font-bold text-emerald-300 mt-0.5">{memoryKB} KB</p>
          </div>
        </div>
      </div>

      {/* 단계 필터 */}
      <div className="px-3 py-2 border-b border-slate-800 flex items-center gap-1 overflow-x-auto">
        {[
          { key: 'all', label: '전체' },
          { key: '1', label: '① 업로드' },
          { key: '2', label: '② 청킹' },
          { key: '3', label: '③ 임베딩' },
          { key: '4', label: '④ 검색' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilterStep(item.key)}
            className={`text-[11px] px-2 py-1 rounded-md whitespace-nowrap transition cursor-pointer ${
              filterStep === item.key
                ? 'bg-indigo-600 text-white font-semibold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 로그 리스트 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 font-mono text-xs">
        {filteredLogs.length === 0 ? (
          <div className="h-40 flex flex-col items-center justify-center text-slate-500 text-center px-4">
            <Terminal className="w-6 h-6 mb-2 opacity-50" />
            <p>아직 기록된 로그가 없습니다.</p>
            <p className="text-[11px] mt-1">1단계에서 문서를 업로드해보세요.</p>
          </div>
        ) : (
          filteredLogs.map((log) => {
            const style = LEVEL_STYLES[log.level] || LEVEL_STYLES.info;
            const Icon = style.icon;
            return (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/70 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${style.iconColor}`} />
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${style.badge}`}
                    >
                      {STEP_LABELS[log.step] || 'LOG'}
                    </span>
                    <span className="font-sans font-semibold text-slate-100 truncate">
                      {log.title}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">{log.time}</span>
                </div>
                {log.detail && (
                  <p className="text-[11px] text-slate-300 leading-relaxed break-words pl-5">
                    {log.detail}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
