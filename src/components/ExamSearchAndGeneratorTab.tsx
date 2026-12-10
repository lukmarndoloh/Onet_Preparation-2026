import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Globe,
  Loader2,
  Lock,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  type CuratedExamJsonItem,
  filterAndAnalyzeExams,
  generateCustomOnet66to68Client,
  generateRealYearExamSetClient,
  getApiUrl,
  isStaticGitHubPagesHost,
  safeFetchJson,
} from '../utils/clientOnetEngine';
import {
  getNietsSourcesByYear,
  getOnetOfficialSpecForYear,
  getQuestionTypeLabel,
  NIETS_2567_OFFICIAL_PDF_SOURCES,
  NIETS_2568_OFFICIAL_PDF_SOURCES,
  ONET_66_68_OFFICIAL_CONTENT,
  PRACTICE_EXAM_DURATION_MINUTES,
  PRACTICE_EXAM_QUESTION_COUNT,
  type OnetQuestionType,
} from '../utils/onet2568Spec';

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

interface BlueprintStandardRef {
  id: string;
  subject: string;
  strand: string;
  standard: string;
  targetWeightPercent: number;
}

interface ExamSearchAndGeneratorTabProps {
  examSets: Array<{ id: string; title: string; category: string; year: string }>;
  blueprintStandards?: BlueprintStandardRef[];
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
  onImportQuestions,
}: ExamSearchAndGeneratorTabProps) {
  const [activeTool, setActiveTool] = useState<'search' | 'generate'>('search');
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

  // Create Mode state (Real Year 66-68 / Pre O-NET 69 OR Custom referencing 66-68 & Pre O-NET 69)
  const [createMode, setCreateMode] = useState<'real_year' | 'custom_66_68'>('real_year');
  const [genSubject, setGenSubject] = useState<'thai' | 'math' | 'sci' | 'eng'>('math');
  const [realYear, setRealYear] = useState<'2569' | '2568' | '2567' | '2566'>('2568');
  const [customRefYear, setCustomRefYear] = useState<'2566-2569' | '2569' | '2568' | '2567' | '2566'>('2566-2569');

  const allowedTopics = useMemo(
    () => ONET_66_68_OFFICIAL_CONTENT[genSubject],
    [genSubject]
  );
  const [genStandard, setGenStandard] = useState(
    ONET_66_68_OFFICIAL_CONTENT.math[0]?.standard || ''
  );
  const [genType, setGenType] = useState<OnetQuestionType | 'mixed_practice'>('mixed_practice');
  const [genDifficulty, setGenDifficulty] = useState<'ง่าย' | 'ปานกลาง' | 'ยาก'>('ปานกลาง');
  const genCount = PRACTICE_EXAM_QUESTION_COUNT; // ชุดละ 20 ข้อสำหรับข้อสอบที่ครูสร้าง (โหมดฝึกฝน)
  const [genTopicHint, setGenTopicHint] = useState('');
  const [genTargetSetId, setGenTargetSetId] = useState(
    examSets.find((s) => s.id === 'SET-REAL-2568')?.id ||
      examSets[0]?.id ||
      'SET-REAL-2568'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genNote, setGenNote] = useState('');
  const [genSourcePdf, setGenSourcePdf] = useState<{ title: string; uri: string } | null>(null);
  const [generatedQuestions, setGeneratedQuestions] = useState<StudioQuestionItem[]>([]);
  const [selectedGenIdx, setSelectedGenIdx] = useState<Record<number, boolean>>({});
  const [replaceOnGenImport, setReplaceOnGenImport] = useState(true);

  const activeRealSpec = useMemo(
    () => getOnetOfficialSpecForYear(realYear, genSubject),
    [realYear, genSubject]
  );
  const activeRealPdf = useMemo(
    () => getNietsSourcesByYear(realYear === '2567' ? '2567' : '2568', genSubject)[0],
    [realYear, genSubject]
  );

  const handleSubjectChangeForGen = (subId: 'thai' | 'math' | 'sci' | 'eng') => {
    setGenSubject(subId);
    const firstTopic = ONET_66_68_OFFICIAL_CONTENT[subId]?.[0]?.standard || '';
    setGenStandard(firstTopic);
    const spec = getOnetOfficialSpecForYear(realYear, subId);
    if (
      spec &&
      genType !== 'mixed_practice' &&
      genType !== 'dnd' &&
      genType !== 'dropdown' &&
      !spec.formats.some((f) => f.type === genType)
    ) {
      setGenType('mixed_practice');
    }
  };

  const handleRealYearChange = (yr: '2569' | '2568' | '2567' | '2566') => {
    setRealYear(yr);
    const matchingSet =
      yr === '2569'
        ? examSets.find((s) => s.id === 'SET-PRE-2569' || s.category === 'pre_onet')
        : examSets.find(
            (s) => s.id === `SET-REAL-${yr}` || (s.category === 'real_onet' && String(s.year) === yr)
          );
    if (matchingSet) {
      setGenTargetSetId(matchingSet.id);
    }
  };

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

  const handleGenerateQuestions = async () => {
    setIsGenerating(true);
    setGenError(null);
    try {
      let data: {
        note?: string;
        blueprintNote?: string;
        sourcePdf?: { title: string; uri: string };
        questions?: StudioQuestionItem[];
      };

      if (engineMode === 'free') {
        if (createMode === 'real_year') {
          data = generateRealYearExamSetClient({
            subject: genSubject,
            year: realYear,
            difficulty: genDifficulty,
          });
        } else {
          data = generateCustomOnet66to68Client({
            subject: genSubject,
            standard: genStandard,
            questionType: genType,
            difficulty: genDifficulty,
            count: genCount,
            topicHint: genTopicHint,
            referenceYear: customRefYear,
          });
        }
      } else {
        if (isStaticGitHubPagesHost()) {
          throw new Error(
            'GitHub Pages ไม่รองรับ Express API (/api/generate-onet-questions) กรุณาเลือก "โหมดฟรี 100%" หรือเชื่อมต่อ Backend ผ่าน VITE_API_BASE_URL'
          );
        }
        data = await safeFetchJson<{
          blueprintNote?: string;
          sourcePdf?: { title: string; uri: string };
          questions?: StudioQuestionItem[];
        }>(getApiUrl('/api/generate-onet-questions'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            createMode,
            subject: genSubject,
            year: realYear,
            standard: genStandard,
            questionType: genType,
            difficulty: genDifficulty,
            count: genCount,
            topicHint: genTopicHint,
            referenceYear: customRefYear,
            mode: engineMode,
          }),
        });
      }

      setGenNote(data.note || data.blueprintNote || '');
      setGenSourcePdf(data.sourcePdf || null);
      const qs = Array.isArray(data.questions) ? data.questions : [];
      setGeneratedQuestions(qs);
      const allSelected: Record<number, boolean> = {};
      qs.forEach((_, i) => {
        allSelected[i] = true;
      });
      setSelectedGenIdx(allSelected);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'ไม่สามารถสร้างข้อสอบได้');
    } finally {
      setIsGenerating(false);
    }
  };

  const importSelectedSearch = () => {
    const chosen = searchedQuestions.filter((_, idx) => selectedSearchIdx[idx]);
    if (chosen.length === 0) return;
    onImportQuestions(searchTargetSetId, chosen, {
      replaceSubject: replaceOnSearchImport,
      subject: searchSubject,
    });
  };

  const importSelectedGenerated = () => {
    const chosen = generatedQuestions.filter((_, idx) => selectedGenIdx[idx]);
    if (chosen.length === 0) return;
    onImportQuestions(genTargetSetId, chosen, {
      replaceSubject: replaceOnGenImport,
      subject: genSubject,
    });
  };

  const renderQuestionPreviewBody = (q: StudioQuestionItem) => (
    <>
      {q.type === 'mc' && q.options && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
          {q.options.map((opt, oIdx) => (
            <div
              key={oIdx}
              className={`px-3 py-1.5 rounded-lg border ${
                oIdx === q.correctAnswer
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {['ก', 'ข', 'ค', 'ง'][oIdx]}. {opt}
            </div>
          ))}
        </div>
      )}

      {q.type === 'numeric' && (
        <div className="px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 font-bold">
          คำตอบตัวเลขที่ถูกต้อง: <span className="font-mono">{q.numericAnswer}</span>
        </div>
      )}

      {q.type === 'true_false' && q.trueFalseItems && (
        <div className="space-y-1 text-xs">
          {q.trueFalseItems.map((tf) => (
            <div key={tf.id} className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 flex justify-between gap-2">
              <span>{tf.statement}</span>
              <strong className={tf.correct ? 'text-emerald-700 shrink-0' : 'text-rose-700 shrink-0'}>
                {tf.correct ? 'ถูก' : 'ผิด'}
              </strong>
            </div>
          ))}
        </div>
      )}

      {q.type === 'ordering' && q.orderItems && (
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1">
          {q.orderItems.map((step, sIdx) => (
            <div key={sIdx} className="text-slate-700">
              <strong>ลำดับ {sIdx + 1}:</strong> {step}
            </div>
          ))}
        </div>
      )}

      {q.type === 'complex_mc' && q.complexOptions && (
        <div className="space-y-1 text-xs">
          {q.complexOptions.map((opt, oIdx) => (
            <div
              key={opt.id}
              className={`px-3 py-1.5 rounded-lg border ${
                opt.isCorrect
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              ({oIdx + 1}) {opt.text} {opt.isCorrect ? '✓ ถูก' : ''}
            </div>
          ))}
        </div>
      )}

      {q.type === 'subjective_essay' && q.essayParts && (
        <div className="space-y-1.5 text-xs">
          {q.essayParts.map((part) => (
            <div key={part.id} className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
              <div className="font-bold text-amber-900">
                {part.label} ({part.maxScore} คะแนน)
              </div>
              <div className="text-slate-700 mt-0.5">{part.prompt}</div>
            </div>
          ))}
        </div>
      )}

      {q.type === 'dnd' && q.pairs && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
          {q.pairs.map((p) => (
            <div key={p.id} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700">
              {p.left} ➔ <strong>{p.right}</strong>
            </div>
          ))}
        </div>
      )}

      {q.type === 'dropdown' && (
        <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs space-y-1">
          <div className="text-slate-800">{q.template}</div>
          {(q.blanks ?? []).map((b, bIdx) => (
            <div key={b.id} className="text-emerald-700">
              • ช่อง {bIdx + 1}: <strong>{b.correct}</strong> (ตัวเลือก: {b.options.join(', ')})
            </div>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-indigo-600" />
            <span>ศูนย์ค้นหาและสร้างข้อสอบ O-NET (ปี 2566–2568 และ Pre O-NET ปี 2569)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            อ้างอิงมาตรฐาน/ตัวชี้วัดของการสอบจริง O-NET ปี 2566, 2567, 2568 และ Pre O-NET ปี 2569 • นำเข้าแล้วอัปเดตลงชุดข้อสอบนักเรียนทันที
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5 shrink-0">
          <div className="inline-flex p-1 rounded-xl bg-emerald-50 border border-emerald-200">
            <button
              type="button"
              onClick={() => {
                setEngineMode('free');
                setSearchError(null);
                setGenError(null);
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
                setGenError(null);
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

          <div className="inline-flex p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => setActiveTool('search')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeTool === 'search'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>ค้นหา &amp; วิเคราะห์ (66–68 / Pre 69)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('generate')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeTool === 'generate'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>สร้างข้อสอบ (ตามปีจริง / ครูสร้างเอง)</span>
            </button>
          </div>
        </div>
      </div>

      {/* PANEL 1: SEARCH & ANALYZE REAL O-NET EXAMS (2566–2568 & PRE O-NET 2569) */}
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
                  placeholder="ระบุหัวข้อหรือตัวชี้วัด O-NET ปี 66–68 (เช่น ฟังก์ชันกำลังสอง, ไฟฟ้า, คำสมาส, If-Clause)..."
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
                    onClick={importSelectedSearch}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      อัปเดตลงชุดสอบ ({Object.values(selectedSearchIdx).filter(Boolean).length} ข้อ)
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
                        {renderQuestionPreviewBody(q)}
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
        </div>
      )}

      {/* PANEL 2: CREATE QUESTIONS (STRICTLY REAL YEAR MODE OR CUSTOM O-NET 66–68 CONTENT) */}
      {activeTool === 'generate' && (
        <div className="space-y-5">
          {/* Sub-mode Switcher */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setCreateMode('real_year');
                setGenError(null);
                handleRealYearChange(realYear);
              }}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${
                createMode === 'real_year'
                  ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-sm text-slate-900">
                  1. โหมดข้อสอบจริง (ปี 66–68) และ Pre O-NET ปี 69
                </span>
                <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                สร้างข้อสอบครบชุดโดยยึดจำนวนข้อและรูปแบบตามข้อสอบจริงปี 2566, 2567, 2568 หรือ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน 66–68)
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setCreateMode('custom_66_68');
                setGenError(null);
                const practiceSet = examSets.find(
                  (s) => s.id === 'SET-TEACHER-PRACTICE' || s.category === 'practice'
                );
                if (practiceSet) {
                  setGenTargetSetId(practiceSet.id);
                }
              }}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${
                createMode === 'custom_66_68'
                  ? 'border-emerald-600 bg-emerald-50/70 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-sm text-slate-900">
                  2. โหมดครูสร้างชุดฝึกฝน (ชุดละ {PRACTICE_EXAM_QUESTION_COUNT} ข้อ • ไม่ใช่ข้อสอบจริง)
                </span>
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                ตั้งค่าสร้างชุดละ {PRACTICE_EXAM_QUESTION_COUNT} ข้ออัตโนมัติ (ปรนัย, Drag &amp; Drop, Dropdown) เพื่อให้นักเรียนเข้าทำในโหมดฝึกฝน {PRACTICE_EXAM_DURATION_MINUTES} นาที
              </p>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            {createMode === 'real_year' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      ปีการศึกษาข้อสอบจริง / Pre O-NET
                    </label>
                    <select
                      value={realYear}
                      onChange={(e) =>
                        handleRealYearChange(e.target.value as '2569' | '2568' | '2567' | '2566')
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                    >
                      <option value="2569">ข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน 66–68)</option>
                      <option value="2568">ข้อสอบจริง ปีการศึกษา 2568 (สทศ.)</option>
                      <option value="2567">ข้อสอบจริง ปีการศึกษา 2567 (สทศ.)</option>
                      <option value="2566">ข้อสอบจริง ปีการศึกษา 2566 (สทศ.)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">กลุ่มสาระวิชา</label>
                    <select
                      value={genSubject}
                      onChange={(e) =>
                        handleSubjectChangeForGen(e.target.value as 'thai' | 'math' | 'sci' | 'eng')
                      }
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
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      จำนวนข้อ (ล็อกตามโครงสร้าง{realYear === '2569' ? ' Pre O-NET 69' : `ปี ${realYear}`})
                    </label>
                    <div className="w-full px-3 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-sm font-extrabold text-indigo-900 flex items-center justify-between">
                      <span>{activeRealSpec?.totalQuestions || 0} ข้อ • 60 นาที</span>
                      <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
                    </div>
                  </div>
                </div>

                {activeRealSpec && (
                  <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-indigo-900">
                        {realYear === '2569'
                          ? `โครงสร้าง Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน 66–68) — วิชา${activeRealSpec.subjectName}`
                          : `โครงสร้างข้อสอบจริง O-NET ปี ${realYear} — วิชา${activeRealSpec.subjectName}`}
                      </span>
                      {activeRealPdf && (
                        <a
                          href={activeRealPdf.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-bold hover:bg-indigo-600 hover:text-white transition-colors"
                        >
                          <span>เปิด PDF สทศ. อ้างอิง ({activeRealPdf.fileName})</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-indigo-900 font-semibold">{activeRealSpec.summaryText}</p>
                    <div className="flex flex-wrap gap-2">
                      {activeRealSpec.formats.map((f) => (
                        <span
                          key={f.type}
                          className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] font-bold text-slate-700"
                        >
                          {f.shortLabel}: {f.count} ข้อ
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700">ระดับความยาก:</label>
                    <select
                      value={genDifficulty}
                      onChange={(e) => setGenDifficulty(e.target.value as 'ง่าย' | 'ปานกลาง' | 'ยาก')}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                    >
                      <option value="ง่าย">ระดับพื้นฐาน (ง่าย)</option>
                      <option value="ปานกลาง">ระดับมาตรฐาน O-NET (ปานกลาง)</option>
                      <option value="ยาก">ระดับคิดวิเคราะห์ (ยาก)</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={handleGenerateQuestions}
                    className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>กำลังสร้างชุดข้อสอบ...</span>
                      </>
                    ) : (
                      <>
                        <FileCheck2 className="w-4 h-4" />
                        <span>
                          สร้างชุด{realYear === '2569' ? ' Pre O-NET ปี 69' : `ข้อสอบจริงปี ${realYear}`} ({activeRealSpec?.totalQuestions || 0} ข้อ)
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">กลุ่มสาระวิชา</label>
                    <select
                      value={genSubject}
                      onChange={(e) =>
                        handleSubjectChangeForGen(e.target.value as 'thai' | 'math' | 'sci' | 'eng')
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                    >
                      {SUBJECT_OPTIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      เนื้อหาและตัวชี้วัด (เฉพาะเนื้อหา O-NET ปี 2566–2568)
                    </label>
                    <select
                      value={genStandard}
                      onChange={(e) => setGenStandard(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                    >
                      {allowedTopics.map((item) => (
                        <option key={item.standard} value={item.standard}>
                          {item.topic} [{item.years}]
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">รูปแบบข้อสอบ</label>
                    <select
                      value={genType}
                      onChange={(e) => setGenType(e.target.value as OnetQuestionType | 'mixed_practice')}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                    >
                      <option value="mixed_practice">ผสมผสานหลายรูปแบบ (ปรนัย + DnD + Dropdown)</option>
                      <option value="mc">ปรนัย 4 ตัวเลือก 1 คำตอบ</option>
                      <option value="dnd">ลากวางจับคู่ (Drag &amp; Drop)</option>
                      <option value="dropdown">เลือกเติมคำ (Dropdown)</option>
                      <option value="numeric">ระบายคำตอบที่เป็นตัวเลข (คณิต)</option>
                      <option value="true_false">ถูก-ผิด (คณิต)</option>
                      <option value="ordering">เรียงลำดับ (วิทย์ / อังกฤษ)</option>
                      <option value="complex_mc">ปรนัยเลือกตอบเชิงซ้อน (วิทย์/ไทย)</option>
                      <option value="subjective_essay">อัตนัย 2 ข้อย่อย 30 คะแนน (ไทย)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      ปีเนื้อหาอ้างอิง (66–68 / Pre 69)
                    </label>
                    <select
                      value={customRefYear}
                      onChange={(e) =>
                        setCustomRefYear(e.target.value as '2566-2569' | '2569' | '2568' | '2567' | '2566')
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                    >
                      <option value="2566-2569">รวมมาตรฐาน 66–68 + Pre 69</option>
                      <option value="2569">Pre O-NET ปี 2569 (อ้างอิง 66–68)</option>
                      <option value="2568">เฉพาะปี 2568</option>
                      <option value="2567">เฉพาะปี 2567</option>
                      <option value="2566">เฉพาะปี 2566</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">ระดับความยาก</label>
                    <select
                      value={genDifficulty}
                      onChange={(e) => setGenDifficulty(e.target.value as 'ง่าย' | 'ปานกลาง' | 'ยาก')}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                    >
                      <option value="ง่าย">ระดับพื้นฐาน (ง่าย)</option>
                      <option value="ปานกลาง">ระดับมาตรฐาน O-NET (ปานกลาง)</option>
                      <option value="ยาก">ระดับคิดวิเคราะห์ (ยาก)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      จำนวนข้อที่สร้าง (ชุดฝึกฝนครู)
                    </label>
                    <div className="w-full px-3 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-sm font-extrabold text-emerald-900 flex items-center justify-between">
                      <span>ชุดละ {PRACTICE_EXAM_QUESTION_COUNT} ข้อ • {PRACTICE_EXAM_DURATION_MINUTES} นาที</span>
                      <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={genTopicHint}
                      onChange={(e) => setGenTopicHint(e.target.value)}
                      placeholder="บริบทเสริม..."
                      className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={handleGenerateQuestions}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {isGenerating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      <span>สร้าง {PRACTICE_EXAM_QUESTION_COUNT} ข้อ</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {genError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{genError}</span>
                </div>
                {engineMode === 'ai' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEngineMode('free');
                      setGenError(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0"
                  >
                    สลับไปโหมดฟรีทันที
                  </button>
                )}
              </div>
            )}
          </div>

          {genNote && (
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-900 flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong>ข้อมูลอ้างอิงชุดข้อสอบ:</strong> {genNote}
              </div>
              {genSourcePdf && (
                <a
                  href={genSourcePdf.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-bold hover:bg-indigo-600 hover:text-white shrink-0"
                >
                  <span>ดู PDF สทศ.</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {generatedQuestions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    ข้อสอบที่สร้างตามมาตรฐาน O-NET 66–68 / Pre O-NET 69 ({generatedQuestions.length} ข้อ)
                  </h3>
                  <p className="text-xs text-slate-500">ตรวจสอบและอัปเดตลงชุดข้อสอบเพื่อให้นักเรียนเข้าทำสอบได้ทันที</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-50 px-2.5 py-2 rounded-xl border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceOnGenImport}
                      onChange={(e) => setReplaceOnGenImport(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>
                      {createMode === 'real_year'
                        ? 'อัปเดต/แทนที่ข้อสอบวิชานี้ตามจำนวนจริง'
                        : 'อัปเดต/แทนที่ชุดฝึกฝนวิชานี้ (20 ข้อ)'}
                    </span>
                  </label>
                  <select
                    value={genTargetSetId}
                    onChange={(e) => setGenTargetSetId(e.target.value)}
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
                    onClick={importSelectedGenerated}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      อัปเดตลงชุดสอบ ({Object.values(selectedGenIdx).filter(Boolean).length} ข้อ)
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {generatedQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl border transition-colors ${
                      selectedGenIdx[idx]
                        ? 'border-indigo-300 bg-indigo-50/20'
                        : 'border-slate-200 bg-slate-50/40 opacity-70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={!!selectedGenIdx[idx]}
                        onChange={(e) =>
                          setSelectedGenIdx((prev) => ({ ...prev, [idx]: e.target.checked }))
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
                        {renderQuestionPreviewBody(q)}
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
        </div>
      )}
    </div>
  );
}
