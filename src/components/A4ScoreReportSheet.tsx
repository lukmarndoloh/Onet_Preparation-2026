import type { StudentGamificationProfile } from './LeaderboardAndGamification';
import type { OverallStudentAdvice, SingleExamAdvice } from './StudentAdvisor';
import {
  formatOnetScoreDisplay,
  isOnet2568EngScoringRule,
} from '../utils/onet2568Spec';

interface A4ScoreReportSheetProps {
  student: {
    id: string;
    studentCode: string;
    name: string;
    classroom: string;
    number?: number;
  };
  latestResult?: {
    subject: string;
    examSetId?: string;
    date: string;
    score: number;
    total: number;
    percentage: number;
    timeSpentSec: number;
    details?: Array<{ questionId: string; isCorrect: boolean }>;
  };
  subjectName?: string;
  examSetTitle?: string;
  singleAdvice?: SingleExamAdvice;
  overallAdvice: OverallStudentAdvice;
  subjectStats: Array<{
    id: string;
    name: string;
    code: string;
    attempts: number;
    avgScore: number;
  }>;
  gamification: StudentGamificationProfile;
  globalRank: number;
  totalStudents: number;
  formatDateThai: (iso: string) => string;
  formatTime: (sec: number) => string;
  previewMode?: boolean;
}

export function A4ScoreReportSheet({
  student,
  latestResult,
  subjectName,
  examSetTitle,
  singleAdvice,
  overallAdvice,
  subjectStats,
  gamification,
  globalRank,
  totalStudents,
  formatDateThai,
  formatTime,
  previewMode = false,
}: A4ScoreReportSheetProps) {
  return (
    <div
      className={
        previewMode
          ? 'bg-white border border-slate-300 shadow-lg mx-auto p-8 text-slate-900 w-full max-w-[210mm] min-h-[270mm]'
          : 'hidden print:block a4-print-sheet text-slate-900 bg-white'
      }
    >
      {/* Header */}
      <div className="border-b-2 border-slate-900 pb-3 mb-4 flex items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
            O-NET M.3 Preparation & Blueprint Analytics System
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 mt-0.5">
            ใบรายงานผลการทดสอบและคำแนะนำรายบุคคล (O-NET ม.3)
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            ขนาดมาตรฐาน A4 แนวตั้ง • อ้างอิงโครงสร้างข้อสอบจริง O-NET สทศ. (ปีการศึกษา 2566–2568)
          </p>
        </div>
        <div className="text-right text-xs text-slate-600 shrink-0">
          <div>วันที่ออกรายงาน</div>
          <div className="font-bold text-slate-900">
            {new Date().toLocaleDateString('th-TH', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </div>
        </div>
      </div>

      {/* Student Profile */}
      <div className="border border-slate-300 rounded-lg p-3 mb-4 bg-slate-50 grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs print-avoid-break">
        <div>
          <span className="text-slate-500">ชื่อ-นามสกุล:</span>{' '}
          <strong className="text-slate-900">{student.name}</strong>
        </div>
        <div>
          <span className="text-slate-500">เลขประจำตัวนักเรียน:</span>{' '}
          <strong className="text-slate-900">{student.studentCode}</strong>
        </div>
        <div>
          <span className="text-slate-500">ชั้นเรียน / เลขที่:</span>{' '}
          <strong className="text-slate-900">
            {student.classroom} (เลขที่ {student.number || '-'})
          </strong>
        </div>
        <div>
          <span className="text-slate-500">ระดับ Gamification / อันดับ:</span>{' '}
          <strong className="text-indigo-800">
            Lv.{gamification.level} {gamification.levelTitle} ({gamification.xp} XP • อันดับ #{globalRank}/{totalStudents})
          </strong>
        </div>
      </div>

      {/* Section 1: Latest Single Exam Result & Advice */}
      {latestResult && singleAdvice && (
        <div className="mb-4 space-y-3 print-avoid-break">
          <div className="border border-slate-300 rounded-lg overflow-hidden">
            <div className="bg-slate-900 text-white px-3.5 py-2 text-xs font-bold flex items-center justify-between">
              <span>ส่วนที่ 1: ผลการทดสอบครั้งล่าสุด • วิชา{subjectName}</span>
              <span>ระดับคุณภาพ: {singleAdvice.qualityLevel}</span>
            </div>
            <div className="p-3.5 space-y-3">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="border border-slate-200 rounded-md p-2">
                  <div className="text-[10px] text-slate-500">ชุดข้อสอบ</div>
                  <div className="text-xs font-bold text-slate-900 line-clamp-2 mt-0.5">
                    {examSetTitle || '-'}
                  </div>
                </div>
                <div className="border border-slate-200 rounded-md p-2">
                  <div className="text-[10px] text-slate-500">คะแนนที่ได้</div>
                  <div className="text-base font-extrabold text-indigo-800">
                    {(() => {
                      const use2Dec = isOnet2568EngScoringRule({
                        subject: latestResult.subject,
                        examSetId: latestResult.examSetId,
                        totalQuestions: latestResult.details?.length,
                        totalScore: latestResult.total,
                      });
                      const dp = use2Dec ? 2 : 0;
                      return `${formatOnetScoreDisplay(latestResult.score, dp)}/${formatOnetScoreDisplay(latestResult.total, dp)}`;
                    })()}
                  </div>
                </div>
                <div className="border border-slate-200 rounded-md p-2">
                  <div className="text-[10px] text-slate-500">คิดเป็นร้อยละ</div>
                  <div className="text-base font-extrabold text-slate-900">
                    {isOnet2568EngScoringRule({
                      subject: latestResult.subject,
                      examSetId: latestResult.examSetId,
                      totalQuestions: latestResult.details?.length,
                      totalScore: latestResult.total,
                    })
                      ? `${latestResult.percentage.toFixed(2)}%`
                      : `${latestResult.percentage}%`}
                  </div>
                </div>
                <div className="border border-slate-200 rounded-md p-2">
                  <div className="text-[10px] text-slate-500">เวลาที่ใช้ / วันที่</div>
                  <div className="text-xs font-bold text-slate-900">
                    {formatTime(latestResult.timeSpentSec)} นาที
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {formatDateThai(latestResult.date)}
                  </div>
                </div>
              </div>

              {singleAdvice.formatBreakdown.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {singleAdvice.formatBreakdown.map((fmt) => (
                    <div
                      key={fmt.type}
                      className="border border-slate-200 rounded-md px-2.5 py-1.5 bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-semibold text-slate-700 truncate mr-1">
                        {fmt.label}
                      </span>
                      <span className="font-extrabold text-indigo-800 shrink-0">
                        {fmt.correct}/{fmt.total} ({fmt.accuracy}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {singleAdvice.allStandards.length > 0 && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-y border-slate-300 text-[11px] font-bold text-slate-700">
                      <th className="py-1.5 px-2">มาตรฐานตัวชี้วัดที่ทดสอบ (ครั้งนี้)</th>
                      <th className="py-1.5 px-2 text-center w-20">ถูก/ทั้งหมด</th>
                      <th className="py-1.5 px-2 text-center w-20">ร้อยละ</th>
                      <th className="py-1.5 px-2 text-center w-24">ผลการประเมิน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {singleAdvice.allStandards.map((st, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-2 font-medium text-slate-800">{st.standard}</td>
                        <td className="py-1.5 px-2 text-center">
                          {st.correct}/{st.total}
                        </td>
                        <td className="py-1.5 px-2 text-center font-bold">{st.accuracy}%</td>
                        <td className="py-1.5 px-2 text-center font-bold">
                          {st.accuracy >= 70 ? 'ผ่านเกณฑ์' : 'ควรทบทวน'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div className="border border-indigo-200 bg-indigo-50/50 rounded-md p-3 text-xs space-y-1.5">
                <div className="font-extrabold text-indigo-900">
                  คำแนะนำสำหรับนักเรียนจากการสอบครั้งนี้:
                </div>
                <p className="text-slate-800">{singleAdvice.headline}</p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                  {singleAdvice.actionSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Overall 4-Subject Performance & Overall Advice */}
      <div className="border border-slate-300 rounded-lg overflow-hidden mb-5 print-avoid-break">
        <div className="bg-slate-800 text-white px-3.5 py-2 text-xs font-bold flex items-center justify-between">
          <span>
            {latestResult ? 'ส่วนที่ 2: สรุปภาพรวมผลสัมฤทธิ์ทุกวิชา & คำแนะนำภาพรวม' : 'สรุปภาพรวมผลสัมฤทธิ์ทุกวิชา & คำแนะนำภาพรวม'}
          </span>
          <span>{overallAdvice.readinessLabel}</span>
        </div>
        <div className="p-3.5 space-y-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-y border-slate-300 text-[11px] font-bold text-slate-700">
                <th className="py-1.5 px-2">กลุ่มสาระการเรียนรู้</th>
                <th className="py-1.5 px-2 text-center">รหัสวิชา</th>
                <th className="py-1.5 px-2 text-center">จำนวนครั้งที่สอบ</th>
                <th className="py-1.5 px-2 text-center">คะแนนเฉลี่ยสะสม</th>
                <th className="py-1.5 px-2 text-center">สถานะความพร้อม</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {subjectStats.map((sub) => (
                <tr key={sub.id}>
                  <td className="py-1.5 px-2 font-bold text-slate-900">{sub.name}</td>
                  <td className="py-1.5 px-2 text-center text-slate-600">{sub.code}</td>
                  <td className="py-1.5 px-2 text-center">{sub.attempts} ครั้ง</td>
                  <td className="py-1.5 px-2 text-center font-extrabold text-indigo-800">
                    {sub.attempts > 0 ? `${sub.avgScore}%` : '-'}
                  </td>
                  <td className="py-1.5 px-2 text-center font-semibold">
                    {sub.attempts === 0
                      ? 'ยังไม่ทดสอบ'
                      : sub.avgScore >= 80
                      ? 'ดีเยี่ยม'
                      : sub.avgScore >= 60
                      ? 'ผ่านเกณฑ์'
                      : 'ต้องเสริมทักษะ'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border border-emerald-200 bg-emerald-50/40 rounded-md p-3 text-xs space-y-1.5">
            <div className="font-extrabold text-emerald-900">
              คำแนะนำภาพรวมสำหรับการเตรียมสอบ O-NET ม.3:
            </div>
            <p className="text-slate-800">{overallAdvice.overallHeadline}</p>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
              {overallAdvice.studyPlanSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Signature Block */}
      <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-center print-avoid-break">
        <div className="space-y-6">
          <div className="border-b border-dotted border-slate-400 w-48 mx-auto pt-4" />
          <div>
            <div>({student.name})</div>
            <div className="text-slate-500">นักเรียนผู้รับการประเมิน</div>
          </div>
        </div>
        <div className="space-y-6">
          <div className="border-b border-dotted border-slate-400 w-48 mx-auto pt-4" />
          <div>
            <div>(....................................................)</div>
            <div className="text-slate-500">ครูผู้สอน / ครูประจำชั้น {student.classroom}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
