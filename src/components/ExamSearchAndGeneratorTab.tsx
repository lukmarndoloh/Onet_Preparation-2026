import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileCheck2,
  Globe,
  Loader2,
  Lock,
  Search,
  Send,
  Target,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import {
  type CuratedExamJsonItem,
  filterAndAnalyzeExams,
  getApiUrl,
  isStaticGitHubPagesHost,
  safeFetchJson,
} from '../utils/clientOnetEngine';
import {
  getQuestionTypeLabel,
  NIETS_2567_OFFICIAL_PDF_SOURCES,
  NIETS_2568_OFFICIAL_PDF_SOURCES,
  type OnetQuestionType,
} from '../utils/onet2568Spec';
import { renderGeneratedQuestionPreviewBody } from './BlueprintGeneratorPanel';

export interface StudioQuestionItem {
  subject: string;
  type: OnetQuestionType;
  standard: string;
  difficultyTarget: string;
  sourceLabel?: string;
  itemNumber?: number;
  maxScore?: number;
  question: string;
  options?: string[];
  correctAnswer?: number;
  pairs?: Array<{ id: string; left: string; right: string }>;
  template?: string;
  blanks?: Array<{ id: string; options: string[]; correct: string }>;
  numericAnswer?: string;
  numericTolerance?: number;
  trueFalseItems?: Array<{ id: string; statement: string; correct: boolean }>;
  orderItems?: string[];
  complexOptions?: Array<{ id: string; text: string; isCorrect: boolean }>;
  essayParts?: Array<{
    id: string;
    label: string;
    prompt: string;
    maxScore: number;
    rubricKeywords: string[];
    sampleGuideline: string;
  }>;
  explanation: string;
}

interface ExamSearchAndGeneratorTabProps {
  examSets: Array<{ id: string; title: string; category: string; year: string }>;
  blueprintAnalysisNode?: React.ReactNode;
  onImportQuestions: (
    examSetId: string,
    items: StudioQuestionItem[],
    options?: { replaceSubject?: boolean; subject?: string }
  ) => void;
}

const SUBJECT_OPTIONS: Array<{ id: 'thai' | 'math' | 'sci' | 'eng'; name: string }> = [
  { id: 'thai', name: 'ภาษาไทย' },
  { id: 'math', name: 'คณิตศาสตร์' },
  { id: 'sci', name: 'วิทยาศาสตร์' },
  { id: 'eng', name: 'ภาษาอังกฤษ' },
];

export function ExamSearchAndGeneratorTab({
  examSets,
  blueprintAnalysisNode,
  onImportQuestions,
}: ExamSearchAndGeneratorTabProps) {
  const [activeTool, setActiveTool] = useState<'blueprint' | 'search'>('blueprint');
  const [engineMode, setEngineMode] = useState<'free' | 'ai'>('free');

  // Search & Analyze state (O-NET 2566–2568 + Pre O-NET 2569)
  const [searchSubject, setSearchSubject] = useState<'thai' | 'math' | 'sci' | 'eng'>('math');
  const [searchYear, setSearchYear] = useState<'2566-2569' | '2569' | '2568' | '2567' | '2566'>('2566-2569');
  const [searchTopic, setSearchTopic] = useState('');
  const [searchCount, setSearchCount] = useState(4);
  const [searchTargetSetId, setSearchTargetSetId] = useState(
    examSets.find((s) => s.id === 'SET-REAL-2568')?.id ||
      examSets.find((s) => s.category === 'real_onet')?.id ||
      examSets[0]?.id ||
      'SET-REAL-2568'
  );
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchSummary, setSearchSummary] = useState('');
  const [searchTrends, setSearchTrends] = useState<string[]>([]);
  const [searchSources, setSearchSources] = useState<Array<{ title: string; uri: string }>>([]);
  const [searchedQuestions, setSearchedQuestions] = useState<StudioQuestionItem[]>([]);
  const [selectedSearchIdx, setSelectedSearchIdx] = useState<Record<number, boolean>>({});
  const [replaceOnSearchImport, setReplaceOnSearchImport] = useState(false);
  const [showSendPreview, setShowSendPreview] = useState(false);

  const handleSearchExams = async () => {
    setIsSearching(true);
    setSearchError(null);
    try {
      let data: {
        analysisSummary?: string;
        blueprintTrends?: string[];
        sources?: Array<{ title: string; uri: string }>;
        questions?: Array<Partial<StudioQuestionItem>>;
      };

      const searchCategory =
        searchYear === '2569' ? 'pre_onet' : searchYear === '2566-2569' ? 'all' : 'real_onet';

      if (engineMode === 'free') {
        const basePath = (import.meta.env.BASE_URL || '/Onet_Preparation-2026/').replace(/\/?$/, '/');
        const examJsonUrl = `${basePath}data/onet-exams.json`;
        const bank = await safeFetchJson<CuratedExamJsonItem[]>(examJsonUrl);
        data = filterAndAnalyzeExams(bank, {
          subject: searchSubject,
          examCategory: searchCategory,
          year: searchYear,
          topic: searchTopic,
          count: searchCount,
        });
      } else {
        if (isStaticGitHubPagesHost()) {
          throw new Error(
            'GitHub Pages เป็น Static Hosting ไม่สามารถรัน Express API (/api/search-onet-exams) ได้โดยตรง กรุณาเลือก "โหมดฟรี 100%" หรือเชื่อมต่อ Backend ผ่าน VITE_API_BASE_URL'
          );
        }
        data = await safeFetchJson<{
          analysisSummary?: string;
          blueprintTrends?: string[];
          sources?: Array<{ title: string; uri: string }>;
          questions?: Array<Partial<StudioQuestionItem>>;
        }>(getApiUrl('/api/search-onet-exams'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: searchSubject,
            examCategory: searchCategory,
            year: searchYear,
            topic: searchTopic,
            count: searchCount,
            mode: engineMode,
          }),
        });
      }

      setSearchSummary(data.analysisSummary || '');
      setSearchTrends(Array.isArray(data.blueprintTrends) ? data.blueprintTrends : []);
      setSearchSources(Array.isArray(data.sources) ? data.sources : []);
      const qs: StudioQuestionItem[] = (data.questions ?? []).map((q) => ({
        subject: q.subject || searchSubject,
        type: (q.type as OnetQuestionType) || 'mc',
        standard: q.standard || 'มาตรฐาน O-NET ม.3',
        difficultyTarget: q.difficultyTarget || 'ปานกลาง',
        sourceLabel: q.sourceLabel,
        itemNumber: q.itemNumber,
        maxScore: q.maxScore,
        question: q.question || '',
        options: q.options,
        correctAnswer: q.correctAnswer,
        pairs: q.pairs,
        template: q.template,
        blanks: q.blanks,
        numericAnswer: q.numericAnswer,
        numericTolerance: q.numericTolerance,
        trueFalseItems: q.trueFalseItems,
        orderItems: q.orderItems,
        complexOptions: q.complexOptions,
        essayParts: q.essayParts,
        explanation: q.explanation || '',
      }));
      setSearchedQuestions(qs);
      const allSelected: Record<number, boolean> = {};
      qs.forEach((_, i) => {
        allSelected[i] = true;
      });
      setSelectedSearchIdx(allSelected);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'ไม่สามารถค้นหาข้อมูลข้อสอบได้');
    } finally {
      setIsSearching(false);
    }
  };

  const chosenSearchedQuestions = searchedQuestions.filter((_, idx) => selectedSearchIdx[idx]);

  const importSelectedSearch = () => {
    if (chosenSearchedQuestions.length === 0) return;
    onImportQuestions(searchTargetSetId, chosenSearchedQuestions, {
      replaceSubject: replaceOnSearchImport,
      subject: searchSubject,
    });
    setShowSendPreview(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-indigo-600" />
              <span>คลังข้อสอบ &amp; วิเคราะห์ตัวชี้วัด O-NET</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              วิเคราะห์สัดส่วนตัวชี้วัด ค่าความยากง่าย และค้นหาเทียบข้อสอบจริง สทศ. (ส่วนการสร้างข้อสอบตาม TEST Blueprint อยู่ในเมนู &ldquo;การจัดการข้อสอบ ONET&rdquo;)
            </p>
          </div>

          {activeTool === 'search' && (
            <div className="inline-flex p-1 rounded-xl bg-emerald-50 border border-emerald-200 shrink-0 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => {
                  setEngineMode('free');
                  setSearchError(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  engineMode === 'free'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-800 hover:bg-emerald-100/70'
                }`}
              >
                โหมดฟรี 100% (ไม่ใช้ Billing)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEngineMode('ai');
                  setSearchError(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  engineMode === 'ai'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                โหมด Gemini AI
              </button>
            </div>
          )}
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 gap-1 self-start">
          <button
            type="button"
            onClick={() => setActiveTool('blueprint')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition-all whitespace-nowrap ${
              activeTool === 'blueprint'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Target className="w-4 h-4" />
            <span>วิเคราะห์ตัวชี้วัด O-NET (66–68)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTool('search')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition-all whitespace-nowrap ${
              activeTool === 'search'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>ค้นหา &amp; เทียบข้อสอบจริง สทศ. (66–68 / Pre 69)</span>
          </button>
        </div>
      </div>

      {/* PANEL 0: BLUEPRINT ANALYSIS VIEW */}
      {activeTool === 'blueprint' && blueprintAnalysisNode}

      {/* PANEL 1: SEARCH & ANALYZE REAL O-NET EXAMS */}
      {activeTool === 'search' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">กลุ่มสาระวิชา</label>
                <select
                  value={searchSubject}
                  onChange={(e) => setSearchSubject(e.target.value as 'thai' | 'math' | 'sci' | 'eng')}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                >
                  {SUBJECT_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">มาตรฐานอ้างอิง</label>
                <div className="w-full px-3 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-xs font-extrabold text-indigo-800 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>มาตรฐาน O-NET 66–68 &amp; Pre 69</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ปีการศึกษา / ประเภท</label>
                <select
                  value={searchYear}
                  onChange={(e) => {
                    const yr = e.target.value as '2566-2569' | '2569' | '2568' | '2567' | '2566';
                    setSearchYear(yr);
                    if (yr === '2569') {
                      const preSet = examSets.find((s) => s.id === 'SET-PRE-2569' || s.category === 'pre_onet');
                      if (preSet) setSearchTargetSetId(preSet.id);
                    } else if (yr !== '2566-2569') {
                      const matchedSet = examSets.find(
                        (s) => s.id === `SET-REAL-${yr}` || (s.category === 'real_onet' && String(s.year) === yr)
                      );
                      if (matchedSet) setSearchTargetSetId(matchedSet.id);
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                >
                  <option value="2566-2569">ทั้งหมด (ปี 2566–2568 + Pre O-NET 69)</option>
                  <option value="2569">ข้อสอบ Pre O-NET ปี 2569 (อ้างอิง 66–68)</option>
                  <option value="2568">ข้อสอบจริง ปีการศึกษา 2568 (PDF สทศ.)</option>
                  <option value="2567">ข้อสอบจริง ปีการศึกษา 2567 (PDF สทศ.)</option>
                  <option value="2566">ข้อสอบจริง ปีการศึกษา 2566</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">จำนวนข้อตัวอย่าง</label>
                <select
                  value={searchCount}
                  onChange={(e) => setSearchCount(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                >
                  <option value={3}>3 ข้อ</option>
                  <option value={4}>4 ข้อ</option>
                  <option value={6}>6 ข้อ</option>
                  <option value={8}>8 ข้อ</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchTopic}
                  onChange={(e) => setSearchTopic(e.target.value)}
                  placeholder="ระบุหัวข้อหรือตัวชี้วัด O-NET (เช่น ฟังก์ชันกำลังสอง, ไฟฟ้า, คำสมาส, If-Clause)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <button
                type="button"
                disabled={isSearching}
                onClick={handleSearchExams}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังค้นหาและวิเคราะห์...</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-4 h-4" />
                    <span>ค้นหา &amp; วิเคราะห์ข้อสอบจริง</span>
                  </>
                )}
              </button>
            </div>

            {/* Official NIETS PDF Reference Box (Year 2568 & Year 2567) */}
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-indigo-900">
                  เอกสารข้อสอบจริง O-NET ม.3 อย่างเป็นทางการจาก สทศ. (ปีการศึกษา 2567 และ 2568)
                </div>
                <span className="text-[11px] font-bold text-indigo-700">
                  คลิกเปิดดูไฟล์ PDF ต้นฉบับเพื่อเทียบข้อสอบรายข้อ
                </span>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-extrabold text-slate-700">
                  ปีการศึกษา 2568 (สอบล่าสุด):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {NIETS_2568_OFFICIAL_PDF_SOURCES.map((pdf) => {
                    const isCurrent =
                      pdf.subject === searchSubject &&
                      (searchYear === '2568' || searchYear === '2569' || searchYear === '2566-2569');
                    return (
                      <a
                        key={pdf.fileName}
                        href={pdf.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                          isCurrent
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white text-slate-700 border-indigo-200 hover:border-indigo-400 hover:text-indigo-700'
                        }`}
                      >
                        <span className="truncate">
                          {pdf.subjectName} ({pdf.fileName})
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-1 border-t border-indigo-200/70">
                <div className="text-[11px] font-extrabold text-slate-700">
                  ปีการศึกษา 2567:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {NIETS_2567_OFFICIAL_PDF_SOURCES.map((pdf) => {
                    const isCurrent =
                      pdf.subject === searchSubject &&
                      (searchYear === '2567' || searchYear === '2566-2569');
                    return (
                      <a
                        key={pdf.fileName}
                        href={pdf.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                          isCurrent
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white text-slate-700 border-indigo-200 hover:border-indigo-400 hover:text-indigo-700'
                        }`}
                      >
                        <span className="truncate">
                          {pdf.subjectName} ({pdf.fileName})
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>

            {searchError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{searchError}</span>
                </div>
                {engineMode === 'ai' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEngineMode('free');
                      setSearchError(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0"
                  >
                    สลับไปโหมดฟรีทันที
                  </button>
                )}
              </div>
            )}
          </div>

          {searchSummary && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <BookOpen className="w-5 h-5 text-indigo-600" />
                  <span>บทวิเคราะห์ข้อสอบจริง O-NET (อ้างอิง สทศ. ปี 2566–2568)</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {searchSummary}
                </p>

                {searchTrends.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-extrabold text-indigo-700">
                      โครงสร้างและจุดเน้นจากเอกสารข้อสอบจริง สทศ.:
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {searchTrends.map((trend, i) => (
                        <li key={i} className="flex items-start gap-2 bg-slate-50 p-2.5 rounded-xl">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{trend}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
                <div className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-indigo-600" />
                  <span>เอกสารต้นฉบับ สทศ. ({searchSources.length})</span>
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {searchSources.map((src, i) => (
                    <a
                      key={i}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start justify-between gap-2 p-2.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-xs transition-colors"
                    >
                      <span className="font-semibold text-indigo-700 line-clamp-2">{src.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}

          {searchedQuestions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    ตัวอย่างข้อสอบจริง O-NET ที่ค้นพบ ({searchedQuestions.length} ข้อ)
                  </h3>
                  <p className="text-xs text-slate-500">เลือกข้อสอบที่ต้องการเพื่อนำเข้าคลังข้อสอบของโรงเรียน</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-50 px-2.5 py-2 rounded-xl border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceOnSearchImport}
                      onChange={(e) => setReplaceOnSearchImport(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>แทนที่วิชานี้ในชุดที่เลือก</span>
                  </label>
                  <select
                    value={searchTargetSetId}
                    onChange={(e) => setSearchTargetSetId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    {examSets.map((s) => (
                      <option key={s.id} value={s.id}>
                        ลงชุด: {s.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={chosenSearchedQuestions.length === 0}
                    onClick={() => setShowSendPreview(true)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Eye className="w-4 h-4" />
                    <span>
                      แสดง Preview ก่อนส่งไปยังคลังข้อสอบ ({chosenSearchedQuestions.length} ข้อ)
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {searchedQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl border transition-colors ${
                      selectedSearchIdx[idx]
                        ? 'border-indigo-300 bg-indigo-50/20'
                        : 'border-slate-200 bg-slate-50/40 opacity-70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={!!selectedSearchIdx[idx]}
                        onChange={(e) =>
                          setSelectedSearchIdx((prev) => ({ ...prev, [idx]: e.target.checked }))
                        }
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <div className="flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 font-extrabold">
                            {getQuestionTypeLabel(q.type, true)}
                          </span>
                          <span className="font-bold text-indigo-700">{q.standard}</span>
                          {q.sourceLabel && (
                            <span className="text-slate-500">• อ้างอิง: {q.sourceLabel}</span>
                          )}
                          <span className="text-slate-500">• ระดับ: {q.difficultyTarget}</span>
                        </div>
                        <p className="font-bold text-sm text-slate-900 whitespace-pre-line">
                          {idx + 1}. {q.question}
                        </p>
                        {renderGeneratedQuestionPreviewBody(q)}
                        <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl">
                          <strong>เฉลยละเอียด:</strong> {q.explanation}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {showSendPreview && chosenSearchedQuestions.length > 0 && (
            <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
                <div className="px-6 py-4 bg-gradient-to-r from-indigo-700 to-violet-700 text-white flex items-center justify-between gap-3 shrink-0">
                  <div>
                    <h3 className="text-lg font-extrabold flex items-center gap-2">
                      <Eye className="w-5 h-5 text-amber-300" />
                      <span>Preview ข้อสอบก่อนส่งไปยังคลังข้อสอบ</span>
                    </h3>
                    <p className="text-xs text-indigo-100 mt-0.5">
                      ชุดเป้าหมาย: {examSets.find((s) => s.id === searchTargetSetId)?.title || searchTargetSetId} • วิชา
                      {SUBJECT_OPTIONS.find((s) => s.id === searchSubject)?.name || searchSubject} • จำนวน{' '}
                      {chosenSearchedQuestions.length} ข้อ
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSendPreview(false)}
                    className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-slate-50">
                  {chosenSearchedQuestions.map((q, idx) => (
                    <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-2.5 shadow-xs">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white font-extrabold">
                          ข้อที่ {idx + 1}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold">
                          {getQuestionTypeLabel(q.type, true)}
                        </span>
                        <span className="font-bold text-indigo-700">{q.standard}</span>
                        <span className="text-slate-500">• ระดับ: {q.difficultyTarget}</span>
                      </div>
                      <p className="font-bold text-sm text-slate-900 whitespace-pre-line">{q.question}</p>
                      {renderGeneratedQuestionPreviewBody(q)}
                      {q.explanation && (
                        <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200/70">
                          <strong>เฉลยละเอียด:</strong> {q.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowSendPreview(false)}
                    className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold"
                  >
                    กลับไปเลือกรายการ
                  </button>
                  <button
                    type="button"
                    onClick={importSelectedSearch}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-md"
                  >
                    <Send className="w-4 h-4" />
                    <span>ยืนยันส่งข้อสอบไปยังคลังข้อสอบ ({chosenSearchedQuestions.length} ข้อ)</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
