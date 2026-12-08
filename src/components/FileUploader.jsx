import { useState, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  FileCheck2,
  Sparkles,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { uploadDocumentFile } from '../utils/api';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function FileUploader({ documentData, onUploadSuccess, onAddLog }) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showFullText, setShowFullText] = useState(false);
  const fileInputRef = useRef(null);

  const processFile = async (file) => {
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isAllowed =
      lowerName.endsWith('.txt') || lowerName.endsWith('.pdf') || lowerName.endsWith('.md');

    if (!isAllowed) {
      const msg = 'TXT, PDF (또는 MD) 파일만 업로드할 수 있습니다.';
      setErrorMessage(msg);
      onAddLog?.({
        step: 1,
        level: 'error',
        title: '지원하지 않는 파일 형식',
        detail: `${file.name} (${file.type || '알 수 없음'})`,
      });
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      const msg = '파일 크기는 최대 4MB까지 업로드할 수 있습니다.';
      setErrorMessage(msg);
      onAddLog?.({
        step: 1,
        level: 'error',
        title: '파일 용량 초과',
        detail: `${file.name} (${formatBytes(file.size)})`,
      });
      return;
    }

    setErrorMessage('');
    setIsUploading(true);
    onAddLog?.({
      step: 1,
      level: 'info',
      title: '서버로 파일 전송 시작',
      detail: `POST /api/upload → ${file.name} (${formatBytes(file.size)})`,
    });

    try {
      const result = await uploadDocumentFile(file);
      onUploadSuccess({
        ...result,
        uploadedAt: new Date().toISOString(),
      });
      onAddLog?.({
        step: 1,
        level: 'success',
        title: '서버 텍스트 추출 완료',
        detail: `${result.fileName} · ${result.fileType.toUpperCase()} · ${result.pageCount}페이지 · ${result.charCount.toLocaleString()}자 (${result.durationMs}ms)`,
      });
    } catch (error) {
      const msg = error.message || '파일 업로드 및 텍스트 추출에 실패했습니다.';
      setErrorMessage(msg);
      onAddLog?.({
        step: 1,
        level: 'error',
        title: '파일 업로드 실패',
        detail: msg,
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleLoadSample = async () => {
    setErrorMessage('');
    setIsUploading(true);
    try {
      const res = await fetch('/sample-document.txt');
      if (!res.ok) throw new Error('샘플 문서를 불러올 수 없습니다.');
      const text = await res.text();
      const sampleFile = new File([text], 'sample-rag-guide.txt', { type: 'text/plain' });
      await processFile(sampleFile);
    } catch (error) {
      setErrorMessage(error.message || '샘플 문서 로드 실패');
      setIsUploading(false);
    }
  };

  const previewText = documentData?.text
    ? showFullText
      ? documentData.text
      : documentData.text.slice(0, 900)
    : '';

  return (
    <div className="space-y-5">
      {/* 단계 설명 배너 */}
      <div className="bg-indigo-50/80 border border-indigo-100 rounded-xl p-4 flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
          <FileText className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">1단계: 문서 업로드 & 서버 텍스트 파싱</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            TXT 또는 PDF 문서를 업로드하면 백엔드 프록시(<code className="text-xs bg-white px-1.5 py-0.5 rounded border border-indigo-200 font-mono">POST /api/upload</code>)로 전송되어 텍스트가 추출됩니다.
          </p>
        </div>
      </div>

      {/* 드롭존 */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/70 scale-[1.01]'
            : 'border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-white'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.pdf,.md"
          onChange={handleFileChange}
          disabled={isUploading}
          className="hidden"
          id="rag-file-upload"
        />

        <div className="flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-4">
            {isUploading ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : (
              <UploadCloud className="w-7 h-7" />
            )}
          </div>

          <p className="text-base font-semibold text-slate-800">
            {isUploading ? '서버에서 문서를 분석하고 있습니다...' : 'TXT 또는 PDF 파일을 여기에 끌어다 놓으세요'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            지원 형식: .txt, .pdf, .md · 최대 4MB (텍스트 기반 PDF 권장)
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <label
              htmlFor="rag-file-upload"
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition ${
                isUploading
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer shadow-sm'
              }`}
            >
              <UploadCloud className="w-4 h-4" />
              {documentData ? '다른 파일 선택' : '파일 선택하기'}
            </label>

            <button
              type="button"
              onClick={handleLoadSample}
              disabled={isUploading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50 disabled:opacity-50 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              실습용 샘플 문서 불러오기
            </button>
          </div>
        </div>
      </div>

      {/* 에러 안내 */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">업로드 오류</p>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* 업로드 결과 카드 */}
      {documentData && (
        <div className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{documentData.fileName}</h3>
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                    {documentData.fileType}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  서버 파싱 완료 ({documentData.durationMs}ms) · 이제 하단의 &lsquo;다음(Next)&rsquo; 버튼으로 Chunking 단계로 이동하세요.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-indigo-600 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-indigo-200 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              파일 교체
            </button>
          </div>

          {/* 메타데이터 그리드 */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] text-slate-500">파일 크기</p>
              <p className="text-sm font-bold text-slate-800 mt-0.5">
                {formatBytes(documentData.fileSize)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] text-slate-500">페이지 수</p>
              <p className="text-sm font-bold text-slate-800 mt-0.5">{documentData.pageCount}쪽</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] text-slate-500">추출 글자 수</p>
              <p className="text-sm font-bold text-slate-800 mt-0.5">
                {documentData.charCount.toLocaleString()}자
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] text-slate-500">추정 토큰 수</p>
              <p className="text-sm font-bold text-slate-800 mt-0.5">
                ~{documentData.estimatedTokens.toLocaleString()} tokens
              </p>
            </div>
          </div>

          {/* 추출된 원문 미리보기 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-600">추출된 원문 미리보기</span>
              {documentData.text.length > 900 && (
                <button
                  type="button"
                  onClick={() => setShowFullText((prev) => !prev)}
                  className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  {showFullText ? '접기' : `전체 보기 (${documentData.charCount.toLocaleString()}자)`}
                </button>
              )}
            </div>
            <div className="max-h-60 overflow-y-auto p-4 rounded-xl bg-slate-900 text-slate-100 text-xs leading-relaxed font-mono whitespace-pre-wrap">
              {previewText}
              {!showFullText && documentData.text.length > 900 && (
                <span className="text-slate-400"> ... (이하 생략)</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
