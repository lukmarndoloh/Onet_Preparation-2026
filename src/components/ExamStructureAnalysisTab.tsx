import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Filter,
  Search,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getQuestionTypeLabel, type OnetQuestionData } from '../utils/onet2568Spec';

export interface AnalysisExamSet {
  id: string;
  category: string;
  year: string;
  subject?: string;
  title: string;
  description?: string;
  hiddenFromStudent?: boolean;
}

export interface AnalysisStudent {
  id: string;
  studentCode: string;
  name: string;
  classroom: string;
  number?: number;
}

export interface AnalysisExamResultDetail {
  questionId: string;
  instanceId?: string;
  isCorrect: boolean;
  earnedPoints?: number;
  maxPoints?: number;
  userAnswer?: unknown;
}

export interface AnalysisExamResult {
  id: string;
  studentId: string;
  subject: string;
  examSetId: string;
  date: string;
  score: number;
  total: number;
  percentage: number;
  timeSpentSec: number;
  details: AnalysisExamResultDetail[];
  examSnapshot?: OnetQuestionData[];
}

export interface AnalysisSubjectMeta {
  id: string;
  name: string;
  code: string;
  icon: string;
  lightBg: string;
  textClass: string;
}

export interface AnalysisBlueprintStandard {
  id: string;
  subject: string;
  strand: string;
  standard: string;
  targetWeightPercent: number;
}

interface ExamStructureAnalysisTabProps {
  results: AnalysisExamResult[];
  students: AnalysisStudent[];
  questions: OnetQuestionData[];
  examSets: AnalysisExamSet[];
  subjects: AnalysisSubjectMeta[];
  blueprintStandards: AnalysisBlueprintStandard[];
}

function matchesBlueprintStandard(
  q: Pick<OnetQuestionData, 'standard' | 'sectionTitle' | 'subject'>,
  bp: AnalysisBlueprintStandard
): boolean {
  const stdText = String(q.standard || '').trim();
  const secText = String(q.sectionTitle || '').trim();
  const stdPrefix = bp.standard.split('(')[0].trim();

  if (stdText && (stdText.includes(stdPrefix) || bp.standard.includes(stdText.split('(')[0].trim()))) {
    return true;
  }

  // Handle O-NET English 2568 section-based standards cleanly
  if (q.subject === 'eng') {
    const combined = `${stdText} ${secText}`.toLowerCase();
    if (bp.id === 'BP-E1' && combined.includes('reading')) return true;
    if (bp.id === 'BP-E2' && (combined.includes('listening') || combined.includes('speaking'))) return true;
    if (bp.id === 'BP-E3' && combined.includes('writing')) return true;
  }

  return false;
}

function getShortRadarAxisLabel(standard: string): string {
  const code = standard.split('(')[0].trim();
  const parenMatch = standard.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1]) {
    const detail = parenMatch[1].trim();
    const shortDetail = detail.length > 18 ? `${detail.slice(0, 17)}…` : detail;
    return `${code} · ${shortDetail}`;
  }
  return code;
}

export function ExamStructureAnalysisTab({
  results,
  students,
  questions,
  examSets,
  subjects,
  blueprintStandards,
}: ExamStructureAnalysisTabProps) {
  const [subjectFilter, setSubjectFilter] = useState<string>('math');
  const [examSetFilter, setExamSetFilter] = useState<string>('all');
  const [classroomFilter, setClassroomFilter] = useState<string>('all');
  const [radarMode, setRadarMode] = useState<'standard' | 'subjects' | 'classrooms'>('standard');
  const [secondaryChartMode, setSecondaryChartMode] = useState<'format' | 'difficulty'>('format');
  const [difficultyStatusFilter, setDifficultyStatusFilter] = useState<
    'all' | 'appropriate' | 'too_hard' | 'too_easy' | 'no_data'
  >('all');
  const [itemSortBy, setItemSortBy] = useState<'order' | 'hardest' | 'easiest' | 'most_attempted'>('order');
  const [itemSearch, setItemSearch] = useState('');

  const studentMap = useMemo(() => {
    const m = new Map<string, AnalysisStudent>();
    students.forEach((st) => m.set(st.id, st));
    return m;
  }, [students]);

  const examSetMap = useMemo(() => {
    const m = new Map<string, AnalysisExamSet>();
    examSets.forEach((s) => m.set(s.id, s));
    return m;
  }, [examSets]);

  const classroomsList = useMemo(
    () => Array.from(new Set(students.map((s) => s.classroom).filter(Boolean))).sort(),
    [students]
  );

  const doesExamSetMatchFilter = (setId: string): boolean => {
    if (examSetFilter === 'all') return true;
    const setObj = examSetMap.get(setId);
    if (examSetFilter === 'cat:real_onet') return setObj?.category === 'real_onet';
    if (examSetFilter === 'cat:pre_onet') return setObj?.category === 'pre_onet';
    if (examSetFilter === 'cat:practice') {
      return setId === 'SET-TEACHER-PRACTICE' || setObj?.category === 'practice';
    }
    return setId === examSetFilter;
  };

  // Build unified question dictionary (current bank + historical snapshots inside results)
  const questionById = useMemo(() => {
    const m = new Map<string, OnetQuestionData>();
    results.forEach((res) => {
      (res.examSnapshot || []).forEach((snapQ) => {
        if (snapQ?.id && !m.has(snapQ.id)) m.set(snapQ.id, snapQ);
      });
    });
    questions.forEach((q) => {
      m.set(q.id, q);
    });
    return m;
  }, [questions, results]);

  // Filter results by classroom + examSet (all subjects)
  const resultsMatchingSetAndClass = useMemo(() => {
    return results.filter((res) => {
      if (!doesExamSetMatchFilter(res.examSetId)) return false;
      if (classroomFilter !== 'all') {
        const st = studentMap.get(res.studentId);
        if (!st || st.classroom !== classroomFilter) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, examSetFilter, classroomFilter, studentMap, examSetMap]);

  // Further narrow to selected subject
  const subjectResults = useMemo(
    () => resultsMatchingSetAndClass.filter((r) => r.subject === subjectFilter),
    [resultsMatchingSetAndClass, subjectFilter]
  );

  // Item Difficulty (p) & Discrimination Index (D) from filtered student results
  const itemAnalysisRows = useMemo(() => {
    type AttemptRecord = { isCorrect: boolean; sessionPct: number };
    const attemptsByQid = new Map<string, AttemptRecord[]>();

    subjectResults.forEach((res) => {
      (res.details || []).forEach((d) => {
        const arr = attemptsByQid.get(d.questionId) || [];
        arr.push({ isCorrect: Boolean(d.isCorrect), sessionPct: Number(res.percentage) || 0 });
        attemptsByQid.set(d.questionId, arr);
      });
    });

    const bankQuestionsForFilter = questions.filter(
      (q) => q.subject === subjectFilter && doesExamSetMatchFilter(q.examSetId)
    );
    const seenIds = new Set(bankQuestionsForFilter.map((q) => q.id));

    // Include snapshot-only questions that have student attempts under this filter
    const snapshotExtraQuestions: OnetQuestionData[] = [];
    attemptsByQid.forEach((_, qid) => {
      if (!seenIds.has(qid)) {
        const q = questionById.get(qid);
        if (q && q.subject === subjectFilter) {
          seenIds.add(qid);
          snapshotExtraQuestions.push(q);
        }
      }
    });

    const allTargetQuestions = [...bankQuestionsForFilter, ...snapshotExtraQuestions];

    return allTargetQuestions.map((q) => {
      const records = attemptsByQid.get(q.id) || [];
      const attempts = records.length;
      const correctCount = records.filter((r) => r.isCorrect).length;
      const pValue = attempts > 0 ? Number((correctCount / attempts).toFixed(2)) : null;

      // Upper-Lower Discrimination Index (D = P_upper - P_lower) when n >= 4
      let dIndex: number | null = null;
      if (attempts >= 4) {
        const sorted = [...records].sort((a, b) => b.sessionPct - a.sessionPct);
        const groupSize = Math.max(1, Math.round(sorted.length * 0.27));
        const upper = sorted.slice(0, groupSize);
        const lower = sorted.slice(sorted.length - groupSize);
        const pUpper = upper.filter((r) => r.isCorrect).length / upper.length;
        const pLower = lower.filter((r) => r.isCorrect).length / lower.length;
        dIndex = Number((pUpper - pLower).toFixed(2));
      }

      let statusKey: 'appropriate' | 'too_hard' | 'too_easy' | 'no_data' = 'no_data';
      let statusLabel = 'ยังไม่มีข้อมูลสอบ';
      let statusColor = 'bg-slate-100 text-slate-600 border-slate-200';

      if (pValue !== null) {
        if (pValue < 0.2) {
          statusKey = 'too_hard';
          statusLabel = 'ยากเกินไป (ควรปรับปรุง)';
          statusColor = 'bg-rose-50 text-rose-700 border-rose-200';
        } else if (pValue <= 0.8) {
          statusKey = 'appropriate';
          statusLabel = 'เหมาะสม (มาตรฐาน O-NET)';
          statusColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        } else {
          statusKey = 'too_easy';
          statusLabel = 'ง่ายเกินไป';
          statusColor = 'bg-amber-50 text-amber-800 border-amber-200';
        }
      }

      return {
        ...q,
        attempts,
        correctCount,
        pValue,
        dIndex,
        percentCorrect: pValue !== null ? Math.round(pValue * 100) : 0,
        statusKey,
        statusLabel,
        statusColor,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, subjectResults, subjectFilter, examSetFilter, questionById]);

  // Summary KPIs from student exam data
  const kpiStats = useMemo(() => {
    const uniqueStudents = new Set(subjectResults.map((r) => r.studentId)).size;
    const avgPct =
      subjectResults.length > 0
        ? Number((subjectResults.reduce((s, r) => s + (r.percentage || 0), 0) / subjectResults.length).toFixed(1))
        : null;
    const testedItems = itemAnalysisRows.filter((i) => i.pValue !== null);
    const appropriateCount = testedItems.filter((i) => i.statusKey === 'appropriate').length;
    const tooHardCount = testedItems.filter((i) => i.statusKey === 'too_hard').length;
    const tooEasyCount = testedItems.filter((i) => i.statusKey === 'too_easy').length;
    const avgP =
      testedItems.length > 0
        ? Number(
            (testedItems.reduce((s, i) => s + (i.pValue ?? 0), 0) / testedItems.length).toFixed(2)
          )
        : null;

    return {
      sessionCount: subjectResults.length,
      uniqueStudents,
      avgPct,
      testedItemsCount: testedItems.length,
      totalItemsCount: itemAnalysisRows.length,
      appropriateCount,
      tooHardCount,
      tooEasyCount,
      avgP,
    };
  }, [subjectResults, itemAnalysisRows]);

  // Standard Structure Analysis from actual student exam data
  const standardAnalysisRows = useMemo(() => {
    const subjectStandards = blueprintStandards.filter((b) => b.subject === subjectFilter);
    return subjectStandards.map((bp) => {
      const matchedItems = itemAnalysisRows.filter((q) => matchesBlueprintStandard(q, bp));
      const testedItems = matchedItems.filter((q) => q.attempts > 0);
      const totalAttempts = matchedItems.reduce((s, q) => s + q.attempts, 0);
      const totalCorrect = matchedItems.reduce((s, q) => s + q.correctCount, 0);
      const accuracyPct = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;
      const avgP = totalAttempts > 0 ? Number((totalCorrect / totalAttempts).toFixed(2)) : null;

      return {
        ...bp,
        shortLabel: getShortRadarAxisLabel(bp.standard),
        questionCount: matchedItems.length,
        testedQuestionCount: testedItems.length,
        totalAttempts,
        totalCorrect,
        accuracyPct,
        avgP,
      };
    });
  }, [blueprintStandards, subjectFilter, itemAnalysisRows]);

  // Radar Chart Datasets
  const radarDataStandards = useMemo(() => {
    return standardAnalysisRows.map((row) => ({
      axis: row.shortLabel,
      fullLabel: row.standard,
      อัตราตอบถูกนักเรียน: row.accuracyPct ?? 0,
      เกณฑ์มาตรฐาน: 60,
      targetWeight: row.targetWeightPercent,
      attempts: row.totalAttempts,
      hasData: row.accuracyPct !== null,
    }));
  }, [standardAnalysisRows]);

  const radarDataSubjects = useMemo(() => {
    return subjects.map((sub) => {
      const subRes = resultsMatchingSetAndClass.filter((r) => r.subject === sub.id);
      const avg =
        subRes.length > 0
          ? Number((subRes.reduce((s, r) => s + (r.percentage || 0), 0) / subRes.length).toFixed(1))
          : 0;
      return {
        axis: sub.name,
        fullLabel: `วิชา${sub.name}`,
        อัตราตอบถูกนักเรียน: avg,
        เกณฑ์มาตรฐาน: 60,
        attempts: subRes.length,
        hasData: subRes.length > 0,
      };
    });
  }, [subjects, resultsMatchingSetAndClass]);

  const radarDataClassrooms = useMemo(() => {
    const c1 = classroomsList[0] || 'ม.3/1';
    const c2 = classroomsList[1] || 'ม.3/2';
    return blueprintStandards
      .filter((b) => b.subject === subjectFilter)
      .map((bp) => {
        const calcClassAcc = (cls: string) => {
          let att = 0;
          let cor = 0;
          subjectResults.forEach((res) => {
            const st = studentMap.get(res.studentId);
            if (!st || st.classroom !== cls) return;
            (res.details || []).forEach((d) => {
              const q = questionById.get(d.questionId);
              if (q && matchesBlueprintStandard(q, bp)) {
                att += 1;
                if (d.isCorrect) cor += 1;
              }
            });
          });
          return att > 0 ? Math.round((cor / att) * 100) : 0;
        };
        return {
          axis: getShortRadarAxisLabel(bp.standard),
          fullLabel: bp.standard,
          [c1]: calcClassAcc(c1),
          [c2]: calcClassAcc(c2),
        };
      });
  }, [blueprintStandards, subjectFilter, classroomsList, subjectResults, studentMap, questionById]);

  // Format Performance Bar Data (from student exam results)
  const formatPerformanceData = useMemo(() => {
    const byType = new Map<string, { attempts: number; correct: number; itemCount: number }>();
    itemAnalysisRows.forEach((item) => {
      const key = item.type || 'mc';
      const prev = byType.get(key) || { attempts: 0, correct: 0, itemCount: 0 };
      prev.itemCount += 1;
      prev.attempts += item.attempts;
      prev.correct += item.correctCount;
      byType.set(key, prev);
    });
    return Array.from(byType.entries())
      .map(([type, stat]) => ({
        name: getQuestionTypeLabel(type, true),
        อัตราตอบถูก: stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : 0,
        จำนวนครั้งตอบ: stat.attempts,
        จำนวนข้อ: stat.itemCount,
      }))
      .sort((a, b) => b.จำนวนครั้งตอบ - a.จำนวนครั้งตอบ);
  }, [itemAnalysisRows]);

  // Item Difficulty Distribution Bar Data
  const difficultyDistributionData = useMemo(() => {
    const bands = [
      { label: 'ยากมาก (<0.20)', count: 0, color: '#e11d48' },
      { label: 'ค่อนข้างยาก (0.20–0.49)', count: 0, color: '#f97316' },
      { label: 'เหมาะสม (0.50–0.69)', count: 0, color: '#10b981' },
      { label: 'ค่อนข้างง่าย (0.70–0.80)', count: 0, color: '#3b82f6' },
      { label: 'ง่ายเกินไป (>0.80)', count: 0, color: '#f59e0b' },
    ];
    itemAnalysisRows.forEach((item) => {
      if (item.pValue === null) return;
      if (item.pValue < 0.2) bands[0].count += 1;
      else if (item.pValue < 0.5) bands[1].count += 1;
      else if (item.pValue < 0.7) bands[2].count += 1;
      else if (item.pValue <= 0.8) bands[3].count += 1;
      else bands[4].count += 1;
    });
    return bands;
  }, [itemAnalysisRows]);

  // Filtered & Sorted Items for Item Difficulty Index Table
  const displayedItemRows = useMemo(() => {
    const qLower = itemSearch.trim().toLowerCase();
    const filtered = itemAnalysisRows.filter((item) => {
      if (difficultyStatusFilter !== 'all' && item.statusKey !== difficultyStatusFilter) return false;
      if (qLower) {
        const hay = `${item.id} ${item.standard} ${item.question}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });

    if (itemSortBy === 'hardest') {
      return [...filtered].sort((a, b) => (a.pValue ?? 99) - (b.pValue ?? 99));
    }
    if (itemSortBy === 'easiest') {
      return [...filtered].sort((a, b) => (b.pValue ?? -1) - (a.pValue ?? -1));
    }
    if (itemSortBy === 'most_attempted') {
      return [...filtered].sort((a, b) => b.attempts - a.attempts);
    }
    return [...filtered].sort((a, b) => (a.itemNumber ?? 9999) - (b.itemNumber ?? 9999));
  }, [itemAnalysisRows, difficultyStatusFilter, itemSearch, itemSortBy]);

  const activeSubjectMeta = subjects.find((s) => s.id === subjectFilter) || subjects[0];
  const primaryClassLabel = classroomsList[0] || 'ม.3/1';
  const secondaryClassLabel = classroomsList[1] || 'ม.3/2';

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <Target className="w-5 h-5 text-indigo-600 shrink-0" />
              <span>การวิเคราะห์โครงสร้างข้อสอบ จากข้อมูลการสอบของนักเรียน</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              วิเคราะห์ผลสัมฤทธิ์รายตัวชี้วัด รูปแบบข้อสอบ และค่าความยากง่ายรายข้อ (Item Difficulty Index: p) จากประวัติการส่งข้อสอบจริงของนักเรียน
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mr-1">
              <Filter className="w-3.5 h-3.5" />
              <span>ตัวกรองข้อมูลสอบ:</span>
            </div>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  วิชา{s.name}
                </option>
              ))}
            </select>

            <select
              value={examSetFilter}
              onChange={(e) => setExamSetFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 max-w-[230px]"
            >
              <option value="all">ทุกชุดข้อสอบ</option>
              <option value="cat:real_onet">เฉพาะข้อสอบจริง O-NET</option>
              <option value="cat:pre_onet">เฉพาะ Pre O-NET</option>
              <option value="cat:practice">เฉพาะแนวข้อสอบฝึกฝน</option>
              {examSets.map((s) => (
                <option key={s.id} value={s.id}>
                  ชุด: {s.title}
                </option>
              ))}
            </select>

            <select
              value={classroomFilter}
              onChange={(e) => setClassroomFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              <option value="all">ทุกห้องเรียน ({students.length} คน)</option>
              {classroomsList.map((cls) => (
                <option key={cls} value={cls}>
                  ห้อง {cls}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-indigo-600" />
              <span>ข้อมูลการสอบ ({activeSubjectMeta?.name})</span>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {kpiStats.sessionCount}{' '}
              <span className="text-xs font-semibold text-slate-500">
                ครั้ง ({kpiStats.uniqueStudents} คน)
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200">
            <div className="text-xs font-bold text-indigo-700 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>คะแนนเฉลี่ยร้อยละของนักเรียน</span>
            </div>
            <div className="text-2xl font-extrabold text-indigo-900 mt-1 tabular-nums">
              {kpiStats.avgPct !== null ? `${kpiStats.avgPct}%` : '—'}
              <span className="text-xs font-semibold text-indigo-600 ml-1.5">
                {kpiStats.avgP !== null ? `(p เฉลี่ย ${kpiStats.avgP.toFixed(2)})` : ''}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>ข้อสอบความยากเหมาะสม (p 0.20–0.80)</span>
            </div>
            <div className="text-2xl font-extrabold text-emerald-900 mt-1 tabular-nums">
              {kpiStats.appropriateCount}{' '}
              <span className="text-xs font-semibold text-emerald-700">
                / {kpiStats.testedItemsCount} ข้อที่มีผลสอบ
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200">
            <div className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              <span>ข้อสอบที่ควรทบทวนความยาก</span>
            </div>
            <div className="text-sm font-extrabold text-slate-900 mt-2 flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
              <span className="text-rose-700">ยากเกินไป: {kpiStats.tooHardCount} ข้อ</span>
              <span className="text-amber-700">ง่ายเกินไป: {kpiStats.tooEasyCount} ข้อ</span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Grid: Radar Chart + Secondary Format/Difficulty Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Radar Chart */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                กราฟวิเคราะห์แบบเรดาร์ (Radar Chart)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {radarMode === 'standard'
                  ? `อัตราการตอบถูก (%) รายตัวชี้วัด วิชา${activeSubjectMeta?.name} เทียบเกณฑ์มาตรฐาน 60%`
                  : radarMode === 'subjects'
                  ? 'เปรียบเทียบคะแนนเฉลี่ยร้อยละทั้ง 4 กลุ่มสาระจากข้อมูลสอบนักเรียน'
                  : `เปรียบเทียบผลสัมฤทธิ์รายตัวชี้วัดระหว่าง ${primaryClassLabel} และ ${secondaryClassLabel}`}
              </p>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-slate-100 gap-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setRadarMode('standard')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  radarMode === 'standard' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                รายตัวชี้วัด
              </button>
              <button
                type="button"
                onClick={() => setRadarMode('subjects')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  radarMode === 'subjects' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                4 รายวิชา
              </button>
              {classroomsList.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setRadarMode('classrooms')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    radarMode === 'classrooms' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เทียบห้องเรียน
                </button>
              )}
            </div>
          </div>

          {resultsMatchingSetAndClass.length === 0 ? (
            <div className="h-72 flex flex-col items-center justify-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs p-6 text-center">
              <Target className="w-8 h-8 mb-2 opacity-40" />
              <p className="font-bold text-slate-500">ยังไม่มีข้อมูลการสอบของนักเรียนในตัวกรองที่เลือก</p>
              <p className="mt-1">เมื่อนักเรียนส่งข้อสอบแล้ว กราฟเรดาร์จะแสดงผลสัมฤทธิ์รายตัวชี้วัดโดยอัตโนมัติ</p>
            </div>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  data={
                    (radarMode === 'standard'
                      ? radarDataStandards
                      : radarMode === 'subjects'
                      ? radarDataSubjects
                      : radarDataClassrooms) as Array<Record<string, string | number | boolean>>
                  }
                  cx="50%"
                  cy="50%"
                  outerRadius="70%"
                >
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [`${value ?? 0}%`, String(name ?? '')]}
                    labelFormatter={(_label, payload) =>
                      String(payload?.[0]?.payload?.fullLabel || _label || '')
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {radarMode === 'classrooms' ? (
                    <>
                      <Radar
                        name={primaryClassLabel}
                        dataKey={primaryClassLabel}
                        stroke="#4f46e5"
                        fill="#4f46e5"
                        fillOpacity={0.3}
                      />
                      <Radar
                        name={secondaryClassLabel}
                        dataKey={secondaryClassLabel}
                        stroke="#0d9488"
                        fill="#14b8a6"
                        fillOpacity={0.25}
                      />
                    </>
                  ) : (
                    <>
                      <Radar
                        name="อัตราตอบถูกนักเรียน (%)"
                        dataKey="อัตราตอบถูกนักเรียน"
                        stroke="#4f46e5"
                        fill="#4f46e5"
                        fillOpacity={0.35}
                      />
                      <Radar
                        name="เกณฑ์เป้าหมาย (60%)"
                        dataKey="เกณฑ์มาตรฐาน"
                        stroke="#10b981"
                        fill="#10b981"
                        fillOpacity={0.08}
                        strokeDasharray="4 4"
                      />
                    </>
                  )}
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Secondary Analytics Chart: Format Accuracy or Difficulty Distribution */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-600" />
                <span>
                  {secondaryChartMode === 'format'
                    ? 'อัตราการตอบถูกแยกตามรูปแบบข้อสอบ'
                    : 'การกระจายระดับความยากง่ายของข้อสอบ (ค่า p)'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {secondaryChartMode === 'format'
                  ? `เปรียบเทียบจุดอ่อน-จุดแข็งของนักเรียนตามรูปแบบข้อสอบในวิชา${activeSubjectMeta?.name}`
                  : 'จำแนกจำนวนข้อสอบตามช่วงค่าความยาก (p = 0.20–0.80 คือระดับเหมาะสม)'}
              </p>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-slate-100 gap-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setSecondaryChartMode('format')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  secondaryChartMode === 'format'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ตามรูปแบบข้อสอบ
              </button>
              <button
                type="button"
                onClick={() => setSecondaryChartMode('difficulty')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  secondaryChartMode === 'difficulty'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                การกระจายค่า p
              </button>
            </div>
          </div>

          {kpiStats.sessionCount === 0 ? (
            <div className="h-72 flex flex-col items-center justify-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs p-6 text-center">
              <BarChart3 className="w-8 h-8 mb-2 opacity-40" />
              <p className="font-bold text-slate-500">รอข้อมูลการทำข้อสอบของนักเรียนในวิชานี้</p>
            </div>
          ) : secondaryChartMode === 'format' ? (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={formatPerformanceData} margin={{ top: 10, right: 16, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} interval={0} angle={-10} textAnchor="end" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value: unknown, _name: unknown, item) => [
                      `${value ?? 0}% (${item?.payload?.จำนวนครั้งตอบ ?? 0} ครั้ง / ${item?.payload?.จำนวนข้อ ?? 0} ข้อ)`,
                      'อัตราตอบถูก',
                    ]}
                  />
                  <Bar dataKey="อัตราตอบถูก" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={difficultyDistributionData} margin={{ top: 10, right: 16, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#334155' }} interval={0} angle={-10} textAnchor="end" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value: unknown) => [`${value ?? 0} ข้อ`, 'จำนวนข้อสอบ']} />
                  <Bar dataKey="count" name="จำนวนข้อสอบ" radius={[8, 8, 0, 0]}>
                    {difficultyDistributionData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Structural Breakdown Table by Standard (from Student Results) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">
            สรุปโครงสร้างข้อสอบตามมาตรฐานและตัวชี้วัด (จากข้อมูลการสอบของนักเรียน)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            แสดงจำนวนข้อที่มีข้อมูลสอบ จำนวนครั้งที่นักเรียนตอบ อัตราตอบถูกเฉลี่ย และค่าความยากง่าย (p) แยกตามตัวชี้วัดของวิชา{activeSubjectMeta?.name}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-extrabold text-slate-500 bg-slate-50">
                <th className="p-3.5">สาระการเรียนรู้</th>
                <th className="p-3.5">มาตรฐาน / ตัวชี้วัด</th>
                <th className="p-3.5 text-center">จำนวนข้อ (มีผลสอบ)</th>
                <th className="p-3.5 text-center">จำนวนครั้งตอบ</th>
                <th className="p-3.5 text-center">ค่า p เฉลี่ย</th>
                <th className="p-3.5 text-center">อัตราตอบถูกของนักเรียน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {standardAnalysisRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="p-3.5 text-xs font-semibold text-slate-600">{row.strand}</td>
                  <td className="p-3.5 text-xs font-bold text-indigo-800">{row.standard}</td>
                  <td className="p-3.5 text-center text-xs tabular-nums">
                    <span className="font-extrabold text-slate-900">{row.questionCount}</span>{' '}
                    <span className="text-slate-500">({row.testedQuestionCount} ข้อมีผลสอบ)</span>
                  </td>
                  <td className="p-3.5 text-center text-xs font-semibold text-slate-700 tabular-nums">
                    {row.totalAttempts > 0 ? `${row.totalCorrect}/${row.totalAttempts}` : '0'}
                  </td>
                  <td className="p-3.5 text-center font-mono text-xs font-extrabold text-slate-800 tabular-nums">
                    {row.avgP !== null ? row.avgP.toFixed(2) : '—'}
                  </td>
                  <td className="p-3.5 text-center">
                    {row.accuracyPct !== null ? (
                      <div className="inline-flex items-center gap-2">
                        <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              row.accuracyPct >= 60 ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                            style={{ width: `${row.accuracyPct}%` }}
                          />
                        </div>
                        <span
                          className={`text-xs font-extrabold tabular-nums ${
                            row.accuracyPct >= 60 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {row.accuracyPct}%
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">ยังไม่มีข้อมูลสอบ</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Item Difficulty Index Table (Kept & Enhanced) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              ตารางวิเคราะห์ค่าความยากง่ายรายข้อ (Item Difficulty Index: p)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ค่า p ที่เหมาะสมตามมาตรฐานการวัดผลคือ 0.20 – 0.80 (ต่ำกว่า 0.20 = ยากเกินไป, สูงกว่า 0.80 = ง่ายเกินไป) พร้อมค่าอำนาจจำแนก (D) เมื่อมีผู้สอบอย่างน้อย 4 คน
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="ค้นหารหัส ข้อความ ตัวชี้วัด..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs w-52 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <select
              value={difficultyStatusFilter}
              onChange={(e) =>
                setDifficultyStatusFilter(
                  e.target.value as 'all' | 'appropriate' | 'too_hard' | 'too_easy' | 'no_data'
                )
              }
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              <option value="all">ทุกระดับความยาก ({itemAnalysisRows.length})</option>
              <option value="appropriate">เหมาะสม (0.20–0.80)</option>
              <option value="too_hard">ยากเกินไป (&lt; 0.20)</option>
              <option value="too_easy">ง่ายเกินไป (&gt; 0.80)</option>
              <option value="no_data">ยังไม่มีข้อมูลสอบ</option>
            </select>

            <select
              value={itemSortBy}
              onChange={(e) =>
                setItemSortBy(e.target.value as 'order' | 'hardest' | 'easiest' | 'most_attempted')
              }
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              <option value="order">เรียงตามลำดับข้อ</option>
              <option value="hardest">ยากที่สุดก่อน (p น้อย→มาก)</option>
              <option value="easiest">ง่ายที่สุดก่อน (p มาก→น้อย)</option>
              <option value="most_attempted">จำนวนผู้ตอบมากสุดก่อน</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-extrabold text-slate-500 uppercase bg-slate-50">
                <th className="p-3">รหัส / วิชา</th>
                <th className="p-3">ชุดข้อสอบ / รูปแบบ</th>
                <th className="p-3">ตัวชี้วัด</th>
                <th className="p-3">คำถาม</th>
                <th className="p-3 text-center">ผู้ตอบ (n)</th>
                <th className="p-3 text-center">ค่าความยาก (p)</th>
                <th className="p-3 text-center">อำนาจจำแนก (D)</th>
                <th className="p-3">คุณภาพข้อสอบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {displayedItemRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-xs text-slate-400">
                    ไม่พบรายการข้อสอบที่ตรงกับเงื่อนไขการค้นหา
                  </td>
                </tr>
              ) : (
                displayedItemRows.map((item) => {
                  const sub = subjects.find((s) => s.id === item.subject);
                  const setObj = examSetMap.get(item.examSetId);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="p-3 whitespace-nowrap">
                        <span className="font-bold text-slate-900 block text-xs">
                          {item.itemNumber ? `ข้อ ${item.itemNumber} · ` : ''}
                          {item.id}
                        </span>
                        <span className={`text-xs font-semibold ${sub?.textClass || 'text-slate-600'}`}>
                          {sub?.name || item.subject}
                        </span>
                      </td>
                      <td className="p-3 text-xs text-slate-600">
                        <div className="font-semibold text-slate-800">{setObj?.title || item.examSetId}</div>
                        <div className="text-[11px] text-slate-500">{getQuestionTypeLabel(item.type, true)}</div>
                      </td>
                      <td className="p-3 text-xs font-bold text-indigo-700">{item.standard}</td>
                      <td className="p-3 text-xs text-slate-700 max-w-xs">
                        <div className="line-clamp-2">{item.question}</div>
                      </td>
                      <td className="p-3 text-center text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                        {item.attempts > 0 ? `${item.correctCount}/${item.attempts}` : '0'}
                      </td>
                      <td className="p-3 text-center font-mono font-extrabold text-slate-900 tabular-nums">
                        {item.pValue !== null ? item.pValue.toFixed(2) : '—'}
                      </td>
                      <td className="p-3 text-center font-mono text-xs font-bold tabular-nums">
                        {item.dIndex !== null ? (
                          <span
                            className={
                              item.dIndex >= 0.2
                                ? 'text-emerald-700'
                                : item.dIndex >= 0
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }
                          >
                            {item.dIndex >= 0 ? `+${item.dIndex.toFixed(2)}` : item.dIndex.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${item.statusColor}`}>
                          {item.statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
