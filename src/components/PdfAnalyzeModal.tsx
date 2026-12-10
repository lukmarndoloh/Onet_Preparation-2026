import { AlertCircle, CheckCircle2, FileText, Loader2, Sparkles, Upload, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getApiUrl, isStaticGitHubPagesHost, safeFetchJson } from '../utils/clientOnetEngine';

export interface ParsedPdfQuestion {
  subject: string;
  standard: string;
  difficultyTarget: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

interface PdfAnalyzeModalProps {
  isOpen: boolean;
  examSets: Array<{ id: string; title: string }>;
  onClose: () => void;
  onImportQuestions: (examSetId: string, questions: ParsedPdfQuestion[]) => void;
}

const SUBJECT_NAMES: Record<string, string> = {
  math: 'คณิตศาสตร์',
  sci: 'วิทยาศาสตร์',
  thai: 'ภาษาไทย',
  eng: 'ภาษาอังกฤษ',
};

export function PdfAnalyzeModal({
  isOpen,
  examSets,
  onClose,
  onImportQuestions,
}: PdfAnalyzeModalProps) {
  const [targetSetId, setTargetSetId] = useState<string>(examSets[0]?.id || 'SET-REAL-2568');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [engineMode, setEngineMode] = useState<'free' | 'ai'>('free');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysisSummary, setAnalysisSummary] = useState<string>('');
  const [parsedQuestions, setParsedQuestions] = useState<ParsedPdfQuestion[]>([]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setAnalysisSummary('');
      setParsedQuestions([]);
      setSelectedFile(null);
      if (examSets.length > 0 && !examSets.some((s) => s.id === targetSetId)) {
        setTargetSetId(examSets[0].id);
      }
    }
  }, [isOpen, examSets]);

  if (!isOpen) return null;

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('กรุณาเลือกไฟล์นามสกุล .pdf เท่านั้น');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('ขนาดไฟล์ PDF ต้องไม่เกิน 15 MB');
      return;
    }
    setSelectedFile(file);
    setErrorMsg(null);
    setAnalysisSummary('');
    setParsedQuestions([]);
  };

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        resolve(base64);
      };
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ PDF ได้'));
      reader.readAsDataURL(file);
    });

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      if (isStaticGitHubPagesHost()) {
        throw new Error(
          'การวิเคราะห์ไฟล์ PDF ต้องอาศัย Express Backend (/api/analyze-pdf) ซึ่ง GitHub Pages ไม่สามารถรันฝั่งเซิร์ฟเวอร์ได้ กรุณานำ server.ts ไป Deploy บน Render / Railway / Cloud Run แล้วกำหนดค่า VITE_API_BASE_URL ในขั้นตอน Build'
        );
      }
      const base64Data = await readFileAsBase64(selectedFile);
      const data = await safeFetchJson<{
        summary?: string;
        questions?: ParsedPdfQuestion[];
      }>(getApiUrl('/api/analyze-pdf'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: selectedFile.name,
          mimeType: 'application/pdf',
          base64Data,
          mode: engineMode,
        }),
      });

      setAnalysisSummary(data.summary || '');
      setParsedQuestions(Array.isArray(data.questions) ? data.questions : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์วิเคราะห์ PDF ได้');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-lg text-slate-900">
                นำเข้าและวิเคราะห์ไฟล์ข้อสอบ PDF (ข้อสอบจริง O-NET / คลังครู)
              </h3>
              <p className="text-xs text-slate-500">
                อัปโหลดไฟล์ข้อสอบ PDF เพื่อให้ระบบสกัดคำถาม ตัวเลือก เฉลย และจับคู่กับตัวชี้วัด O-NET ปี 2566–2568
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600"
            aria-label="ปิดหน้าต่าง"
          >
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              นำเข้าข้อสอบเข้าสู่ชุดข้อสอบใด
            </label>
            <select
              value={targetSetId}
              onChange={(e) => setTargetSetId(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-xs font-semibold bg-white text-slate-800"
            >
              {examSets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              โหมดการอ่านไฟล์ PDF
            </label>
            <div className="inline-flex w-full p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => {
                  setEngineMode('free');
                  setErrorMsg(null);
                }}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  engineMode === 'free'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                โหมดฟรี (อ่านข้อความ PDF)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEngineMode('ai');
                  setErrorMsg(null);
                }}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  engineMode === 'ai'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Gemini AI (รองรับภาพสแกน)
              </button>
            </div>
          </div>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilePick(e.dataTransfer.files?.[0]);
          }}
          className="border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-2xl p-6 text-center bg-slate-50/70 transition-colors"
        >
          <input
            id="pdf-upload-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => handleFilePick(e.target.files?.[0])}
            className="hidden"
          />
          {selectedFile ? (
            <div className="flex flex-col items-center gap-2">
              <FileText className="w-10 h-10 text-indigo-600" />
              <div className="text-sm font-bold text-slate-900">{selectedFile.name}</div>
              <div className="text-xs text-slate-500">
                ขนาด {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
              </div>
              <div className="flex items-center gap-2 mt-2">
                <label
                  htmlFor="pdf-upload-input"
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  เปลี่ยนไฟล์ PDF
                </label>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={handleAnalyze}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>กำลังวิเคราะห์ข้อสอบใน PDF...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>สกัดและวิเคราะห์ข้อสอบ</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <label htmlFor="pdf-upload-input" className="cursor-pointer flex flex-col items-center gap-2">
              <Upload className="w-9 h-9 text-slate-400" />
              <span className="text-sm font-bold text-slate-800">
                คลิกเพื่อเลือกไฟล์ข้อสอบ PDF หรือลากไฟล์มาวางที่นี่
              </span>
              <span className="text-xs text-slate-500">
                รองรับข้อสอบจริง O-NET และ Pre O-NET (.pdf ไม่เกิน 15 MB)
              </span>
            </label>
          )}
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
            {engineMode === 'ai' && (
              <button
                type="button"
                onClick={() => {
                  setEngineMode('free');
                  setErrorMsg(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0"
              >
                สลับไปโหมดฟรีทันที
              </button>
            )}
          </div>
        )}

        {analysisSummary && (
          <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>ผลการวิเคราะห์โครงสร้างข้อสอบจาก PDF</span>
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">{analysisSummary}</p>
          </div>
        )}

        {parsedQuestions.length > 0 && (
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
              ข้อสอบที่สกัดได้ ({parsedQuestions.length} ข้อ)
            </div>
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
              {parsedQuestions.map((q, idx) => (
                <div key={idx} className="p-3.5 text-xs space-y-1">
                  <div className="font-bold text-indigo-700">
                    {SUBJECT_NAMES[q.subject] || q.subject} • {q.standard}
                  </div>
                  <div className="font-semibold text-slate-900">
                    {idx + 1}. {q.question}
                  </div>
                  <div className="text-emerald-700">
                    เฉลย: {q.options[q.correctAnswer]}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100"
          >
            ปิด
          </button>
          {parsedQuestions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onImportQuestions(targetSetId, parsedQuestions);
                onClose();
              }}
              className="px-5 py-2 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700"
            >
              นำเข้าข้อสอบ {parsedQuestions.length} ข้อเข้าสู่คลัง
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
