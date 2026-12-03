import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Target,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  type CuratedExamJsonItem,
  filterAndAnalyzeExams,
  generateBlueprintQuestionsClient,
  getApiUrl,
  isStaticGitHubPagesHost,
  safeFetchJson,
} from '../utils/clientOnetEngine';

export interface StudioQuestionItem {
  subject: string;
  type: 'mc' | 'dnd' | 'dropdown';
  standard: string;
  difficultyTarget: string;
  sourceLabel?: string;
  question: string;
  options?: string[];
  correctAnswer?: number;
  pairs?: Array<{ id: string; left: string; right: string }>;
  template?: string;
  blanks?: Array<{ id: string; options: string[]; correct: string }>;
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
  blueprintStandards: BlueprintStandardRef[];
  onImportQuestions: (examSetId: string, items: StudioQuestionItem[]) => void;
}

const SUBJECT_OPTIONS = [
  { id: 'math', name: 'คณิตศาสตร์' },
  { id: 'sci', name: 'วิทยาศาสตร์' },
  { id: 'thai', name: 'ภาษาไทย' },
  { id: 'eng', name: 'ภาษาอังกฤษ' },
];

export function ExamSearchAndGeneratorTab({
  examSets,
  blueprintStandards,
  onImportQuestions,
}: ExamSearchAndGeneratorTabProps) {
  const [activeTool, setActiveTool] = useState<'search' | 'generate'>('search');
  const [engineMode, setEngineMode] = useState<'free' | 'ai'>('free');

  // Search & Analyze state (2566-2568 & Pre O-NET 2569)
  const [searchSubject, setSearchSubject] = useState('math');
  const [searchCategory, setSearchCategory] = useState<'all' | 'real_onet' | 'pre_onet'>('all');
  const [searchYear, setSearchYear] = useState('2566-2569');
  const [searchTopic, setSearchTopic] = useState('');
  const [searchCount, setSearchCount] = useState(4);
  const [searchTargetSetId, setSearchTargetSetId] = useState(
    examSets.find((s) => s.id === 'SET-PRE-2569')?.id || examSets[0]?.id || 'SET-REAL-2567'
  );
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchSummary, setSearchSummary] = useState('');
  const [searchTrends, setSearchTrends] = useState<string[]>([]);
  const [searchSources, setSearchSources] = useState<Array<{ title: string; uri: string }>>([]);
  const [searchedQuestions, setSearchedQuestions] = useState<StudioQuestionItem[]>([]);
  const [selectedSearchIdx, setSelectedSearchIdx] = useState<Record<number, boolean>>({});

  // Blueprint 2569 Generator state
  const [genSubject, setGenSubject] = useState('math');
  const subjectStandards = useMemo(
    () => blueprintStandards.filter((b) => b.subject === genSubject),
    [blueprintStandards, genSubject]
  );
  const [genStandard, setGenStandard] = useState(
    blueprintStandards.find((b) => b.subject === 'math')?.standard || ''
  );
  const [genType, setGenType] = useState<'mc' | 'dnd' | 'dropdown'>('mc');
  const [genDifficulty, setGenDifficulty] = useState<'ง่าย' | 'ปานกลาง' | 'ยาก'>('ปานกลาง');
  const [genCount, setGenCount] = useState(4);
  const [genTopicHint, setGenTopicHint] = useState('');
  const [genTargetSetId, setGenTargetSetId] = useState(
    examSets.find((s) => s.id === 'SET-PRE-2569')?.id || examSets[0]?.id || 'SET-BANK'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genBlueprintNote, setGenBlueprintNote] = useState('');
  const [generatedQuestions, setGeneratedQuestions] = useState<StudioQuestionItem[]>([]);
  const [selectedGenIdx, setSelectedGenIdx] = useState<Record<number, boolean>>({});

  const handleSubjectChangeForGen = (subId: string) => {
    setGenSubject(subId);
    const firstStd = blueprintStandards.find((b) => b.subject === subId)?.standard || '';
    setGenStandard(firstStd);
  };

  const handleSearchExams = async () => {
    setIsSearching(true);
    setSearchError(null);
    try {
      let data: {
        analysisSummary?: string;
        blueprintTrends?: string[];
        sources?: Array<{ title: string; uri: string }>;
        questions?: Array<Omit<StudioQuestionItem, 'type'>>;
      };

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
            'GitHub Pages เป็น Static Hosting ไม่สามารถรัน Express API (/api/search-onet-exams) ได้โดยตรง กรุณาเลือก "โหมดฟรี 100%" หรือนำ Backend (server.ts) ไป Deploy บน Render / Railway / Cloud Run แล้วตั้งค่า VITE_API_BASE_URL'
          );
        }
        data = await safeFetchJson<{
          analysisSummary?: string;
          blueprintTrends?: string[];
          sources?: Array<{ title: string; uri: string }>;
          questions?: Array<Omit<StudioQuestionItem, 'type'>>;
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
        ...q,
        type: 'mc',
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

  const handleGenerateBlueprintQuestions = async () => {
    setIsGenerating(true);
    setGenError(null);
    try {
      let data: {
        blueprintNote?: string;
        questions?: StudioQuestionItem[];
      };

      if (engineMode === 'free') {
        data = generateBlueprintQuestionsClient({
          subject: genSubject,
          standard: genStandard,
          questionType: genType,
          difficulty: genDifficulty,
          count: genCount,
          topicHint: genTopicHint,
        });
      } else {
        if (isStaticGitHubPagesHost()) {
          throw new Error(
            'GitHub Pages ไม่รองรับ Express API (/api/generate-blueprint-questions) กรุณาเลือก "โหมดฟรี 100%" หรือเชื่อมต่อ Backend ผ่าน VITE_API_BASE_URL'
          );
        }
        data = await safeFetchJson<{
          blueprintNote?: string;
          questions?: StudioQuestionItem[];
        }>(getApiUrl('/api/generate-blueprint-questions'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: genSubject,
            standard: genStandard,
            questionType: genType,
            difficulty: genDifficulty,
            count: genCount,
            topicHint: genTopicHint,
            mode: engineMode,
          }),
        });
      }

      setGenBlueprintNote(data.blueprintNote || '');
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
    onImportQuestions(searchTargetSetId, chosen);
  };

  const importSelectedGenerated = () => {
    const chosen = generatedQuestions.filter((_, idx) => selectedGenIdx[idx]);
    if (chosen.length === 0) return;
    onImportQuestions(genTargetSetId, chosen);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switch Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            <span>ศูนย์ค้นหา วิเคราะห์ข้อสอบ (2566–2569) และสร้างข้อสอบ Test Blueprint ปี 69</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            ค้นหาแนวข้อสอบจริง O-NET / Pre O-NET พร้อมแหล่งอ้างอิงจากเว็บ หรือสร้างข้อสอบใหม่ให้ตรงตาม O-NET Test Blueprint ปีการศึกษา 2569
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
              <span>ค้นหา & วิเคราะห์ (ปี 66–69)</span>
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
              <Target className="w-4 h-4" />
              <span>สร้างข้อสอบ Blueprint ปี 69</span>
            </button>
          </div>
        </div>
      </div>

      {/* PANEL 1: SEARCH & ANALYZE REAL / PRE O-NET (2566-2569) */}
      {activeTool === 'search' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">กลุ่มสาระวิชา</label>
                <select
                  value={searchSubject}
                  onChange={(e) => setSearchSubject(e.target.value)}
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
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ประเภทข้อสอบ</label>
                <select
                  value={searchCategory}
                  onChange={(e) =>
                    setSearchCategory(e.target.value as 'all' | 'real_onet' | 'pre_onet')
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                >
                  <option value="all">ทั้งหมด (ข้อสอบจริง + Pre O-NET)</option>
                  <option value="real_onet">เฉพาะข้อสอบจริง O-NET (สทศ.)</option>
                  <option value="pre_onet">เฉพาะข้อสอบ Pre O-NET</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ปีการศึกษา</label>
                <select
                  value={searchYear}
                  onChange={(e) => setSearchYear(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                >
                  <option value="2566-2569">ทั้งหมด (ปี 2566 – Pre O-NET 2569)</option>
                  <option value="2569">Pre O-NET ปี 2569</option>
                  <option value="2568">ปีการศึกษา 2568</option>
                  <option value="2567">ปีการศึกษา 2567</option>
                  <option value="2566">ปีการศึกษา 2566</option>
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
                  placeholder="ระบุหัวข้อหรือตัวชี้วัดที่ต้องการค้นหาเพิ่ม (เช่น ฟังก์ชันกำลังสอง, วงจรไฟฟ้า, คำสมาส, If-Clause)..."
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
                    <span>ค้นหา & วิเคราะห์ข้อสอบ</span>
                  </>
                )}
              </button>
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
                  <span>บทวิเคราะห์แนวข้อสอบและโครงสร้าง Blueprint</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {searchSummary}
                </p>

                {searchTrends.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-extrabold text-indigo-700">
                      ตัวชี้วัดและจุดเน้นที่พบจากการวิเคราะห์:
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
                  <span>แหล่งอ้างอิงที่ค้นพบ ({searchSources.length})</span>
                </div>
                {searchSources.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    วิเคราะห์จากโครงสร้างมาตรฐาน Test Blueprint สทศ.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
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
                )}
              </div>
            </div>
          )}

          {searchedQuestions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    ข้อสอบที่ค้นพบและวิเคราะห์ ({searchedQuestions.length} ข้อ)
                  </h3>
                  <p className="text-xs text-slate-500">เลือกข้อสอบที่ต้องการเพื่อนำเข้าคลังข้อสอบของโรงเรียน</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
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
                      นำเข้าคลัง ({Object.values(selectedSearchIdx).filter(Boolean).length} ข้อ)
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
                          <span className="font-bold text-indigo-700">{q.standard}</span>
                          {q.sourceLabel && (
                            <span className="text-slate-500">• อ้างอิง: {q.sourceLabel}</span>
                          )}
                          <span className="text-slate-500">• ระดับ: {q.difficultyTarget}</span>
                        </div>
                        <p className="font-bold text-sm text-slate-900 whitespace-pre-line">
                          {idx + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                          {(q.options ?? []).map((opt, oIdx) => (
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

      {/* PANEL 2: GENERATE QUESTIONS REFERENCING O-NET TEST BLUEPRINT 2569 */}
      {activeTool === 'generate' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">กลุ่มสาระวิชา</label>
                <select
                  value={genSubject}
                  onChange={(e) => handleSubjectChangeForGen(e.target.value)}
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
                  มาตรฐานและตัวชี้วัด (O-NET Test Blueprint ปี 2569)
                </label>
                <select
                  value={genStandard}
                  onChange={(e) => setGenStandard(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                >
                  {subjectStandards.map((b) => (
                    <option key={b.id} value={b.standard}>
                      {b.standard} (น้ำหนัก {b.targetWeightPercent}%)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">รูปแบบข้อสอบ</label>
                <select
                  value={genType}
                  onChange={(e) => setGenType(e.target.value as 'mc' | 'dnd' | 'dropdown')}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                >
                  <option value="mc">ปรนัย 4 ตัวเลือก</option>
                  <option value="dnd">ลากวางจับคู่ (Drag & Drop)</option>
                  <option value="dropdown">เลือกเติมคำ (Dropdown)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ระดับความยาก</label>
                <select
                  value={genDifficulty}
                  onChange={(e) => setGenDifficulty(e.target.value as 'ง่าย' | 'ปานกลาง' | 'ยาก')}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                >
                  <option value="ง่าย">ระดับพื้นฐาน (ง่าย)</option>
                  <option value="ปานกลาง">ระดับมาตรฐาน O-NET (ปานกลาง)</option>
                  <option value="ยาก">ระดับคิดวิเคราะห์ขั้นสูง (ยาก)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">จำนวนข้อที่สร้าง</label>
                <select
                  value={genCount}
                  onChange={(e) => setGenCount(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                >
                  <option value={3}>3 ข้อ</option>
                  <option value={4}>4 ข้อ</option>
                  <option value={6}>6 ข้อ</option>
                  <option value={8}>8 ข้อ</option>
                </select>
              </div>

              <div className="sm:col-span-2 flex gap-3">
                <input
                  type="text"
                  value={genTopicHint}
                  onChange={(e) => setGenTopicHint(e.target.value)}
                  placeholder="บริบทเสริม (เช่น โจทย์ปัญหาในชีวิตประจำวัน, กราฟข้อมูล)..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleGenerateBlueprintQuestions}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>กำลังสร้างข้อสอบ...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>สร้างข้อสอบ Blueprint 69</span>
                    </>
                  )}
                </button>
              </div>
            </div>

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

          {genBlueprintNote && (
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-900">
              <strong>ความสอดคล้องกับ O-NET Test Blueprint ปี 2569:</strong> {genBlueprintNote}
            </div>
          )}

          {generatedQuestions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    ข้อสอบที่สร้างตาม Blueprint ปี 2569 ({generatedQuestions.length} ข้อ)
                  </h3>
                  <p className="text-xs text-slate-500">ตรวจสอบความถูกต้องก่อนบันทึกลงชุดข้อสอบ</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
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
                      บันทึกลงคลัง ({Object.values(selectedGenIdx).filter(Boolean).length} ข้อ)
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
                          <span className="font-bold text-indigo-700">{q.standard}</span>
                          <span className="text-slate-500">• ระดับ: {q.difficultyTarget}</span>
                          <span className="text-slate-500">
                            •{' '}
                            {q.type === 'mc'
                              ? 'ปรนัย 4 ตัวเลือก'
                              : q.type === 'dnd'
                              ? 'ลากวางจับคู่'
                              : 'เลือกเติมคำ'}
                          </span>
                        </div>

                        <p className="font-bold text-sm text-slate-900 whitespace-pre-line">
                          {idx + 1}. {q.question}
                        </p>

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

                        {q.type === 'dnd' && q.pairs && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                            {q.pairs.map((p) => (
                              <div
                                key={p.id}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700"
                              >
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
                                • ช่อง {bIdx + 1}: <strong>{b.correct}</strong> (ตัวเลือก:{' '}
                                {b.options.join(', ')})
                              </div>
                            ))}
                          </div>
                        )}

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
