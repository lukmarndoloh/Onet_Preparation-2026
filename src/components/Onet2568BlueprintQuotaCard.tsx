import { CheckCircle2, ExternalLink, Plus, Sparkles, Target } from 'lucide-react';
import {
  computeOnetQuotaStatusForYear,
  getNietsSourcesByYear,
  isRealOnet2568ExamSet,
  type OnetQuestionData,
  type OnetQuestionType,
} from '../utils/onet2568Spec';

interface ExamSetRef {
  id: string;
  category: string;
  year: string;
  title: string;
}

interface Onet2568BlueprintQuotaCardProps {
  examSets: ExamSetRef[];
  questions: OnetQuestionData[];
  selectedSetFilter: string;
  onSelectTargetSet: (setId: string) => void;
  onQuickAddFormat: (
    examSetId: string,
    subject: 'thai' | 'math' | 'sci' | 'eng',
    type: OnetQuestionType
  ) => void;
  onFillSubjectQuota: (
    examSetId: string,
    subject: 'thai' | 'math' | 'sci' | 'eng'
  ) => void;
  onFillAllSubjectsQuota: (examSetId: string) => void;
}

const SUBJECT_ORDER: Array<{
  id: 'thai' | 'math' | 'sci' | 'eng';
  icon: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
}> = [
  {
    id: 'thai',
    icon: '📖',
    accentBg: 'bg-amber-50/70',
    accentBorder: 'border-amber-200',
    accentText: 'text-amber-800',
  },
  {
    id: 'math',
    icon: '📐',
    accentBg: 'bg-blue-50/70',
    accentBorder: 'border-blue-200',
    accentText: 'text-blue-800',
  },
  {
    id: 'sci',
    icon: '🔬',
    accentBg: 'bg-emerald-50/70',
    accentBorder: 'border-emerald-200',
    accentText: 'text-emerald-800',
  },
  {
    id: 'eng',
    icon: '🌐',
    accentBg: 'bg-purple-50/70',
    accentBorder: 'border-purple-200',
    accentText: 'text-purple-800',
  },
];

export function Onet2568BlueprintQuotaCard({
  examSets,
  questions,
  selectedSetFilter,
  onSelectTargetSet,
  onQuickAddFormat,
  onFillSubjectQuota,
  onFillAllSubjectsQuota,
}: Onet2568BlueprintQuotaCardProps) {
  const real2568Set =
    examSets.find((s) => isRealOnet2568ExamSet(s)) ||
    examSets.find((s) => s.category === 'real_onet') ||
    examSets[0];

  const activeSet =
    examSets.find((s) => s.id === selectedSetFilter && s.category === 'real_onet') ||
    real2568Set;

  if (!activeSet) return null;

  const activeYear = ['2566', '2567', '2568'].includes(String(activeSet.year).trim())
    ? String(activeSet.year).trim()
    : '2568';

  const statuses = SUBJECT_ORDER.map((sub) => ({
    meta: sub,
    status: computeOnetQuotaStatusForYear(questions, activeSet.id, activeYear, sub.id),
    pdfRef:
      activeYear === '2567' || activeYear === '2568'
        ? getNietsSourcesByYear(activeYear, sub.id)[0]
        : null,
  }));

  const totalCurrent = statuses.reduce((acc, s) => acc + s.status.currentTotal, 0);
  const totalTarget = statuses.reduce((acc, s) => acc + s.status.targetTotal, 0);
  const totalRemaining = statuses.reduce(
    (acc, s) => acc + s.status.formats.reduce((a, f) => a + f.remaining, 0),
    0
  );

  return (
    <div className="bg-white rounded-2xl border-2 border-indigo-200 p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              โครงสร้างข้อสอบจริง O-NET ปี {activeYear} (ยึดจำนวนข้อและรูปแบบจากเอกสาร สทศ.)
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            ติดตามโควตาชุดข้อสอบ:{' '}
            <strong className="text-indigo-700">{activeSet.title}</strong> • มีแล้ว{' '}
            <strong>{totalCurrent}</strong> / <strong>{totalTarget}</strong> ข้อ (4 วิชา)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {examSets.filter((s) => s.category === 'real_onet').length > 1 && (
            <select
              value={activeSet.id}
              onChange={(e) => onSelectTargetSet(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              {examSets
                .filter((s) => s.category === 'real_onet')
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
            </select>
          )}
          <button
            type="button"
            disabled={totalRemaining === 0}
            onClick={() => onFillAllSubjectsQuota(activeSet.id)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            {totalRemaining === 0 ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>ครบทุกวิชาตามข้อสอบจริงปี {activeYear} ({totalTarget} ข้อ)</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>เติมข้อสอบจริงปี {activeYear} ให้ครบ 4 วิชา (+{totalRemaining} ข้อ)</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {statuses.map(({ meta, status, pdfRef }) => {
          const subjectMissing = status.formats.reduce((a, f) => a + f.remaining, 0);
          return (
            <div
              key={status.subject}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${meta.accentBg} ${meta.accentBorder}`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{meta.icon}</span>
                    <div>
                      <div className={`text-sm font-extrabold ${meta.accentText}`}>
                        {status.subjectName}
                      </div>
                      <div className="text-[11px] font-bold text-slate-600">
                        รวม {status.currentTotal} / {status.targetTotal} ข้อ
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                      status.isComplete
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    {status.isComplete ? 'ครบแล้ว' : `ขาด ${subjectMissing}`}
                  </span>
                </div>

                {pdfRef && (
                  <a
                    href={pdfRef.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/90 border border-slate-200 hover:border-indigo-400 text-[11px] font-bold text-indigo-700"
                  >
                    <span className="truncate">PDF สทศ. ({pdfRef.fileName})</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                )}

                <div className="space-y-1.5">
                  {status.formats.map((fmt) => (
                    <div
                      key={fmt.type}
                      className="bg-white/90 rounded-xl border border-slate-200/80 px-2.5 py-2 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-bold text-slate-800 leading-tight">
                          {fmt.shortLabel}
                        </span>
                        <span
                          className={`font-extrabold shrink-0 ${
                            fmt.isOver
                              ? 'text-amber-700'
                              : fmt.isComplete
                              ? 'text-emerald-700'
                              : 'text-indigo-700'
                          }`}
                        >
                          {fmt.current}/{fmt.count}
                        </span>
                      </div>
                      {fmt.note && <div className="text-[10px] text-slate-500">{fmt.note}</div>}
                      {status.subject === 'thai' && fmt.type === 'subjective_essay' && (
                        <div className="text-[10px] text-amber-800 bg-amber-50 px-2 py-1 rounded-md border border-amber-200">
                          30.1 เขียนย่อความ (10 คะแนน) + 30.2 แสดงความคิดเห็น (20 คะแนน)
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              fmt.isComplete ? 'bg-emerald-500' : 'bg-indigo-500'
                            }`}
                            style={{
                              width: `${Math.min(100, Math.round((fmt.current / fmt.count) * 100))}%`,
                            }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => onQuickAddFormat(activeSet.id, status.subject, fmt.type)}
                          className="px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white text-[11px] font-extrabold flex items-center gap-0.5 transition-colors shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          <span>เพิ่ม</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={subjectMissing === 0}
                onClick={() => onFillSubjectQuota(activeSet.id, status.subject)}
                className="w-full py-1.5 rounded-xl bg-white hover:bg-slate-900 hover:text-white disabled:opacity-50 border border-slate-300 text-slate-800 text-[11px] font-extrabold transition-colors"
              >
                {subjectMissing === 0
                  ? `ครบ ${status.targetTotal} ข้อตามปี ${activeYear}`
                  : `เติมเฉพาะ${status.subjectName}ให้ครบ (+${subjectMissing} ข้อ)`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
