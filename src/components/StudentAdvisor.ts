export interface AdvisorQuestionRef {
  id: string;
  subject: string;
  standard: string;
  type?: string;
}

export interface AdvisorDetailRef {
  questionId: string;
  isCorrect: boolean;
}

export interface AdvisorResultRef {
  id: string;
  studentId: string;
  subject: string;
  examSetId: string;
  date: string;
  score: number;
  total: number;
  percentage: number;
  timeSpentSec: number;
  details: AdvisorDetailRef[];
  examSnapshot?: AdvisorQuestionRef[];
}

export interface StandardBreakdown {
  standard: string;
  correct: number;
  total: number;
  accuracy: number;
}

export type AdvisorFormatType =
  | 'mc'
  | 'numeric'
  | 'true_false'
  | 'ordering'
  | 'complex_mc'
  | 'subjective_essay'
  | 'dnd'
  | 'dropdown';

export interface FormatBreakdown {
  type: AdvisorFormatType;
  label: string;
  correct: number;
  total: number;
  accuracy: number;
}

export interface SingleExamAdvice {
  qualityLevel: 'ดีเยี่ยม' | 'ผ่านเกณฑ์' | 'ควรพัฒนาเร่งด่วน';
  badgeTone: 'emerald' | 'indigo' | 'rose';
  headline: string;
  pacingComment: string;
  strongStandards: StandardBreakdown[];
  weakStandards: StandardBreakdown[];
  allStandards: StandardBreakdown[];
  formatBreakdown: FormatBreakdown[];
  actionSteps: string[];
}

export interface OverallStudentAdvice {
  readinessLabel: string;
  overallHeadline: string;
  trendComment: string;
  strongestSubjectName: string | null;
  prioritySubjectName: string | null;
  weakStandardsOverall: Array<StandardBreakdown & { subjectName: string }>;
  studyPlanSteps: string[];
}

const SUBJECT_LABEL_MAP: Record<string, string> = {
  math: 'คณิตศาสตร์',
  sci: 'วิทยาศาสตร์',
  thai: 'ภาษาไทย',
  eng: 'ภาษาอังกฤษ',
};

const FORMAT_LABELS: Record<AdvisorFormatType, string> = {
  mc: 'ปรนัย 4 ตัวเลือก',
  numeric: 'ระบายตัวเลข',
  true_false: 'ถูก-ผิด',
  ordering: 'เรียงลำดับ',
  complex_mc: 'ปรนัยเลือกตอบเชิงซ้อน',
  subjective_essay: 'อัตนัย (เขียนตอบ)',
  dropdown: 'เลือกเติมคำ (Dropdown)',
  dnd: 'ลากวางจับคู่ (Drag & Drop)',
};

const ALL_FORMAT_KEYS: AdvisorFormatType[] = [
  'mc',
  'numeric',
  'true_false',
  'ordering',
  'complex_mc',
  'subjective_essay',
  'dropdown',
  'dnd',
];

function normalizeAdvisorType(raw?: string): AdvisorFormatType {
  if (raw && (ALL_FORMAT_KEYS as string[]).includes(raw)) {
    return raw as AdvisorFormatType;
  }
  return 'mc';
}

export function buildSingleExamAdvice(
  result: AdvisorResultRef,
  allQuestions: AdvisorQuestionRef[] = []
): SingleExamAdvice {
  const questionPool = result.examSnapshot && result.examSnapshot.length > 0
    ? result.examSnapshot
    : allQuestions;

  const byStd: Record<string, { correct: number; total: number }> = {};
  const byType: Record<AdvisorFormatType, { correct: number; total: number }> = {
    mc: { correct: 0, total: 0 },
    numeric: { correct: 0, total: 0 },
    true_false: { correct: 0, total: 0 },
    ordering: { correct: 0, total: 0 },
    complex_mc: { correct: 0, total: 0 },
    subjective_essay: { correct: 0, total: 0 },
    dropdown: { correct: 0, total: 0 },
    dnd: { correct: 0, total: 0 },
  };

  result.details.forEach((detail, idx) => {
    const q =
      (result.examSnapshot && result.examSnapshot[idx]) ||
      questionPool.find((item) => item.id === detail.questionId);
    const std = q?.standard || 'มาตรฐาน O-NET ม.3';
    if (!byStd[std]) byStd[std] = { correct: 0, total: 0 };
    byStd[std].total += 1;
    if (detail.isCorrect) byStd[std].correct += 1;

    const qType = normalizeAdvisorType(q?.type);
    byType[qType].total += 1;
    if (detail.isCorrect) byType[qType].correct += 1;
  });

  const allStandards: StandardBreakdown[] = Object.entries(byStd).map(([standard, stat]) => ({
    standard,
    correct: stat.correct,
    total: stat.total,
    accuracy: stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0,
  }));

  const formatBreakdown: FormatBreakdown[] = ALL_FORMAT_KEYS
    .filter((t) => byType[t].total > 0)
    .map((t) => ({
      type: t,
      label: FORMAT_LABELS[t],
      correct: byType[t].correct,
      total: byType[t].total,
      accuracy: Math.round((byType[t].correct / byType[t].total) * 100),
    }));

  const strongStandards = allStandards.filter((s) => s.accuracy >= 70);
  const weakStandards = allStandards
    .filter((s) => s.accuracy < 70)
    .sort((a, b) => a.accuracy - b.accuracy);

  const subjectName = SUBJECT_LABEL_MAP[result.subject] || 'รายวิชานี้';
  const secPerQ = result.total > 0 ? Math.round(result.timeSpentSec / result.total) : 0;

  let qualityLevel: SingleExamAdvice['qualityLevel'] = 'ควรพัฒนาเร่งด่วน';
  let badgeTone: SingleExamAdvice['badgeTone'] = 'rose';
  let headline = `ผลการสอบวิชา${subjectName} ครั้งนี้ได้ ${result.percentage}% ยังต่ำกว่าเกณฑ์เป้าหมาย (60%) ควรทบทวนเนื้อหาพื้นฐานและฝึกทำโจทย์ซ้ำในตัวชี้วัดที่พลาด`;

  if (result.percentage >= 80) {
    qualityLevel = 'ดีเยี่ยม';
    badgeTone = 'emerald';
    headline = `ยอดเยี่ยมมาก! ทำคะแนนวิชา${subjectName} ได้ ${result.percentage}% แสดงถึงความเข้าใจในตัวชี้วัดหลักเป็นอย่างดี พร้อมต่อยอดทำข้อสอบระดับวิเคราะห์ขั้นสูง`;
  } else if (result.percentage >= 60) {
    qualityLevel = 'ผ่านเกณฑ์';
    badgeTone = 'indigo';
    headline = `ทำได้ดี ผ่านเกณฑ์มาตรฐาน (${result.percentage}%) ในวิชา${subjectName} หากเก็บจุดพลาดเล็กน้อยในบางตัวชี้วัดจะสามารถขยับคะแนนขึ้นสู่ระดับดีเยี่ยม (80%+) ได้`;
  }

  let pacingComment = `ใช้เวลาเฉลี่ยข้อละ ${secPerQ} วินาที อยู่ในเกณฑ์สมดุลและบริหารเวลาได้ดี`;
  if (secPerQ > 0 && secPerQ < 15 && result.percentage < 65) {
    pacingComment = `ใช้เวลาเฉลี่ยเพียงข้อละ ${secPerQ} วินาที ซึ่งค่อนข้างเร็วเกินไป แนะนำให้อ่านโจทย์และตรวจสอบตัวลวงให้รอบคอบก่อนกดตอบ`;
  } else if (secPerQ > 120) {
    pacingComment = `ใช้เวลาเฉลี่ยข้อละ ${secPerQ} วินาที ค่อนข้างนาน ควรฝึกจับเวลาทำข้อสอบเพื่อให้ทันเวลาสนามสอบจริง O-NET`;
  }

  const actionSteps: string[] = [];
  if (weakStandards.length > 0) {
    actionSteps.push(
      `เร่งทบทวนตัวชี้วัดที่ตอบถูกน้อย ได้แก่ ${weakStandards
        .slice(0, 2)
        .map((w) => `${w.standard} (${w.accuracy}%)`)
        .join(', ')} พร้อมอ่านคำอธิบายเฉลยด้านล่างทุกข้อที่ผิด`
    );
  } else {
    actionSteps.push(
      `รักษาความแม่นยำทุกตัวชี้วัดในวิชา${subjectName} และลองท้าทายตัวเองด้วยชุดข้อสอบจริง O-NET ปีล่าสุด (2567–2568)`
    );
  }

  const weakFormat = [...formatBreakdown]
    .filter((f) => f.accuracy < 70)
    .sort((a, b) => a.accuracy - b.accuracy)[0];
  if (weakFormat) {
    if (weakFormat.type === 'dnd') {
      actionSteps.push(
        `รูปแบบข้อสอบที่ควรฝึกเพิ่ม: ${weakFormat.label} (ถูก ${weakFormat.correct}/${weakFormat.total} ข้อ) แนะนำให้จับคู่ข้อที่มั่นใจที่สุดก่อนแล้วตัดตัวเลือกที่เหลือ`
      );
    } else if (weakFormat.type === 'dropdown') {
      actionSteps.push(
        `รูปแบบข้อสอบที่ควรฝึกเพิ่ม: ${weakFormat.label} (ถูก ${weakFormat.correct}/${weakFormat.total} ข้อ) ควรอ่านบริบททั้งประโยคก่อนเลือกเติมคำลงในช่องว่าง`
      );
    } else if (weakFormat.type === 'numeric') {
      actionSteps.push(
        `รูปแบบข้อสอบที่ควรฝึกเพิ่ม: ${weakFormat.label} (ถูก ${weakFormat.correct}/${weakFormat.total} ข้อ) ฝึกทวนขั้นตอนคำนวณและตรวจสอบหน่วย/ทศนิยมก่อนระบายตัวเลข`
      );
    } else if (weakFormat.type === 'true_false') {
      actionSteps.push(
        `รูปแบบข้อสอบที่ควรฝึกเพิ่ม: ${weakFormat.label} (ถูก ${weakFormat.correct}/${weakFormat.total} ข้อ) ตรวจสอบเงื่อนไขข้อยกเว้นและบทนิยามให้ชัดเจนทุกข้อย่อย`
      );
    } else if (weakFormat.type === 'ordering') {
      actionSteps.push(
        `รูปแบบข้อสอบที่ควรฝึกเพิ่ม: ${weakFormat.label} (ถูก ${weakFormat.correct}/${weakFormat.total} ข้อ) จับลำดับเหตุการณ์/ขั้นตอนเริ่มต้นและขั้นตอนสุดท้ายก่อนเรียงตัวกลาง`
      );
    } else if (weakFormat.type === 'complex_mc') {
      actionSteps.push(
        `รูปแบบข้อสอบที่ควรฝึกเพิ่ม: ${weakFormat.label} (ถูก ${weakFormat.correct}/${weakFormat.total} ข้อ) พิจารณาความถูกต้องแยกทีละตัวเลือกอย่างอิสระเพราะอาจมีคำตอบถูกมากกว่า 1 ข้อ`
      );
    } else if (weakFormat.type === 'subjective_essay') {
      actionSteps.push(
        `รูปแบบข้อสอบที่ควรฝึกเพิ่ม: ${weakFormat.label} ฝึกสรุปใจความสำคัญตามรูปแบบย่อความ (ข้อ 30.1) และเขียนเหตุผลสนับสนุนจุดยืนให้ชัดเจน (ข้อ 30.2)`
      );
    } else {
      actionSteps.push(
        `รูปแบบข้อสอบที่ควรฝึกเพิ่ม: ${weakFormat.label} (ถูก ${weakFormat.correct}/${weakFormat.total} ข้อ) แนะนำให้ใช้วิธีตัดตัวลวงที่ไม่สมเหตุสมผลออกทีละข้อ`
      );
    }
  } else {
    actionSteps.push(
      result.percentage >= 75
        ? `ทำได้ดีทุกรูปแบบข้อสอบ! เปิดเมนู "สรุปสูตร & ตัวชี้วัด O-NET" เพื่อเช็กสูตรลัดและรักษาความแม่นยำ`
        : `ทบทวนสรุปสาระสำคัญในเมนู "สรุปสูตร & ตัวชี้วัด O-NET" วิชา${subjectName} แล้วกลับมาทดสอบซ้ำอีก 1 รอบ`
    );
  }

  actionSteps.push(pacingComment);

  return {
    qualityLevel,
    badgeTone,
    headline,
    pacingComment,
    strongStandards,
    weakStandards,
    allStandards,
    formatBreakdown,
    actionSteps,
  };
}

export function buildOverallStudentAdvice(
  studentResults: AdvisorResultRef[],
  allQuestions: AdvisorQuestionRef[]
): OverallStudentAdvice {
  if (studentResults.length === 0) {
    return {
      readinessLabel: 'รอการประเมินผลครั้งแรก',
      overallHeadline:
        'ยังไม่มีประวัติการทำข้อสอบในระบบ แนะนำให้เริ่มทำข้อสอบจริง O-NET ปี 66–68 หรือคลังข้อสอบครูอย่างน้อยวิชาละ 1 ชุด เพื่อวิเคราะห์จุดแข็งและตัวชี้วัดที่ควรพัฒนา',
      trendComment: 'เริ่มต้นทำข้อสอบเพื่อสะสมคะแนน XP และปลดล็อกรายงานวิเคราะห์รายตัวชี้วัด',
      strongestSubjectName: null,
      prioritySubjectName: null,
      weakStandardsOverall: [],
      studyPlanSteps: [
        'เริ่มทำข้อสอบในวิชาที่ถนัดก่อนเพื่อสร้างความมั่นใจและเก็บคะแนน XP แรก',
        'สลับฝึกทำข้อสอบครบทั้ง 4 วิชาหลัก (คณิต วิทย์ ไทย อังกฤษ) เพื่อดูค่าเฉลี่ยภาพรวม',
        'อ่านคู่มือ "สรุปสูตร & ตัวชี้วัด O-NET" ก่อนลงมือทำข้อสอบจริง',
      ],
    };
  }

  const overallAvg = Math.round(
    studentResults.reduce((acc, r) => acc + r.percentage, 0) / studentResults.length
  );

  // Subject averages
  const subSummary = Object.keys(SUBJECT_LABEL_MAP)
    .map((subId) => {
      const arr = studentResults.filter((r) => r.subject === subId);
      const avg =
        arr.length > 0
          ? Math.round(arr.reduce((a, b) => a + b.percentage, 0) / arr.length)
          : null;
      return { subId, name: SUBJECT_LABEL_MAP[subId], avg, count: arr.length };
    })
    .filter((s): s is { subId: string; name: string; avg: number; count: number } => s.avg !== null);

  const sortedByScore = [...subSummary].sort((a, b) => b.avg - a.avg);
  const strongestSubjectName = sortedByScore[0]?.name || null;
  const weakestSub = sortedByScore[sortedByScore.length - 1];
  const prioritySubjectName =
    weakestSub && weakestSub.avg < 75 ? weakestSub.name : sortedByScore[sortedByScore.length - 1]?.name || null;

  // Missing subjects
  const untestedSubjects = Object.keys(SUBJECT_LABEL_MAP)
    .filter((subId) => !studentResults.some((r) => r.subject === subId))
    .map((subId) => SUBJECT_LABEL_MAP[subId]);

  // Trend analysis
  let trendComment = 'ทำข้อสอบไปแล้ว 1 ครั้ง ลองทำต่อเนื่องอีก 2-3 ครั้งเพื่อติดตามกราฟพัฒนาการ';
  if (studentResults.length >= 2) {
    const latest = studentResults[studentResults.length - 1].percentage;
    const prevAvg =
      studentResults
        .slice(0, -1)
        .reduce((a, b) => a + b.percentage, 0) /
      (studentResults.length - 1);
    const diff = Math.round(latest - prevAvg);
    if (diff >= 5) {
      trendComment = `พัฒนาการดีขึ้นชัดเจน (+${diff}% เทียบกับค่าเฉลี่ยครั้งก่อนหน้า) รักษาวินัยการฝึกฝนต่อเนื่อง!`;
    } else if (diff <= -5) {
      trendComment = `คะแนนรอบล่าสุดลดลงจากค่าเฉลี่ยเดิม (${diff}%) อาจเกิดจากความยากของชุดข้อสอบ แนะนำให้ทบทวนข้อที่ผิดอย่างละเอียด`;
    } else {
      trendComment = 'คะแนนมีความสม่ำเสมอ หากเน้นทบทวนตัวชี้วัดที่ผิดซ้ำจะช่วยให้คะแนนก้าวกระโดด';
    }
  }

  // Weak standards across all attempts
  const stdMap: Record<string, { subject: string; correct: number; total: number }> = {};
  studentResults.forEach((res) => {
    const pool = res.examSnapshot && res.examSnapshot.length > 0 ? res.examSnapshot : allQuestions;
    res.details.forEach((d, idx) => {
      const q = (res.examSnapshot && res.examSnapshot[idx]) || pool.find((item) => item.id === d.questionId);
      if (!q) return;
      const key = `${q.subject}::${q.standard}`;
      if (!stdMap[key]) stdMap[key] = { subject: q.subject, correct: 0, total: 0 };
      stdMap[key].total += 1;
      if (d.isCorrect) stdMap[key].correct += 1;
    });
  });

  const weakStandardsOverall = Object.entries(stdMap)
    .map(([key, stat]) => ({
      standard: key.split('::')[1],
      subjectName: SUBJECT_LABEL_MAP[stat.subject] || stat.subject,
      correct: stat.correct,
      total: stat.total,
      accuracy: Math.round((stat.correct / stat.total) * 100),
    }))
    .filter((item) => item.accuracy < 65)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 4);

  let readinessLabel = 'กำลังสร้างพื้นฐาน (ต่ำกว่า 60%)';
  let overallHeadline = `คะแนนเฉลี่ยรวมทุกครั้งอยู่ที่ ${overallAvg}% จากการทดสอบ ${studentResults.length} ครั้ง ควรเน้นปูพื้นฐานในตัวชี้วัดหลักให้แม่นยำขึ้นก่อนสอบจริง`;
  if (overallAvg >= 80) {
    readinessLabel = 'พร้อมสอบระดับดีเยี่ยม (80%+)';
    overallHeadline = `คะแนนเฉลี่ยรวม ${overallAvg}% จาก ${studentResults.length} ครั้ง อยู่ในเกณฑ์พร้อมมากสำหรับสนามสอบ O-NET จริง`;
  } else if (overallAvg >= 60) {
    readinessLabel = 'พร้อมสอบตามเกณฑ์มาตรฐาน (60–79%)';
    overallHeadline = `คะแนนเฉลี่ยรวม ${overallAvg}% จาก ${studentResults.length} ครั้ง ผ่านเกณฑ์มาตรฐานแล้ว สามารถติวเข้มตัวชี้วัดจุดอ่อนเพื่อลุ้นคะแนน 80%+ ได้`;
  }

  const studyPlanSteps: string[] = [];
  if (untestedSubjects.length > 0) {
    studyPlanSteps.push(`ยังไม่ได้ทดสอบวิชา: ${untestedSubjects.join(', ')} ควรลองทำอย่างน้อยวิชาละ 1 ชุดเพื่อประเมินความพร้อมครบ 4 วิชา`);
  }
  if (weakStandardsOverall.length > 0) {
    studyPlanSteps.push(
      `จัดลำดับความสำคัญทบทวนตัวชี้วัดจุดอ่อน ได้แก่ ${weakStandardsOverall
        .slice(0, 2)
        .map((w) => `${w.subjectName} (${w.standard} - ${w.accuracy}%)`)
        .join(' และ ')}`
    );
  }
  if (prioritySubjectName) {
    studyPlanSteps.push(`แบ่งเวลาฝึกทำชุด Pre O-NET ในวิชา${prioritySubjectName} เพิ่มขึ้นเป็นพิเศษ เพื่อยกระดับคะแนนเฉลี่ยรวม`);
  }
  studyPlanSteps.push(trendComment);

  return {
    readinessLabel,
    overallHeadline,
    trendComment,
    strongestSubjectName,
    prioritySubjectName,
    weakStandardsOverall,
    studyPlanSteps,
  };
}
