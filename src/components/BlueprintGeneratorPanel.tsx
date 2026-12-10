import {
  AlertCircle,
  ExternalLink,
  Eye,
  FileCheck2,
  Loader2,
  Lock,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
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
  ONET_66_68_OFFICIAL_CONTENT,
  PRACTICE_EXAM_DURATION_MINUTES,
  PRACTICE_EXAM_QUESTION_COUNT,
  type OnetQuestionType,
} from '../utils/onet2568Spec';
import type { StudioQuestionItem } from './ExamSearchAndGeneratorTab';

export interface BlueprintStandardRef {
  id: string;
  subject: string;
  strand: string;
  standard: string;
  targetWeightPercent: number;
}

interface BlueprintGeneratorPanelProps {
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

export function renderGeneratedQuestionPreviewBody(q: StudioQuestionItem) {
  return (
    <>
      {q.type === 'mc' && q.options && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
          {q.options.map((opt, oIdx) => {
            const labels = q.subject === 'eng' ? ['A', 'B', 'C', 'D', 'E'] : ['ก', 'ข', 'ค', 'ง', 'จ'];
            return (
              <div
                key={oIdx}
                className={`px-3 py-1.5 rounded-lg border ${
                  oIdx === q.correctAnswer
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {labels[oIdx] || oIdx + 1}. {opt}
              </div>
            );
          })}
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
            <div
              key={tf.id}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 flex justify-between gap-2"
            >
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
          <div className="text-slate-800 whitespace-pre-line">{q.template}</div>
          {(q.blanks ?? []).map((b, bIdx) => (
            <div key={b.id} className="text-emerald-700">
              • ช่อง {bIdx + 1}: <strong>{b.correct}</strong> (ตัวเลือก: {b.options.join(', ')})
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function BlueprintGeneratorPanel({
  examSets,
  blueprintStandards = [],
  onImportQuestions,
}: BlueprintGeneratorPanelProps) {
  const [engineMode, setEngineMode] = useState<'free' | 'ai'>('free');
  const [createMode, setCreateMode] = useState<'custom_66_68' | 'real_year'>('custom_66_68');
  const [genSubject, setGenSubject] = useState<'thai' | 'math' | 'sci' | 'eng'>('math');
  const [realYear, setRealYear] = useState<'2569' | '2568' | '2567' | '2566'>('2568');
  const [customRefYear, setCustomRefYear] = useState<'2566-2569' | '2569' | '2568' | '2567' | '2566'>('2566-2569');

  const allowedTopics = useMemo(() => ONET_66_68_OFFICIAL_CONTENT[genSubject], [genSubject]);
  const subjectBlueprintWeights = useMemo(
    () => blueprintStandards.filter((b) => b.subject === genSubject),
    [blueprintStandards, genSubject]
  );

  const [genStandard, setGenStandard] = useState(
    ONET_66_68_OFFICIAL_CONTENT.math[0]?.standard || ''
  );
  const [genType, setGenType] = useState<OnetQuestionType | 'mixed_practice'>('mixed_practice');
  const [genDifficulty, setGenDifficulty] = useState<'ง่าย' | 'ปานกลาง' | 'ยาก'>('ปานกลาง');
  const genCount = PRACTICE_EXAM_QUESTION_COUNT;
  const [genTopicHint, setGenTopicHint] = useState('');
  const [genTargetSetId, setGenTargetSetId] = useState(
    examSets.find((s) => s.id === 'SET-TEACHER-PRACTICE' || s.category === 'practice')?.id ||
      examSets[0]?.id ||
      'SET-TEACHER-PRACTICE'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genNote, setGenNote] = useState('');
  const [genSourcePdf, setGenSourcePdf] = useState<{ title: string; uri: string } | null>(null);
  const [generatedQuestions, setGeneratedQuestions] = useState<StudioQuestionItem[]>([]);
  const [selectedGenIdx, setSelectedGenIdx] = useState<Record<number, boolean>>({});
  const [replaceOnGenImport, setReplaceOnGenImport] = useState(true);
  const [showSendPreview, setShowSendPreview] = useState(false);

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

  const chosenGeneratedQuestions = useMemo(
    () => generatedQuestions.filter((_, idx) => selectedGenIdx[idx]),
    [generatedQuestions, selectedGenIdx]
  );

  const importSelectedGenerated = () => {
    if (chosenGeneratedQuestions.length === 0) return;
    onImportQuestions(genTargetSetId, chosenGeneratedQuestions, {
      replaceSubject: replaceOnGenImport,
      subject: genSubject,
    });
    setShowSendPreview(false);
  };

  return (
    <div className="space-y-5">
      {/* Header & Engine Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-600" />
            <span>สร้างข้อสอบตาม TEST Blueprint (ระบบสร้าง)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            สร้างข้อสอบอ้างอิงมาตรฐาน/ตัวชี้วัด TEST Blueprint เข้าคลังแนวข้อสอบสำหรับฝึกฝน (ชุดละ {PRACTICE_EXAM_QUESTION_COUNT} ข้อ) หรือสร้างชุดจำลองรายปี
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-emerald-50 border border-emerald-200 shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => {
              setEngineMode('free');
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
      </div>

      {/* Sub-mode Switcher */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
              1. สร้างข้อสอบอ้างอิง TEST Blueprint (ระบบสร้าง • ชุดฝึกฝน {PRACTICE_EXAM_QUESTION_COUNT} ข้อ)
            </span>
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            ระบบสร้างข้อสอบอ้างอิงมาตรฐาน/ตัวชี้วัด TEST Blueprint (ชุดละ {PRACTICE_EXAM_QUESTION_COUNT} ข้อ) เข้าเมนู &ldquo;ฝึกทำข้อสอบจากแนวข้อสอบ&rdquo; ของนักเรียน
          </p>
        </button>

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
              2. สร้างชุดจำลองโครงสร้างรายปี (ปี 66–68 / Pre O-NET 69)
            </span>
            <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            ให้ระบบสร้างข้อสอบอ้างอิงมาตรฐานตามจำนวนข้อของแต่ละปี (สำหรับเติมคลังฝึกฝนหรือเติมชุดข้อสอบรายปี)
          </p>
        </button>
      </div>

      {createMode === 'custom_66_68' && subjectBlueprintWeights.length > 0 && (
        <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-extrabold text-emerald-900">
            สัดส่วน TEST Blueprint มาตรฐาน O-NET (คลิกเลือกตัวชี้วัดเพื่อสร้างข้อสอบ):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {subjectBlueprintWeights.map((bp) => {
              const isActiveStd =
                genStandard.includes(bp.standard.split('(')[0].trim()) ||
                bp.standard.includes(genStandard.split('(')[0].trim());
              return (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => setGenStandard(bp.standard)}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                    isActiveStd
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-emerald-200 hover:border-emerald-400'
                  }`}
                >
                  {bp.standard} ({bp.targetWeightPercent}%)
                </button>
              );
            })}
          </div>
        </div>
      )}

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
                  <span>
                    {activeRealSpec?.totalQuestions || 0} ข้อ • {activeRealSpec?.durationMinutes || 60} นาที
                  </span>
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
                  เนื้อหาและตัวชี้วัด (O-NET / TEST Blueprint)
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
                ข้อสอบที่สร้างตาม TEST Blueprint ({generatedQuestions.length} ข้อ)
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
                    : 'อัปเดต/แทนที่ชุดแนวข้อสอบฝึกฝนวิชานี้ (20 ข้อ)'}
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
                disabled={chosenGeneratedQuestions.length === 0}
                onClick={() => setShowSendPreview(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Eye className="w-4 h-4" />
                <span>
                  แสดง Preview ก่อนส่งไปยังฐานข้อมูลข้อสอบ ({chosenGeneratedQuestions.length} ข้อ)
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

      {showSendPreview && chosenGeneratedQuestions.length > 0 && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-gradient-to-r from-indigo-700 to-emerald-700 text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-lg font-extrabold flex items-center gap-2">
                  <Eye className="w-5 h-5 text-amber-300" />
                  <span>Preview ข้อสอบก่อนส่งไปยังฐานข้อมูลข้อสอบ</span>
                </h3>
                <p className="text-xs text-indigo-100 mt-0.5">
                  ชุดเป้าหมาย: {examSets.find((s) => s.id === genTargetSetId)?.title || genTargetSetId} • วิชา
                  {SUBJECT_OPTIONS.find((s) => s.id === genSubject)?.name || genSubject} • จำนวน{' '}
                  {chosenGeneratedQuestions.length} ข้อ ({replaceOnGenImport ? 'แทนที่ข้อเดิมในวิชานี้' : 'เพิ่มต่อท้ายชุดเดิม'})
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
              {chosenGeneratedQuestions.map((q, idx) => (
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
                กลับไปแก้ไขรายการ
              </button>
              <button
                type="button"
                onClick={importSelectedGenerated}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-md"
              >
                <Send className="w-4 h-4" />
                <span>ยืนยันส่งเข้าฐานข้อมูลและเชื่อมเมนูนักเรียน ({chosenGeneratedQuestions.length} ข้อ)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
