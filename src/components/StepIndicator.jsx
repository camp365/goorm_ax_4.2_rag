import { Upload, Scissors, Cpu, Search, Check } from 'lucide-react';

const STEPS = [
  {
    id: 1,
    shortTitle: '업로드',
    title: '① 문서 업로드',
    desc: 'TXT·PDF 서버 파싱',
    icon: Upload,
  },
  {
    id: 2,
    shortTitle: 'Chunking',
    title: '② Chunking',
    desc: '청크 길이·중첩 조정',
    icon: Scissors,
  },
  {
    id: 3,
    shortTitle: 'Embedding',
    title: '③ Embedding',
    desc: '벡터 변환·메모리 저장',
    icon: Cpu,
  },
  {
    id: 4,
    shortTitle: 'Retrieval',
    title: '④ Retrieval 테스트',
    desc: '유사도 검색·GPT 답변',
    icon: Search,
  },
];

export default function StepIndicator({
  currentStep,
  completedSteps,
  stepSummaries,
  onStepSelect,
  maxReachableStep,
}) {
  return (
    <nav aria-label="RAG 파이프라인 진행 단계" className="w-full">
      <ol className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {STEPS.map((step) => {
          const Icon = step.icon;
          const isCurrent = currentStep === step.id;
          const isCompleted = completedSteps[step.id];
          const isReachable = step.id <= maxReachableStep;
          const summary = stepSummaries?.[step.id];

          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => isReachable && onStepSelect(step.id)}
                disabled={!isReachable}
                className={`w-full text-left p-3.5 rounded-xl border transition-all duration-150 flex items-start gap-3 ${
                  isCurrent
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-200'
                    : isCompleted
                    ? 'bg-white text-slate-800 border-emerald-200 hover:border-emerald-400 hover:shadow-sm cursor-pointer'
                    : isReachable
                    ? 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 cursor-pointer'
                    : 'bg-slate-100/80 text-slate-400 border-slate-200/70 cursor-not-allowed opacity-75'
                }`}
              >
                <div
                  className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center ${
                    isCurrent
                      ? 'bg-white/20 text-white'
                      : isCompleted
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isCompleted && !isCurrent ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-bold truncate">{step.title}</span>
                    {isCompleted && (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                          isCurrent
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        완료
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs mt-0.5 truncate ${
                      isCurrent ? 'text-indigo-100' : 'text-slate-500'
                    }`}
                  >
                    {summary || step.desc}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
