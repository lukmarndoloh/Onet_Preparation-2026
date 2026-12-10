import { ArrowDown, ArrowUp, Check, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import type { EssayPartSpec, OnetQuestionData } from '../utils/onet2568Spec';

export interface QuestionEvaluationResult {
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
}

function deterministicShuffleIndices(seedKey: string, length: number): number[] {
  const indices = Array.from({ length }, (_, i) => i);
  if (length <= 1) return indices;
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = indices.length - 1; i > 0; i--) {
    hash = Math.imul(hash ^ (i + 17), 16777619);
    const j = Math.abs(hash) % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  // Ensure shuffled order differs from original when possible
  if (indices.every((v, idx) => v === idx) && length >= 2) {
    const tmp = indices[0];
    indices[0] = indices[length - 1];
    indices[length - 1] = tmp;
  }
  return indices;
}

function normalizeNumericString(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw).trim().replace(/,/g, '');
}

export function evaluateEssayPartScore(part: EssayPartSpec, text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  const charLen = clean.length;
  const lengthRatio = Math.min(1, charLen / (part.maxScore >= 20 ? 180 : 100));
  const keywords = (part.rubricKeywords || []).filter((k) => k.trim().length > 0);
  let keywordRatio = 0.7;
  if (keywords.length > 0) {
    const matched = keywords.filter((kw) => clean.includes(kw.trim())).length;
    keywordRatio = Math.min(1, matched / Math.max(1, Math.min(keywords.length, 3)));
  }
  const combined = lengthRatio * 0.55 + keywordRatio * 0.45;
  const rawScore = Math.round(combined * part.maxScore);
  return Math.max(charLen >= 20 ? 1 : 0, Math.min(part.maxScore, rawScore));
}

export function evaluateQuestionAnswer(
  q: OnetQuestionData,
  ans: any
): QuestionEvaluationResult {
  const defaultMax =
    q.type === 'subjective_essay'
      ? (q.essayParts || []).reduce((acc, p) => acc + (p.maxScore || 0), 0) || q.maxScore || 30
      : q.maxScore || 1;

  if (ans === undefined || ans === null || ans === '') {
    return { isCorrect: false, earnedPoints: 0, maxPoints: defaultMax };
  }

  if (q.type === 'mc') {
    const ok = ans === q.correctAnswer;
    return { isCorrect: ok, earnedPoints: ok ? defaultMax : 0, maxPoints: defaultMax };
  }

  if (q.type === 'dnd') {
    const pairs = q.pairs || [];
    const ok = pairs.length > 0 && pairs.every((p) => ans?.[p.id] === p.right);
    return { isCorrect: ok, earnedPoints: ok ? defaultMax : 0, maxPoints: defaultMax };
  }

  if (q.type === 'dropdown') {
    const blanks = q.blanks || [];
    const ok = blanks.length > 0 && blanks.every((b) => ans?.[b.id] === b.correct);
    return { isCorrect: ok, earnedPoints: ok ? defaultMax : 0, maxPoints: defaultMax };
  }

  if (q.type === 'numeric') {
    const userStr = normalizeNumericString(ans);
    const targetStr = normalizeNumericString(q.numericAnswer);
    if (!userStr || !targetStr) {
      return { isCorrect: false, earnedPoints: 0, maxPoints: defaultMax };
    }
    const userNum = Number(userStr);
    const targetNum = Number(targetStr);
    const tol = Number(q.numericTolerance || 0);
    const ok =
      !Number.isNaN(userNum) && !Number.isNaN(targetNum)
        ? Math.abs(userNum - targetNum) <= tol + 1e-9
        : userStr === targetStr;
    return { isCorrect: ok, earnedPoints: ok ? defaultMax : 0, maxPoints: defaultMax };
  }

  if (q.type === 'true_false') {
    const items = q.trueFalseItems || [];
    if (items.length === 0) {
      return { isCorrect: false, earnedPoints: 0, maxPoints: defaultMax };
    }
    const ok = items.every((item) => ans?.[item.id] === item.correct);
    return { isCorrect: ok, earnedPoints: ok ? defaultMax : 0, maxPoints: defaultMax };
  }

  if (q.type === 'ordering') {
    const expected = q.orderItems || [];
    const submitted = Array.isArray(ans) ? ans : [];
    const ok =
      expected.length > 0 &&
      submitted.length === expected.length &&
      expected.every((val, idx) => submitted[idx] === val);
    return { isCorrect: ok, earnedPoints: ok ? defaultMax : 0, maxPoints: defaultMax };
  }

  if (q.type === 'complex_mc') {
    const opts = q.complexOptions || [];
    const selectedIds: string[] = Array.isArray(ans) ? ans : [];
    const expectedIds = opts.filter((o) => o.isCorrect).map((o) => o.id);
    const ok =
      expectedIds.length > 0 &&
      selectedIds.length === expectedIds.length &&
      expectedIds.every((id) => selectedIds.includes(id));
    return { isCorrect: ok, earnedPoints: ok ? defaultMax : 0, maxPoints: defaultMax };
  }

  if (q.type === 'subjective_essay') {
    const parts = q.essayParts || [];
    if (parts.length === 0 || typeof ans !== 'object') {
      return { isCorrect: false, earnedPoints: 0, maxPoints: defaultMax };
    }
    let earned = 0;
    let totalMax = 0;
    for (const part of parts) {
      totalMax += part.maxScore || 0;
      earned += evaluateEssayPartScore(part, String(ans?.[part.id] || ''));
    }
    const maxPts = totalMax || defaultMax;
    return {
      isCorrect: earned >= Math.ceil(maxPts * 0.6),
      earnedPoints: earned,
      maxPoints: maxPts,
    };
  }

  return { isCorrect: false, earnedPoints: 0, maxPoints: defaultMax };
}

export function hasStudentAnsweredQuestion(q: OnetQuestionData, ans: any): boolean {
  if (ans === undefined || ans === null) return false;
  if (typeof ans === 'number') return true;
  if (typeof ans === 'string') return ans.trim().length > 0;
  if (Array.isArray(ans)) return ans.length > 0;
  if (typeof ans === 'object') {
    if (q.type === 'subjective_essay') {
      return Object.values(ans).some((v) => String(v || '').trim().length > 0);
    }
    if (q.type === 'dropdown' && Array.isArray(q.blanks) && q.blanks.length > 0) {
      return q.blanks.every((b) => String(ans[b.id] ?? '').trim().length > 0);
    }
    return Object.keys(ans).length > 0;
  }
  return false;
}

// ==========================================
// 1. NUMERIC GRID INPUT (ระบายคำตอบที่เป็นตัวเลข - คณิตศาสตร์)
// ==========================================

export function NumericQuestionView({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const current = typeof value === 'string' ? value : value !== undefined ? String(value) : '';
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '.', '-'];
  const cells = current.slice(0, 6).padEnd(6, ' ').split('');

  const handlePadClick = (ch: string) => {
    if (ch === '.' && current.includes('.')) return;
    if (ch === '-' && current.length > 0) return;
    if (current.length >= 10) return;
    onChange(`${current}${ch}`);
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-blue-900">
            กระดาษคำตอบแบบระบายตัวเลข (Numeric Answer)
          </div>
          <span className="text-[11px] text-blue-700">
            พิมพ์ตัวเลขหรือกดแป้นด้านล่าง (รองรับจำนวนเต็มและทศนิยม)
          </span>
        </div>

        {/* Visual O-NET answer boxes */}
        <div className="flex items-center gap-2">
          {cells.map((ch, idx) => (
            <div
              key={idx}
              className={`w-11 h-12 rounded-xl border-2 flex items-center justify-center font-mono text-xl font-extrabold ${
                ch.trim()
                  ? 'border-blue-600 bg-white text-blue-900 shadow-sm'
                  : 'border-dashed border-blue-300 bg-white/60 text-slate-300'
              }`}
            >
              {ch.trim() || '–'}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={current}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^0-9.-]/g, '');
              onChange(cleaned);
            }}
            placeholder="พิมพ์คำตอบที่เป็นตัวเลข เช่น 24 หรือ 12.5"
            className="flex-1 min-w-[200px] px-4 py-2.5 rounded-xl border-2 border-blue-300 bg-white font-mono text-base font-extrabold text-slate-900 focus:outline-none focus:border-blue-600"
          />
          <button
            type="button"
            onClick={() => onChange('')}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            ล้างคำตอบ
          </button>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 pt-1">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handlePadClick(d)}
              className="py-2 rounded-lg bg-white border border-blue-200 hover:bg-blue-600 hover:text-white font-mono font-extrabold text-sm text-slate-800 transition-colors"
            >
              {d}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. TRUE / FALSE (ถูก-ผิด - คณิตศาสตร์)
// ==========================================

export function TrueFalseQuestionView({
  question,
  userAnswer,
  onChange,
}: {
  question: OnetQuestionData;
  userAnswer: Record<string, boolean>;
  onChange: (val: Record<string, boolean>) => void;
}) {
  const items = Array.isArray(question.trueFalseItems) ? question.trueFalseItems : [];

  return (
    <div className="space-y-3">
      <div className="text-xs font-bold text-cyan-800 bg-cyan-50 border border-cyan-200 px-3.5 py-2 rounded-xl">
        พิจารณาข้อความแต่ละข้อ แล้วเลือกคำตอบว่า "ถูก" หรือ "ผิด"
      </div>
      {items.map((item, idx) => {
        const current = userAnswer?.[item.id];
        const statementText = String(item?.statement ?? '');
        return (
          <div
            key={item?.id || idx}
            className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="text-sm font-bold text-slate-900">
              {items.length > 1 && !statementText.trim().startsWith(`${idx + 1}`)
                ? `${idx + 1}) ${statementText}`
                : statementText}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onChange({ ...userAnswer, [item.id]: true })}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1.5 transition-all ${
                  current === true
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                    : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-400'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>ถูก</span>
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...userAnswer, [item.id]: false })}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1.5 transition-all ${
                  current === false
                    ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                    : 'bg-white border-slate-300 text-slate-700 hover:border-rose-400'
                }`}
              >
                <XCircle className="w-4 h-4" />
                <span>ผิด</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ==========================================
// 3. ORDERING (เรียงลำดับ - วิทยาศาสตร์ & อังกฤษ)
// ==========================================

export function OrderingQuestionView({
  question,
  userAnswer,
  onChange,
}: {
  question: OnetQuestionData;
  userAnswer: string[] | undefined;
  onChange: (val: string[]) => void;
}) {
  const safeOrderItems = useMemo(
    () => (Array.isArray(question.orderItems) ? question.orderItems.map((x) => String(x ?? '')).filter(Boolean) : []),
    [question.orderItems]
  );

  const initialShuffled = useMemo(() => {
    const orderIdx = deterministicShuffleIndices(question.instanceId || question.id, safeOrderItems.length);
    return orderIdx.map((i) => safeOrderItems[i]);
  }, [question.id, question.instanceId, safeOrderItems]);

  const currentList =
    Array.isArray(userAnswer) && userAnswer.length === safeOrderItems.length
      ? userAnswer.map((x) => String(x ?? ''))
      : initialShuffled;

  useEffect(() => {
    if (!Array.isArray(userAnswer) || userAnswer.length !== initialShuffled.length) {
      if (initialShuffled.length > 0) {
        onChange(initialShuffled);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id, question.instanceId]);

  const moveItem = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= currentList.length) return;
    const copy = [...currentList];
    const tmp = copy[index];
    copy[index] = copy[nextIdx];
    copy[nextIdx] = tmp;
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-violet-50 border border-violet-200 px-3.5 py-2.5 rounded-xl text-xs text-violet-900">
        <div className="space-y-0.5">
          <div className="font-bold">
            กดปุ่มลูกศรขึ้น/ลง เพื่อจัดเรียงลำดับที่ 1 ถึง {currentList.length} ให้ถูกต้อง
          </div>
          {Number(question.maxScore) > 1 && (
            <div className="text-[11px] font-semibold text-violet-800">
              เกณฑ์คะแนน: ข้อนี้คิดคะแนนรวมทั้งข้อ {question.maxScore} คะแนน (ไม่มีคะแนนย่อย — ต้องเรียงถูกครบทุกตำแหน่ง ผิดตำแหน่งเดียวได้ 0 คะแนน)
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => onChange(initialShuffled)}
          className="text-violet-700 hover:underline font-bold flex items-center gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>รีเซ็ตลำดับเริ่มต้น</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {currentList.map((text, idx) => (
          <div
            key={`${idx}-${String(text).slice(0, 12)}`}
            className="p-3.5 rounded-2xl border-2 border-slate-200 bg-white flex items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-violet-600 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                {idx + 1}
              </span>
              <span className="text-sm font-semibold text-slate-800">{text}</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveItem(idx, -1)}
                className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-violet-50 hover:border-violet-300 disabled:opacity-35 text-slate-700"
                title="เลื่อนขึ้น"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={idx === currentList.length - 1}
                onClick={() => moveItem(idx, 1)}
                className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-violet-50 hover:border-violet-300 disabled:opacity-35 text-slate-700"
                title="เลื่อนลง"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// 4. COMPLEX MULTIPLE CHOICE (ปรนัยเลือกตอบเชิงซ้อน - วิทยาศาสตร์)
// ==========================================

export function ComplexMcQuestionView({
  question,
  userAnswer,
  onChange,
}: {
  question: OnetQuestionData;
  userAnswer: string[] | undefined;
  onChange: (val: string[]) => void;
}) {
  const options = question.complexOptions || [];
  const selectedIds = Array.isArray(userAnswer) ? userAnswer : [];

  const toggleId = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs text-emerald-900">
        <span className="font-bold">
          ข้อสอบปรนัยเลือกตอบเชิงซ้อน (สามารถติ๊กเลือกคำตอบที่ถูกต้องได้มากกว่า 1 ข้อ)
        </span>
        <span className="font-extrabold">เลือกแล้ว {selectedIds.length} ข้อ</span>
      </div>

      <div className="space-y-2.5">
        {options.map((opt, idx) => {
          const checked = selectedIds.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => toggleId(opt.id)}
              className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-center gap-3.5 ${
                checked
                  ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 shadow-sm'
                  : 'border-slate-200 hover:border-emerald-300 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <span
                className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 ${
                  checked
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-white border-slate-300 text-transparent'
                }`}
              >
                <Check className="w-4 h-4" />
              </span>
              <span className="font-bold text-xs text-slate-500 shrink-0">({idx + 1})</span>
              <div className="space-y-2 flex-1">
                {opt.text && <div className="text-sm sm:text-base font-medium">{opt.text}</div>}
                {opt.image && (
                  <img
                    src={opt.image}
                    alt={`ตัวเลือก ${idx + 1}`}
                    className="max-h-36 rounded-xl border border-slate-200 bg-white p-1 object-contain"
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ==========================================
// 5. SUBJECTIVE ESSAY (อัตนัย ภาษาไทย ข้อ 30.1 10 คะแนน + ข้อ 30.2 20 คะแนน)
// ==========================================

export function SubjectiveEssayQuestionView({
  question,
  userAnswer,
  onChange,
}: {
  question: OnetQuestionData;
  userAnswer: Record<string, string>;
  onChange: (val: Record<string, string>) => void;
}) {
  const parts = question.essayParts || [];

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 border border-amber-200 px-4 py-2.5 rounded-xl text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold">
          ข้อสอบอัตนัย 1 ข้อใหญ่ แบ่งเป็น {parts.length} ข้อย่อย (รวม{' '}
          {parts.reduce((acc, p) => acc + (p.maxScore || 0), 0)} คะแนน)
        </span>
        <span>ระบบจะประเมินคะแนนเบื้องต้นจากความครบถ้วนและประเด็นสำคัญ พร้อมบันทึกให้ครูตรวจเพิ่มเติม</span>
      </div>

      {parts.map((part) => {
        const text = userAnswer?.[part.id] || '';
        return (
          <div
            key={part.id}
            className="p-4 rounded-2xl border-2 border-amber-200/80 bg-white space-y-2.5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-slate-900">{part.label}</span>
              <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-extrabold">
                คะแนนเต็ม {part.maxScore} คะแนน
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              {part.prompt}
            </p>
            <textarea
              rows={part.maxScore >= 20 ? 5 : 4}
              value={text}
              onChange={(e) => onChange({ ...(userAnswer || {}), [part.id]: e.target.value })}
              placeholder={`พิมพ์คำตอบ ${part.label} ที่นี่...`}
              className="w-full p-3.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>จำนวนตัวอักษร: {text.trim().length} ตัวอักษร</span>
              <span>คำแนะนำ: เขียนด้วยภาษาไทยระดับทางการ ถูกต้องตามหลักการสะกดคำ</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ==========================================
// 6. RESULT REVIEW DIFF RENDERER FOR NEW FORMATS
// ==========================================

export function OnetQuestionReviewDiff({
  question,
  userAnswer,
  isCorrect,
}: {
  question: OnetQuestionData;
  userAnswer: any;
  isCorrect: boolean;
}) {
  if (question.type === 'numeric') {
    return (
      <div className="space-y-1">
        <div className="text-slate-600">
          คำตอบของคุณ (ระบายตัวเลข):{' '}
          <strong className={isCorrect ? 'text-emerald-700' : 'text-rose-600'}>
            {userAnswer !== undefined && String(userAnswer).trim() !== '' ? String(userAnswer) : 'ไม่ได้ตอบ'}
          </strong>
        </div>
        <div className="text-emerald-700 font-bold">
          เฉลยที่ถูกต้อง: {question.numericAnswer}
        </div>
      </div>
    );
  }

  if (question.type === 'true_false') {
    const items = question.trueFalseItems || [];
    const map = typeof userAnswer === 'object' && userAnswer !== null ? userAnswer : {};
    return (
      <div className="space-y-1.5">
        <div className="font-bold text-slate-700">เปรียบเทียบคำตอบ (ถูก-ผิด):</div>
        {items.map((item) => {
          const picked = map[item.id];
          const ok = picked === item.correct;
          return (
            <div key={item.id} className="text-slate-700 flex flex-wrap items-center gap-1.5">
              <span>• {item.statement} ➔</span>
              <span className={`font-bold ${ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                คุณตอบ: {picked === true ? 'ถูก' : picked === false ? 'ผิด' : 'ไม่ได้ตอบ'}
              </span>
              {!ok && (
                <span className="font-bold text-emerald-700">
                  (เฉลย: {item.correct ? 'ถูก' : 'ผิด'})
                </span>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (question.type === 'ordering') {
    const expected = question.orderItems || [];
    const submitted: string[] = Array.isArray(userAnswer) ? userAnswer : [];
    const extractCode = (s: string) => {
      const m = String(s || '').trim().match(/^([A-Za-zก-ฮ0-9]+)\./);
      return m ? m[1] : '';
    };
    const expectedCodes = expected.map(extractCode);
    const submittedCodes = submitted.map(extractCode);
    const hasLetterCodes = expectedCodes.length > 0 && expectedCodes.every(Boolean);

    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-slate-700">เปรียบเทียบลำดับของคุณกับเฉลย:</div>
          {hasLetterCodes && (
            <div className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-violet-50 border border-violet-200 text-violet-800">
              ลำดับที่ถูกต้อง: {expectedCodes.join(' - ')}
              {submittedCodes.length === expected.length && submittedCodes.every(Boolean)
                ? ` • คุณเรียง: ${submittedCodes.join(' - ')}`
                : ''}
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <div className="font-bold text-slate-600">ลำดับที่คุณเรียง:</div>
            {submitted.length === 0 ? (
              <div className="text-rose-600">ไม่ได้เรียงลำดับ</div>
            ) : (
              submitted.map((s, i) => (
                <div
                  key={i}
                  className={s === expected[i] ? 'text-emerald-700 font-semibold' : 'text-rose-600'}
                >
                  {i + 1}. {s}
                </div>
              ))
            )}
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1">
            <div className="font-bold text-emerald-800">ลำดับที่ถูกต้อง:</div>
            {expected.map((s, i) => (
              <div key={i} className="text-emerald-900 font-medium">
                {i + 1}. {s}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (question.type === 'complex_mc') {
    const opts = question.complexOptions || [];
    const selectedIds: string[] = Array.isArray(userAnswer) ? userAnswer : [];
    return (
      <div className="space-y-1.5">
        <div className="font-bold text-slate-700">ผลการเลือกตอบเชิงซ้อน:</div>
        {opts.map((opt, idx) => {
          const picked = selectedIds.includes(opt.id);
          return (
            <div key={opt.id} className="text-xs flex flex-wrap items-center gap-1.5">
              <span>({idx + 1}) {opt.text}</span>
              {opt.image && (
                <img
                  src={opt.image}
                  alt={`ตัวเลือก ${idx + 1}`}
                  className="max-h-16 rounded-lg border border-slate-200 bg-white p-0.5 object-contain"
                />
              )}
              <span
                className={`px-2 py-0.5 rounded font-bold ${
                  picked === opt.isCorrect
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {picked ? 'คุณเลือก' : 'ไม่เลือก'} • เฉลย: {opt.isCorrect ? 'ต้องเลือก' : 'ไม่เลือก'}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  if (question.type === 'subjective_essay') {
    const parts = question.essayParts || [];
    const map = typeof userAnswer === 'object' && userAnswer !== null ? userAnswer : {};
    return (
      <div className="space-y-2.5">
        <div className="font-bold text-slate-700">คำตอบอัตนัยและการประเมินคะแนนเบื้องต้น:</div>
        {parts.map((part) => {
          const text = String(map[part.id] || '');
          const pts = evaluateEssayPartScore(part, text);
          return (
            <div
              key={part.id}
              className="p-3 rounded-xl bg-amber-50/50 border border-amber-200 space-y-1 text-xs"
            >
              <div className="flex items-center justify-between font-extrabold text-amber-900">
                <span>{part.label}</span>
                <span>
                  ประเมินเบื้องต้น: {pts} / {part.maxScore} คะแนน
                </span>
              </div>
              <div className="text-slate-700 bg-white p-2 rounded-lg border border-slate-200 whitespace-pre-line">
                {text.trim() ? text : '(ไม่ได้เขียนตอบ)'}
              </div>
              <div className="text-emerald-800">
                <strong>แนวทางการให้คะแนน:</strong> {part.sampleGuideline}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return null;
}
