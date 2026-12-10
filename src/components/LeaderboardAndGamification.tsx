import { Award, Crown, Flame, Medal, Sparkles, Star, Trophy, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AdvisorResultRef } from './StudentAdvisor';

export interface GamificationStudent {
  id: string;
  studentCode: string;
  name: string;
  classroom: string;
  number?: number;
}

export interface StudentGamificationProfile {
  student: GamificationStudent;
  xp: number;
  level: number;
  levelTitle: string;
  nextLevelXp: number;
  progressPercent: number;
  attempts: number;
  avgPercentage: number;
  bestPercentage: number;
  subjectsCovered: number;
  badges: Array<{ id: string; label: string; desc: string; earned: boolean }>;
}

const LEVELS = [
  { level: 1, title: 'นักฝึกหัด O-NET', minXp: 0, nextXp: 150 },
  { level: 2, title: 'ผู้พิชิตตัวชี้วัด', minXp: 150, nextXp: 350 },
  { level: 3, title: 'ดาวรุ่ง ม.3', minXp: 350, nextXp: 600 },
  { level: 4, title: 'ยอดนักคิดวิเคราะห์', minXp: 600, nextXp: 900 },
  { level: 5, title: 'ปรมาจารย์ O-NET', minXp: 900, nextXp: 1200 },
];

export function computeExamXp(result: Pick<AdvisorResultRef, 'score' | 'percentage'>): number {
  const baseXp = result.score * 20 + 30;
  const bonus = result.percentage >= 80 ? 50 : result.percentage >= 60 ? 20 : 0;
  return Math.round(baseXp + bonus);
}

export function computeStudentGamification(
  student: GamificationStudent,
  allResults: AdvisorResultRef[]
): StudentGamificationProfile {
  const stRes = allResults.filter((r) => r.studentId === student.id);
  const xp = stRes.reduce((acc, r) => acc + computeExamXp(r), 0);

  let currentLv = LEVELS[0];
  for (const lv of LEVELS) {
    if (xp >= lv.minXp) currentLv = lv;
  }

  const span = Math.max(1, currentLv.nextXp - currentLv.minXp);
  const progressPercent =
    currentLv.level === 5
      ? 100
      : Math.min(100, Math.round(((xp - currentLv.minXp) / span) * 100));

  const attempts = stRes.length;
  const avgPercentage =
    attempts > 0
      ? Math.round((stRes.reduce((a, b) => a + b.percentage, 0) / attempts) * 10) / 10
      : 0;
  const bestPercentage =
    attempts > 0 ? Math.max(...stRes.map((r) => r.percentage)) : 0;
  const subjectsCovered = new Set(stRes.map((r) => r.subject)).size;
  const hasFastAccurate = stRes.some(
    (r) => r.total > 0 && r.percentage >= 60 && r.timeSpentSec / r.total <= 90
  );

  const badges = [
    {
      id: 'first_step',
      label: 'ก้าวแรกสู่ O-NET',
      desc: 'ทำข้อสอบอย่างน้อย 1 ครั้ง',
      earned: attempts >= 1,
    },
    {
      id: 'gold_accuracy',
      label: 'แม่นยำระดับทอง',
      desc: 'ทำคะแนนได้ตั้งแต่ 80% ขึ้นไป',
      earned: bestPercentage >= 80,
    },
    {
      id: 'all_4_subjects',
      label: 'ครบเครื่อง 4 วิชา',
      desc: 'ฝึกทำข้อสอบครบคณิต วิทย์ ไทย อังกฤษ',
      earned: subjectsCovered >= 4,
    },
    {
      id: 'consistent',
      label: 'นักสู้สายขยัน',
      desc: 'ทำข้อสอบสะสมตั้งแต่ 3 ครั้งขึ้นไป',
      earned: attempts >= 3,
    },
    {
      id: 'speed_master',
      label: 'สายฟ้าแลบ',
      desc: 'ตอบถูก 60%+ ด้วยเวลาเฉลี่ยไม่เกิน 90 วิ/ข้อ',
      earned: hasFastAccurate,
    },
  ];

  return {
    student,
    xp,
    level: currentLv.level,
    levelTitle: currentLv.title,
    nextLevelXp: currentLv.nextXp,
    progressPercent,
    attempts,
    avgPercentage,
    bestPercentage,
    subjectsCovered,
    badges,
  };
}

interface LeaderboardPanelProps {
  students: GamificationStudent[];
  results: AdvisorResultRef[];
  currentStudentId?: string;
}

export function LeaderboardPanel({
  students,
  results,
  currentStudentId,
}: LeaderboardPanelProps) {
  const [roomFilter, setRoomFilter] = useState<string>('all');

  const classrooms = useMemo(() => {
    const unique = Array.from(new Set(students.map((s) => s.classroom))).sort();
    return unique;
  }, [students]);

  const profiles = useMemo(() => {
    return students
      .map((st) => computeStudentGamification(st, results))
      .sort((a, b) => {
        if (b.xp !== a.xp) return b.xp - a.xp;
        if (b.avgPercentage !== a.avgPercentage) return b.avgPercentage - a.avgPercentage;
        return b.attempts - a.attempts;
      });
  }, [students, results]);

  const roomStats = useMemo(() => {
    return classrooms.map((room) => {
      const members = profiles.filter((p) => p.student.classroom === room);
      const totalXp = members.reduce((a, b) => a + b.xp, 0);
      const activeMembers = members.filter((m) => m.attempts > 0);
      const avgScore =
        activeMembers.length > 0
          ? Math.round(
              (activeMembers.reduce((a, b) => a + b.avgPercentage, 0) / activeMembers.length) * 10
            ) / 10
          : 0;
      return {
        room,
        memberCount: members.length,
        totalXp,
        avgScore,
      };
    });
  }, [classrooms, profiles]);

  const filteredProfiles = useMemo(() => {
    if (roomFilter === 'all') return profiles;
    return profiles.filter((p) => p.student.classroom === roomFilter);
  }, [profiles, roomFilter]);

  const myProfile = currentStudentId
    ? profiles.find((p) => p.student.id === currentStudentId) || null
    : null;
  const myGlobalRank = currentStudentId
    ? profiles.findIndex((p) => p.student.id === currentStudentId) + 1
    : 0;

  return (
    <div className="space-y-6">
      {/* Personal Gamification Banner (when viewed by a student) */}
      {myProfile && (
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 rounded-3xl p-6 text-white shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 bg-white/20 px-3 py-1 rounded-full text-xs font-bold">
                <Crown className="w-4 h-4 text-yellow-200" />
                <span>Level {myProfile.level} • {myProfile.levelTitle}</span>
              </div>
              <h3 className="text-2xl font-extrabold">
                คะแนนสะสม {myProfile.xp.toLocaleString()} XP (อันดับที่ #{myGlobalRank} ของสายชั้น)
              </h3>
              <div className="max-w-md space-y-1">
                <div className="flex justify-between text-xs text-amber-50 font-semibold">
                  <span>ความคืบหน้าสู่ระดับถัดไป</span>
                  <span>{myProfile.xp} / {myProfile.nextLevelXp} XP</span>
                </div>
                <div className="w-full h-2.5 bg-black/20 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-yellow-300 rounded-full transition-all"
                    style={{ width: `${myProfile.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Badges Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {myProfile.badges.map((b) => (
                <div
                  key={b.id}
                  title={b.desc}
                  className={`p-2.5 rounded-2xl text-center border transition-all ${
                    b.earned
                      ? 'bg-white/20 border-white/40 text-white'
                      : 'bg-black/15 border-white/10 text-white/50'
                  }`}
                >
                  <div className="flex justify-center mb-1">
                    {b.earned ? (
                      <Award className="w-5 h-5 text-yellow-200" />
                    ) : (
                      <Star className="w-5 h-5 opacity-40" />
                    )}
                  </div>
                  <div className="text-[11px] font-bold leading-tight">{b.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Classroom Battle Comparison (ม.3/1 vs ม.3/2) */}
      {roomStats.length >= 2 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roomStats.map((rs, idx) => {
            const isLeading =
              roomStats.every((other) => rs.totalXp >= other.totalXp) && rs.totalXp > 0;
            return (
              <div
                key={rs.room}
                className={`rounded-2xl border p-5 bg-white shadow-sm flex items-center justify-between gap-4 ${
                  isLeading ? 'border-amber-300 ring-2 ring-amber-100' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-white ${
                      idx === 0 ? 'bg-indigo-600' : 'bg-emerald-600'
                    }`}
                  >
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-base text-slate-900">
                        ห้องเรียน {rs.room}
                      </span>
                      {isLeading && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                          คะแนนรวมนำอยู่
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      นักเรียน {rs.memberCount} คน • เฉลี่ย {rs.avgScore}%
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xl font-extrabold text-indigo-700">
                    {rs.totalXp.toLocaleString()} XP
                  </div>
                  <div className="text-[11px] text-slate-400">พลังสะสมประจำห้อง</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Main Leaderboard Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>Leaderboard อันดับคะแนนนักเรียน (O-NET Hall of Fame)</span>
            </h3>
            <p className="text-xs text-slate-500">
              จัดอันดับจากคะแนน XP สะสม (สอบได้คะแนนสูงและฝึกต่อเนื่องยิ่งได้รับ XP และเหรียญตราเพิ่ม)
            </p>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => setRoomFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                roomFilter === 'all' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              ทุกห้อง ({profiles.length})
            </button>
            {classrooms.map((room) => (
              <button
                key={room}
                type="button"
                onClick={() => setRoomFilter(room)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  roomFilter === room ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                {room}
              </button>
            ))}
          </div>
        </div>

        {/* Top 3 Podium Cards */}
        {filteredProfiles.length >= 3 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {filteredProfiles.slice(0, 3).map((p, idx) => {
              const rankColors = [
                'bg-gradient-to-br from-amber-50 to-yellow-100 border-amber-300',
                'bg-gradient-to-br from-slate-50 to-slate-100 border-slate-300',
                'bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200',
              ];
              return (
                <div
                  key={p.student.id}
                  className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${rankColors[idx]}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0 ${
                        idx === 0
                          ? 'bg-amber-500 text-white'
                          : idx === 1
                          ? 'bg-slate-600 text-white'
                          : 'bg-orange-500 text-white'
                      }`}
                    >
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-slate-900 truncate">
                        {p.student.name}
                      </div>
                      <div className="text-xs text-slate-600">
                        {p.student.classroom} • Lv.{p.level} {p.levelTitle}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-extrabold text-sm text-indigo-700">
                      {p.xp.toLocaleString()} XP
                    </div>
                    <div className="text-[11px] font-bold text-emerald-700">
                      เฉลี่ย {p.avgPercentage}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-extrabold text-slate-500 bg-slate-50">
                <th className="p-3 text-center w-16">อันดับ</th>
                <th className="p-3">ชื่อ-นามสกุล</th>
                <th className="p-3">ห้องเรียน</th>
                <th className="p-3">ระดับ (Level)</th>
                <th className="p-3 text-center">จำนวนครั้ง</th>
                <th className="p-3 text-center">คะแนนเฉลี่ย</th>
                <th className="p-3 text-right">คะแนนสะสม (XP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredProfiles.map((p, idx) => {
                const isMe = p.student.id === currentStudentId;
                const earnedCount = p.badges.filter((b) => b.earned).length;
                return (
                  <tr
                    key={p.student.id}
                    className={isMe ? 'bg-indigo-50/70 font-semibold' : 'hover:bg-slate-50'}
                  >
                    <td className="p-3 text-center font-extrabold">
                      {idx === 0 ? (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-100 text-amber-700">
                          <Medal className="w-4 h-4" />
                        </span>
                      ) : (
                        <span className="text-slate-600">#{idx + 1}</span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{p.student.name}</span>
                        {isMe && (
                          <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-bold">
                            คุณ
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        <span>เหรียญตรา {earnedCount}/{p.badges.length}</span>
                      </div>
                    </td>
                    <td className="p-3 text-xs font-bold text-slate-700">{p.student.classroom}</td>
                    <td className="p-3">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold">
                        Lv.{p.level} • {p.levelTitle}
                      </span>
                    </td>
                    <td className="p-3 text-center text-xs font-bold text-slate-700">
                      {p.attempts} ครั้ง
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                          p.attempts === 0
                            ? 'bg-slate-100 text-slate-400'
                            : p.avgPercentage >= 75
                            ? 'bg-emerald-100 text-emerald-700'
                            : p.avgPercentage >= 60
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {p.attempts > 0 ? `${p.avgPercentage}%` : '-'}
                      </span>
                    </td>
                    <td className="p-3 text-right font-extrabold text-indigo-700">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="w-4 h-4 text-orange-500" />
                        <span>{p.xp.toLocaleString()} XP</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
