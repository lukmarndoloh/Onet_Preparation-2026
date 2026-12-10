export type OnetQuestionType =
  | 'mc'
  | 'numeric'
  | 'true_false'
  | 'ordering'
  | 'complex_mc'
  | 'subjective_essay'
  | 'dnd'
  | 'dropdown';

export interface QuestionPairSpec {
  id: string;
  left: string;
  right: string;
}

export interface QuestionBlankSpec {
  id: string;
  options: string[];
  correct: string;
}

export interface TrueFalseSubItem {
  id: string;
  statement: string;
  correct: boolean;
}

export const MAX_CUSTOM_EXAM_QUESTIONS = 40;

export interface ComplexMcOption {
  id: string;
  text: string;
  isCorrect: boolean;
  image?: string;
}

export interface EssayPartSpec {
  id: string;
  label: string;
  prompt: string;
  maxScore: number;
  rubricKeywords: string[];
  sampleGuideline: string;
}

export interface OnetQuestionData {
  id: string;
  instanceId?: string;
  subject: string;
  examSetId: string;
  type: OnetQuestionType | string;
  standard: string;
  difficultyTarget?: string;
  itemNumber?: number;
  maxScore?: number;
  question: string;
  questionImage?: string;
  options?: string[];
  optionImages?: Array<string | null>;
  needsQuestionImage?: boolean;
  needsOptionImages?: boolean;
  imageRequirementNote?: string;
  imageGroupKey?: string;
  sectionTitle?: string;
  correctAnswer?: number;
  pairs?: QuestionPairSpec[];
  template?: string;
  blanks?: QuestionBlankSpec[];
  numericAnswer?: string;
  numericTolerance?: number;
  trueFalseItems?: TrueFalseSubItem[];
  orderItems?: string[];
  complexOptions?: ComplexMcOption[];
  essayParts?: EssayPartSpec[];
  explanation: string;
}

export interface SubjectFormatQuota {
  type: OnetQuestionType;
  label: string;
  shortLabel: string;
  count: number;
  note?: string;
}

export interface SubjectPartSpec {
  id: string;
  title: string;
  thaiTitle: string;
  rangeLabel: string;
  startItem: number;
  endItem: number;
  count: number;
  maxScore: number;
}

export interface SubjectOnet2568Spec {
  subject: 'thai' | 'math' | 'sci' | 'eng';
  subjectName: string;
  totalQuestions: number;
  durationMinutes: number;
  maxScore?: number;
  pointsPerQuestion?: number;
  scoreDecimalPlaces?: number;
  formats: SubjectFormatQuota[];
  parts?: SubjectPartSpec[];
  summaryText: string;
}

export const QUESTION_TYPE_META: Record<
  OnetQuestionType,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    description: string;
  }
> = {
  mc: {
    label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
    shortLabel: 'ปรนัย 4 ตัวเลือก',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    description: 'เลือกคำตอบที่ถูกต้องที่สุดเพียง 1 ข้อ จากตัวเลือก ก–ง',
  },
  numeric: {
    label: 'ระบายคำตอบที่เป็นตัวเลข',
    shortLabel: 'ระบายตัวเลข',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    description: 'คำนวณและระบายคำตอบเป็นจำนวนเต็มหรือทศนิยมลงในกระดาษคำตอบ',
  },
  true_false: {
    label: 'ถูก-ผิด',
    shortLabel: 'ถูก-ผิด',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    description: 'พิจารณาข้อความหรือเงื่อนไขทางคณิตศาสตร์แล้วเลือก "ถูก" หรือ "ผิด"',
  },
  ordering: {
    label: 'เรียงลำดับ',
    shortLabel: 'เรียงลำดับ',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    description: 'จัดเรียงขั้นตอน เหตุการณ์ หรือลำดับข้อความจาก 1 ไปจนครบอย่างถูกต้อง',
  },
  complex_mc: {
    label: 'ปรนัยเลือกตอบเชิงซ้อน',
    shortLabel: 'เลือกตอบเชิงซ้อน',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'เลือกคำตอบที่ถูกต้องตามเงื่อนไข (สามารถเลือกคำตอบที่ถูกได้มากกว่า 1 ข้อ)',
  },
  subjective_essay: {
    label: 'อัตนัย (เขียนตอบ 2 ข้อย่อย)',
    shortLabel: 'อัตนัย (30.1 + 30.2)',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    description: 'ข้อ 30.1 เขียนย่อความ (10 คะแนน) และข้อ 30.2 แสดงความคิดเห็น (20 คะแนน)',
  },
  dnd: {
    label: 'ลากวางจับคู่ (Drag & Drop)',
    shortLabel: 'ลากวางจับคู่',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    description: 'ลากวางจับคู่ความสัมพันธ์ระหว่างหัวข้อซ้ายและขวา',
  },
  dropdown: {
    label: 'เลือกเติมคำ (Dropdown)',
    shortLabel: 'เลือกเติมคำ',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    description: 'เลือกคำหรือพจน์เติมในช่องว่างของประโยคหรือสมการ',
  },
};

export const ONET_EXAM_DURATION_MINUTES = 60;
export const ONET_EXAM_DURATION_SECONDS = 60 * 60; // 1 ชั่วโมง (3,600 วินาที) ต่อรายวิชา

export const ONET_2568_ENG_TOTAL_QUESTIONS = 32;
export const ONET_2568_ENG_DURATION_MINUTES = 90;
export const ONET_2568_ENG_TOTAL_SCORE = 100;
export const ONET_2568_ENG_POINTS_PER_ITEM = 3.125;

export const ONET_2568_ENG_PARTS_SPEC: SubjectPartSpec[] = [
  {
    id: 'part1',
    title: 'Part 1: Listening and Speaking',
    thaiTitle: 'การฟังและการพูด',
    rangeLabel: 'ข้อที่ 1–9',
    startItem: 1,
    endItem: 9,
    count: 9,
    maxScore: 28.125,
  },
  {
    id: 'part2',
    title: 'Part 2: Reading',
    thaiTitle: 'การอ่าน',
    rangeLabel: 'ข้อที่ 10–23',
    startItem: 10,
    endItem: 23,
    count: 14,
    maxScore: 43.75,
  },
  {
    id: 'part3',
    title: 'Part 3: Writing',
    thaiTitle: 'การเขียนและไวยากรณ์',
    rangeLabel: 'ข้อที่ 24–32',
    startItem: 24,
    endItem: 32,
    count: 9,
    maxScore: 28.125,
  },
];

export const PRACTICE_EXAM_QUESTION_COUNT = 20;
export const PRACTICE_EXAM_DURATION_MINUTES = 40;
export const PRACTICE_EXAM_DURATION_SECONDS = 40 * 60; // 40 นาที (2,400 วินาที) สำหรับโหมดฝึกฝน

export const ONET_2568_BLUEPRINT_SPEC: Record<
  'thai' | 'math' | 'sci' | 'eng',
  SubjectOnet2568Spec
> = {
  thai: {
    subject: 'thai',
    subjectName: 'ภาษาไทย',
    totalQuestions: 30,
    durationMinutes: 60,
    formats: [
      {
        type: 'mc',
        label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
        shortLabel: 'ปรนัย 4 ตัวเลือก',
        count: 29,
        note: 'ข้อ 1–29',
      },
      {
        type: 'subjective_essay',
        label: 'อัตนัย 1 ข้อใหญ่ (30.1 ย่อความ 10 คะแนน + 30.2 แสดงความคิดเห็น 20 คะแนน)',
        shortLabel: 'อัตนัย 2 ข้อย่อย',
        count: 1,
        note: 'ข้อ 30 (รวม 30 คะแนน)',
      },
    ],
    summaryText:
      'รวม 30 ข้อ: ปรนัย 4 ตัวเลือก 29 ข้อ + อัตนัย 1 ข้อใหญ่ (ข้อ 30.1 เขียนย่อความ 10 คะแนน และข้อ 30.2 แสดงความคิดเห็น 20 คะแนน)',
  },
  math: {
    subject: 'math',
    subjectName: 'คณิตศาสตร์',
    totalQuestions: 20,
    durationMinutes: 60,
    formats: [
      {
        type: 'mc',
        label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
        shortLabel: 'ปรนัย 4 ตัวเลือก',
        count: 15,
      },
      {
        type: 'numeric',
        label: 'ระบายคำตอบที่เป็นตัวเลข',
        shortLabel: 'ระบายตัวเลข',
        count: 4,
      },
      {
        type: 'true_false',
        label: 'ถูก-ผิด',
        shortLabel: 'ถูก-ผิด',
        count: 1,
      },
    ],
    summaryText:
      'รวม 20 ข้อ: ปรนัย 4 ตัวเลือก 15 ข้อ • ระบายคำตอบที่เป็นตัวเลข 4 ข้อ • ถูก-ผิด 1 ข้อ',
  },
  sci: {
    subject: 'sci',
    subjectName: 'วิทยาศาสตร์',
    totalQuestions: 35,
    durationMinutes: 60,
    formats: [
      {
        type: 'mc',
        label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
        shortLabel: 'ปรนัย 4 ตัวเลือก',
        count: 31,
      },
      {
        type: 'ordering',
        label: 'เรียงลำดับ',
        shortLabel: 'เรียงลำดับ',
        count: 1,
      },
      {
        type: 'complex_mc',
        label: 'ปรนัยเลือกตอบเชิงซ้อน',
        shortLabel: 'เลือกตอบเชิงซ้อน',
        count: 3,
      },
    ],
    summaryText:
      'รวม 35 ข้อ: ปรนัย 4 ตัวเลือก 31 ข้อ • เรียงลำดับ 1 ข้อ • ปรนัยเลือกตอบเชิงซ้อน 3 ข้อ',
  },
  eng: {
    subject: 'eng',
    subjectName: 'ภาษาอังกฤษ',
    totalQuestions: 32,
    durationMinutes: 90,
    maxScore: 100,
    pointsPerQuestion: 3.125,
    scoreDecimalPlaces: 2,
    formats: [
      {
        type: 'mc',
        label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
        shortLabel: 'ปรนัย 4 ตัวเลือก',
        count: 31,
        note: '31 ข้อ × 3.125 คะแนน = 96.875 คะแนน',
      },
      {
        type: 'dropdown',
        label: 'เลือกเติมคำ (Dropdown ข้อย่อย 10.1–10.6)',
        shortLabel: 'เลือกเติมคำ (Dropdown)',
        count: 1,
        note: '1 ข้อ (6 ข้อย่อย) × 3.125 คะแนน = 3.125 คะแนน (ข้อ 10: ต้องเลือกถูกครบ D-A-B-C-F-E ได้ 3.125, ผิดข้อย่อยเดียวได้ 0)',
      },
    ],
    parts: ONET_2568_ENG_PARTS_SPEC,
    summaryText:
      'รวม 32 ข้อ (คะแนนเต็ม 100.00 • ข้อละ 3.125 คะแนน • เวลา 90 นาที): ปรนัย 31 ข้อ (96.875) • เลือกเติมคำ Dropdown (6 ข้อย่อย) 1 ข้อ (3.125)',
  },
};

export interface OfficialPdfSourceRef {
  year: '2567' | '2568';
  subject: 'thai' | 'eng' | 'math' | 'sci';
  subjectName: string;
  fileName: string;
  title: string;
  uri: string;
}

export const NIETS_2567_OFFICIAL_PDF_SOURCES: OfficialPdfSourceRef[] = [
  {
    year: '2567',
    subject: 'thai',
    subjectName: 'ภาษาไทย',
    fileName: 'thaiM3-67.pdf',
    title: 'ข้อสอบจริง O-NET ม.3 ปี 2567 วิชาภาษาไทย (thaiM3-67.pdf - สทศ.)',
    uri: 'https://www.niets.or.th/th/content/uploads/editor/files/O-NET/exam_m3_2567/thaiM3-67.pdf',
  },
  {
    year: '2567',
    subject: 'eng',
    subjectName: 'ภาษาอังกฤษ',
    fileName: 'engM3-67.pdf',
    title: 'ข้อสอบจริง O-NET ม.3 ปี 2567 วิชาภาษาอังกฤษ (engM3-67.pdf - สทศ.)',
    uri: 'https://www.niets.or.th/th/content/uploads/editor/files/O-NET/exam_m3_2567/engM3-67.pdf',
  },
  {
    year: '2567',
    subject: 'math',
    subjectName: 'คณิตศาสตร์',
    fileName: 'mathM3-67.pdf',
    title: 'ข้อสอบจริง O-NET ม.3 ปี 2567 วิชาคณิตศาสตร์ (mathM3-67.pdf - สทศ.)',
    uri: 'https://www.niets.or.th/th/content/uploads/editor/files/O-NET/exam_m3_2567/mathM3-67.pdf',
  },
  {
    year: '2567',
    subject: 'sci',
    subjectName: 'วิทยาศาสตร์',
    fileName: 'sciM3-67.pdf',
    title: 'ข้อสอบจริง O-NET ม.3 ปี 2567 วิชาวิทยาศาสตร์ (sciM3-67.pdf - สทศ.)',
    uri: 'https://www.niets.or.th/th/content/uploads/editor/files/O-NET/exam_m3_2567/sciM3-67.pdf',
  },
];

export const NIETS_2568_OFFICIAL_PDF_SOURCES: OfficialPdfSourceRef[] = [
  {
    year: '2568',
    subject: 'thai',
    subjectName: 'ภาษาไทย',
    fileName: 'ThaiM368.pdf',
    title: 'ข้อสอบจริง O-NET ม.3 ปี 2568 วิชาภาษาไทย (ThaiM368.pdf - สทศ.)',
    uri: 'https://www.niets.or.th/th/content/uploads/editor/files/O-NET/exam_m3_2568/ThaiM368.pdf',
  },
  {
    year: '2568',
    subject: 'eng',
    subjectName: 'ภาษาอังกฤษ',
    fileName: 'EnglishM368.pdf',
    title: 'ข้อสอบจริง O-NET ม.3 ปี 2568 วิชาภาษาอังกฤษ (EnglishM368.pdf - สทศ.)',
    uri: 'https://www.niets.or.th/th/content/uploads/editor/files/O-NET/exam_m3_2568/EnglishM368.pdf',
  },
  {
    year: '2568',
    subject: 'math',
    subjectName: 'คณิตศาสตร์',
    fileName: 'MathM368.pdf',
    title: 'ข้อสอบจริง O-NET ม.3 ปี 2568 วิชาคณิตศาสตร์ (MathM368.pdf - สทศ.)',
    uri: 'https://www.niets.or.th/th/content/uploads/editor/files/O-NET/exam_m3_2568/MathM368.pdf',
  },
  {
    year: '2568',
    subject: 'sci',
    subjectName: 'วิทยาศาสตร์',
    fileName: 'ScienceM368.pdf',
    title: 'ข้อสอบจริง O-NET ม.3 ปี 2568 วิชาวิทยาศาสตร์ (ScienceM368.pdf - สทศ.)',
    uri: 'https://www.niets.or.th/th/content/uploads/editor/files/O-NET/exam_m3_2568/ScienceM368.pdf',
  },
];

export const ALL_NIETS_OFFICIAL_PDF_SOURCES: OfficialPdfSourceRef[] = [
  ...NIETS_2568_OFFICIAL_PDF_SOURCES,
  ...NIETS_2567_OFFICIAL_PDF_SOURCES,
];

export function getNietsSourcesByYear(
  year: string,
  subject: string
): OfficialPdfSourceRef[] {
  const pool =
    year === '2567'
      ? NIETS_2567_OFFICIAL_PDF_SOURCES
      : year === '2568'
      ? NIETS_2568_OFFICIAL_PDF_SOURCES
      : ALL_NIETS_OFFICIAL_PDF_SOURCES;

  const sameSubject = pool.filter((s) => s.subject === subject);
  const others = pool.filter((s) => s.subject !== subject);
  return [...sameSubject, ...others];
}

export function getNiets2568SourcesForSubject(subject: string): OfficialPdfSourceRef[] {
  return getNietsSourcesByYear('2568', subject);
}

// Year-specific official O-NET M.3 specs (strict counts & formats per exam year)
export const ONET_2567_BLUEPRINT_SPEC: Record<'thai' | 'math' | 'sci' | 'eng', SubjectOnet2568Spec> = {
  thai: {
    subject: 'thai',
    subjectName: 'ภาษาไทย',
    totalQuestions: 30,
    durationMinutes: 60,
    formats: [
      {
        type: 'mc',
        label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
        shortLabel: 'ปรนัย 4 ตัวเลือก',
        count: 25,
      },
      {
        type: 'complex_mc',
        label: 'ปรนัย 5 ตัวเลือก 2 คำตอบ',
        shortLabel: 'เลือก 2 คำตอบ (5 ตัวเลือก)',
        count: 4,
        note: 'ปี 2567 ข้อ 26–29 เลือกตอบ 2 คำตอบ',
      },
      {
        type: 'subjective_essay',
        label: 'อัตนัย (เขียนตอบ 2 ข้อย่อย: 30 คะแนน)',
        shortLabel: 'อัตนัย (ข้อ 30: 30 คะแนน)',
        count: 1,
        note: 'ข้อ 30.1 เขียนย่อความ 10 คะแนน + ข้อ 30.2 แสดงความคิดเห็น 20 คะแนน',
      },
    ],
    summaryText:
      'รวม 30 ข้อ: ปรนัย 4 ตัวเลือก 25 ข้อ • เลือกตอบ 2 คำตอบ 4 ข้อ • อัตนัย 1 ข้อ (30 คะแนน)',
  },
  math: {
    subject: 'math',
    subjectName: 'คณิตศาสตร์',
    totalQuestions: 20,
    durationMinutes: 60,
    formats: [
      {
        type: 'mc',
        label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
        shortLabel: 'ปรนัย 4 ตัวเลือก',
        count: 16,
      },
      {
        type: 'numeric',
        label: 'ระบายคำตอบที่เป็นตัวเลข',
        shortLabel: 'ระบายตัวเลข',
        count: 4,
      },
    ],
    summaryText: 'รวม 20 ข้อ: ปรนัย 4 ตัวเลือก 16 ข้อ • ระบายคำตอบตัวเลข 4 ข้อ',
  },
  sci: {
    subject: 'sci',
    subjectName: 'วิทยาศาสตร์',
    totalQuestions: 35,
    durationMinutes: 60,
    formats: [
      {
        type: 'mc',
        label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
        shortLabel: 'ปรนัย 4 ตัวเลือก',
        count: 32,
      },
      {
        type: 'complex_mc',
        label: 'ปรนัยเลือกตอบเชิงซ้อน',
        shortLabel: 'เลือกตอบเชิงซ้อน',
        count: 3,
      },
    ],
    summaryText: 'รวม 35 ข้อ: ปรนัย 4 ตัวเลือก 32 ข้อ • ปรนัยเลือกตอบเชิงซ้อน 3 ข้อ',
  },
  eng: {
    subject: 'eng',
    subjectName: 'ภาษาอังกฤษ',
    totalQuestions: 32,
    durationMinutes: 60,
    formats: [
      {
        type: 'mc',
        label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
        shortLabel: 'ปรนัย 4 ตัวเลือก',
        count: 32,
      },
    ],
    summaryText: 'รวม 32 ข้อ: ปรนัย 4 ตัวเลือก 32 ข้อ',
  },
};

export const ONET_2566_BLUEPRINT_SPEC: Record<'thai' | 'math' | 'sci' | 'eng', SubjectOnet2568Spec> = {
  thai: {
    subject: 'thai',
    subjectName: 'ภาษาไทย',
    totalQuestions: 30,
    durationMinutes: 60,
    formats: [
      {
        type: 'mc',
        label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ',
        shortLabel: 'ปรนัย 4 ตัวเลือก',
        count: 29,
      },
      {
        type: 'subjective_essay',
        label: 'อัตนัย (เขียนตอบ 2 ข้อย่อย: 30 คะแนน)',
        shortLabel: 'อัตนัย (ข้อ 30: 30 คะแนน)',
        count: 1,
      },
    ],
    summaryText: 'รวม 30 ข้อ: ปรนัย 4 ตัวเลือก 29 ข้อ • อัตนัย 1 ข้อ',
  },
  math: ONET_2567_BLUEPRINT_SPEC.math,
  sci: ONET_2567_BLUEPRINT_SPEC.sci,
  eng: ONET_2567_BLUEPRINT_SPEC.eng,
};

// โครงสร้างข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน/ตัวชี้วัดและจำนวนข้อตามข้อสอบจริงปี 2566–2568)
export const PRE_ONET_2569_SPEC: Record<'thai' | 'math' | 'sci' | 'eng', SubjectOnet2568Spec> = {
  thai: {
    subject: 'thai',
    subjectName: 'ภาษาไทย',
    totalQuestions: 30,
    durationMinutes: 60,
    formats: [
      { type: 'mc', label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ', shortLabel: 'ปรนัย 4 ตัวเลือก', count: 25 },
      { type: 'dnd', label: 'ลากวางจับคู่ (Drag & Drop)', shortLabel: 'ลากวางจับคู่', count: 2 },
      { type: 'dropdown', label: 'เลือกเติมคำ (Dropdown)', shortLabel: 'เลือกเติมคำ', count: 2 },
      {
        type: 'subjective_essay',
        label: 'อัตนัย (ข้อ 30.1 เขียนย่อความ 10 คะแนน + ข้อ 30.2 แสดงความคิดเห็น 20 คะแนน)',
        shortLabel: 'อัตนัย 2 ข้อย่อย',
        count: 1,
      },
    ],
    summaryText:
      'รวม 30 ข้อ (เทียบเท่าข้อสอบจริง): ปรนัย 25 ข้อ • ลากวางจับคู่ 2 ข้อ • เติมคำ Dropdown 2 ข้อ • อัตนัย 1 ข้อ (30 คะแนน)',
  },
  math: {
    subject: 'math',
    subjectName: 'คณิตศาสตร์',
    totalQuestions: 20,
    durationMinutes: 60,
    formats: [
      { type: 'mc', label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ', shortLabel: 'ปรนัย 4 ตัวเลือก', count: 13 },
      { type: 'numeric', label: 'ระบายคำตอบที่เป็นตัวเลข', shortLabel: 'ระบายตัวเลข', count: 2 },
      { type: 'true_false', label: 'ถูก-ผิด', shortLabel: 'ถูก-ผิด', count: 1 },
      { type: 'dnd', label: 'ลากวางจับคู่ (Drag & Drop)', shortLabel: 'ลากวางจับคู่', count: 2 },
      { type: 'dropdown', label: 'เลือกเติมคำ (Dropdown)', shortLabel: 'เลือกเติมคำ', count: 2 },
    ],
    summaryText:
      'รวม 20 ข้อ (เทียบเท่าข้อสอบจริง): ปรนัย 13 ข้อ • ระบายตัวเลข 2 ข้อ • ถูก-ผิด 1 ข้อ • Drag & Drop 2 ข้อ • Dropdown 2 ข้อ',
  },
  sci: {
    subject: 'sci',
    subjectName: 'วิทยาศาสตร์',
    totalQuestions: 35,
    durationMinutes: 60,
    formats: [
      { type: 'mc', label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ', shortLabel: 'ปรนัย 4 ตัวเลือก', count: 27 },
      { type: 'ordering', label: 'เรียงลำดับ', shortLabel: 'เรียงลำดับ', count: 1 },
      { type: 'complex_mc', label: 'ปรนัยเลือกตอบเชิงซ้อน', shortLabel: 'เลือกตอบเชิงซ้อน', count: 3 },
      { type: 'dnd', label: 'ลากวางจับคู่ (Drag & Drop)', shortLabel: 'ลากวางจับคู่', count: 2 },
      { type: 'dropdown', label: 'เลือกเติมคำ (Dropdown)', shortLabel: 'เลือกเติมคำ', count: 2 },
    ],
    summaryText:
      'รวม 35 ข้อ (เทียบเท่าข้อสอบจริง): ปรนัย 27 ข้อ • เรียงลำดับ 1 ข้อ • เชิงซ้อน 3 ข้อ • Drag & Drop 2 ข้อ • Dropdown 2 ข้อ',
  },
  eng: {
    subject: 'eng',
    subjectName: 'ภาษาอังกฤษ',
    totalQuestions: 32,
    durationMinutes: 60,
    formats: [
      { type: 'mc', label: 'ปรนัย 4 ตัวเลือก 1 คำตอบ', shortLabel: 'ปรนัย 4 ตัวเลือก', count: 27 },
      { type: 'ordering', label: 'เรียงลำดับ', shortLabel: 'เรียงลำดับ', count: 1 },
      { type: 'dnd', label: 'ลากวางจับคู่ (Drag & Drop)', shortLabel: 'ลากวางจับคู่', count: 2 },
      { type: 'dropdown', label: 'เลือกเติมคำ (Dropdown)', shortLabel: 'เลือกเติมคำ', count: 2 },
    ],
    summaryText:
      'รวม 32 ข้อ (เทียบเท่าข้อสอบจริง): ปรนัย 27 ข้อ • เรียงลำดับ 1 ข้อ • Drag & Drop 2 ข้อ • Dropdown 2 ข้อ',
  },
};

// เนื้อหาและขอบเขตข้อสอบ O-NET ม.3 ปีการศึกษา 2566–2568 (ใช้สำหรับโหมดครูเลือกสร้างเอง)
export const ONET_66_68_OFFICIAL_CONTENT: Record<
  'thai' | 'math' | 'sci' | 'eng',
  Array<{ topic: string; standard: string; years: string }>
> = {
  thai: [
    { topic: 'การอ่านจับใจความ แยกข้อเท็จจริงและข้อคิดเห็น', standard: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)', years: '2566–2568' },
    { topic: 'การอ่านตีความ วิเคราะห์เจตนาของผู้เขียน และสาระสำคัญ', standard: 'ท 1.1 ม.3/5 (ตีความและประเมินค่าเรื่องที่อ่าน)', years: '2566–2568' },
    { topic: 'การเขียนย่อความและการแสดงความคิดเห็น (ข้อ 30.1–30.2)', standard: 'ท 2.1 ม.3/4,7 (การเขียนย่อความและแสดงความคิดเห็น)', years: '2566–2568' },
    { topic: 'คำยืมภาษาต่างประเทศ คำสมาส-สนธิ และระดับภาษา', standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)', years: '2566–2568' },
    { topic: 'ประโยคซับซ้อน ราชาศัพท์ และสำนวนไทย', standard: 'ท 4.1 ม.3/2,5 (โครงสร้างประโยคและสำนวน)', years: '2566–2568' },
    { topic: 'โวหารภาพพจน์ รสวรรณคดี และข้อคิดจากวรรณคดี', standard: 'ท 5.1 ม.3/2 (โวหารภาพพจน์และคุณค่าวรรณคดี)', years: '2566–2568' },
  ],
  math: [
    { topic: 'เลขยกกำลัง รากที่สอง และจำนวนจริง', standard: 'ค 1.1 ม.3/1 (เลขยกกำลัง)', years: '2566–2568' },
    { topic: 'พหุนาม การแยกตัวประกอบ และฟังก์ชันกำลังสอง (พาราโบลา)', standard: 'ค 1.2 ม.3/1-2 (พหุนามและฟังก์ชันกำลังสอง)', years: '2566–2568' },
    { topic: 'อสมการเชิงเส้น สมการกำลังสอง และระบบสมการเชิงเส้นสองตัวแปร', standard: 'ค 1.3 ม.3/1-3 (อสมการ สมการกำลังสอง ระบบสมการ)', years: '2566–2568' },
    { topic: 'พื้นที่ผิวและปริมาตรของพีระมิด กรวย และทรงกลม', standard: 'ค 2.1 ม.3/1-2 (พื้นที่ผิวและปริมาตร)', years: '2566–2568' },
    { topic: 'ความคล้าย อัตราส่วนตรีโกณมิติ และทฤษฎีบทวงกลม', standard: 'ค 2.2 ม.3/1-3 (ความคล้าย ตรีโกณมิติ วงกลม)', years: '2566–2568' },
    { topic: 'สถิติ แผนภาพกล่อง และความน่าจะเป็น', standard: 'ค 3.1-3.2 ม.3/1 (แผนภาพกล่องและความน่าจะเป็น)', years: '2566–2568' },
  ],
  sci: [
    { topic: 'ความสัมพันธ์ในระบบนิเวศ โซ่อาหาร และการถ่ายทอดพลังงาน (กฎ 10%)', standard: 'ว 1.1 ม.3/4 (การถ่ายทอดพลังงานในระบบนิเวศ)', years: '2566–2568' },
    { topic: 'พันธุศาสตร์ กฎของเมนเดล และการแบ่งเซลล์ (ไมโทซิส/ไมโอซิส)', standard: 'ว 1.3 ม.3/2 (พันธุกรรมและการถ่ายทอดลักษณะ)', years: '2566–2568' },
    { topic: 'สมบัติของพอลิเมอร์ เซรามิก วัสดุผสม และปฏิกิริยาเคมี', standard: 'ว 2.1 ม.3/1 (สมบัติของวัสดุและปฏิกิริยาเคมี)', years: '2566–2568' },
    { topic: 'แรง การเคลื่อนที่ กฎของโอห์ม ไฟฟ้าในบ้าน คลื่น แสง และเลนส์', standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)', years: '2566–2568' },
    { topic: 'ระบบสุริยะ ฤดูกาล ข้างขึ้นข้างแรม น้ำขึ้นน้ำลง และเทคโนโลยีอวกาศ', standard: 'ว 3.1 ม.3/2 (ระบบสุริยะและปรากฏการณ์น้ำขึ้นน้ำลง)', years: '2566–2568' },
    { topic: 'วิทยาการคำนวณ อัลกอริทึม และเหตุผลเชิงตรรกะ', standard: 'ว 4.2 ม.3/1 (การออกแบบและขั้นตอนวิธี)', years: '2567–2568' },
  ],
  eng: [
    { topic: 'ป้ายประกาศ (Signs & Notices) กราฟ ตาราง และฉลากสินค้า', standard: 'ต 1.1 ม.3/4 (Reading Comprehension & Signs)', years: '2566–2568' },
    { topic: 'การอ่านจับใจความบทความสั้น อีเมล และข่าวสาร (Reading Passages)', standard: 'ต 1.1 ม.3/3 (Reading Main Idea & Detail)', years: '2566–2568' },
    { topic: 'บทสนทนาตามสถานการณ์ (Situational Dialogues & Expressions)', standard: 'ต 1.2 ม.3/1 (Situational Dialogues)', years: '2566–2568' },
    { topic: 'เรียงลำดับบทสนทนาหรือข้อความให้ต่อเนื่อง (Conversation / Paragraph Ordering)', standard: 'ต 1.2 ม.3/1 (Situational Dialogues)', years: '2568' },
    { topic: 'ไวยากรณ์ Tenses, If-Clause (Type 1–2), Passive Voice และ Relative Clauses', standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)', years: '2566–2568' },
    { topic: 'การเลือกใช้คำศัพท์ (Vocabulary & Cloze Test) และวัฒนธรรมเจ้าของภาษา', standard: 'ต 2.1 ม.3/1 (Language & Culture in Context)', years: '2566–2568' },
  ],
};

export function getOnetOfficialSpecForYear(
  year: string,
  subject: string
): SubjectOnet2568Spec | null {
  if (subject !== 'thai' && subject !== 'math' && subject !== 'sci' && subject !== 'eng') {
    return null;
  }
  const y = String(year || '2568').trim();
  if (y === '2569' || y === 'pre_2569') return PRE_ONET_2569_SPEC[subject];
  if (y === '2567') return ONET_2567_BLUEPRINT_SPEC[subject];
  if (y === '2566') return ONET_2566_BLUEPRINT_SPEC[subject];
  return ONET_2568_BLUEPRINT_SPEC[subject];
}

export function getSubjectOfficialQuestionCount(subject: string): number {
  const spec = getOnetOfficialSpecForYear('2568', subject);
  return spec?.totalQuestions ?? 20;
}

export function getOnet2568Spec(subject: string): SubjectOnet2568Spec | null {
  if (subject === 'thai' || subject === 'math' || subject === 'sci' || subject === 'eng') {
    return ONET_2568_BLUEPRINT_SPEC[subject];
  }
  return null;
}

export function isRealOnet2568ExamSet(examSet?: {
  id: string;
  category?: string;
  year?: string;
} | null): boolean {
  if (!examSet) return false;
  return (
    examSet.id === 'SET-REAL-2568' ||
    (examSet.category === 'real_onet' && String(examSet.year).trim() === '2568')
  );
}

export function isOnet2568EngScoringRule(params: {
  subject?: string;
  examSetId?: string;
  examYear?: string;
  examCategory?: string;
  totalQuestions?: number;
  totalScore?: number;
}): boolean {
  if (params.subject !== 'eng') return false;
  const setId = String(params.examSetId || '').trim();
  const yr = String(params.examYear || '').trim();
  if (setId === 'SET-TEACHER-PRACTICE' || params.examCategory === 'practice') return false;
  if (setId === 'SET-REAL-2568') return true;
  if (yr === '2568' && params.examCategory !== 'practice') return true;
  if (setId.includes('2568') && params.totalQuestions === 32) return true;
  if (
    params.totalScore !== undefined &&
    Math.abs(params.totalScore - 100) < 0.01 &&
    params.totalQuestions === 32
  ) {
    return true;
  }
  return false;
}

export function formatOnetScoreDisplay(
  value: number,
  decimalPlaces = 0
): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return decimalPlaces === 2 ? '0.00' : '0';
  if (decimalPlaces === 2) {
    return num.toFixed(2);
  }
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
}

export function getOnet2568EngPartForItem(itemNumber: number) {
  return (
    ONET_2568_ENG_PARTS_SPEC.find(
      (p) => itemNumber >= p.startItem && itemNumber <= p.endItem
    ) || ONET_2568_ENG_PARTS_SPEC[0]
  );
}

export function getQuestionTypeLabel(type?: string, short = false): string {
  const key = (type || 'mc') as OnetQuestionType;
  const meta = QUESTION_TYPE_META[key];
  if (!meta) return type || 'ปรนัย';
  return short ? meta.shortLabel : meta.label;
}

export interface FormatQuotaProgress extends SubjectFormatQuota {
  current: number;
  remaining: number;
  isComplete: boolean;
  isOver: boolean;
}

export interface SubjectQuotaStatus {
  subject: 'thai' | 'math' | 'sci' | 'eng';
  subjectName: string;
  targetTotal: number;
  currentTotal: number;
  otherFormatCount: number;
  isComplete: boolean;
  formats: FormatQuotaProgress[];
}

export function computeOnetQuotaStatusForYear(
  questions: OnetQuestionData[],
  examSetId: string,
  year: string,
  subject: 'thai' | 'math' | 'sci' | 'eng'
): SubjectQuotaStatus {
  const spec = getOnetOfficialSpecForYear(year, subject) || ONET_2568_BLUEPRINT_SPEC[subject];
  const subQuestions = questions.filter(
    (q) => q.examSetId === examSetId && q.subject === subject
  );
  const specTypes = new Set(spec.formats.map((f) => f.type));

  const formats: FormatQuotaProgress[] = spec.formats.map((f) => {
    const current = subQuestions.filter((q) => q.type === f.type).length;
    return {
      ...f,
      current,
      remaining: Math.max(0, f.count - current),
      isComplete: current >= f.count,
      isOver: current > f.count,
    };
  });

  const otherFormatCount = subQuestions.filter(
    (q) => !specTypes.has(q.type as OnetQuestionType)
  ).length;

  return {
    subject,
    subjectName: spec.subjectName,
    targetTotal: spec.totalQuestions,
    currentTotal: subQuestions.length,
    otherFormatCount,
    isComplete:
      subQuestions.length === spec.totalQuestions &&
      formats.every((f) => f.current === f.count),
    formats,
  };
}

export function computeOnet2568QuotaStatus(
  questions: OnetQuestionData[],
  examSetId: string,
  subject: 'thai' | 'math' | 'sci' | 'eng'
): SubjectQuotaStatus {
  return computeOnetQuotaStatusForYear(questions, examSetId, '2568', subject);
}

export function createDefaultEssayParts(): EssayPartSpec[] {
  return [
    {
      id: '30.1',
      label: 'ข้อ 30.1 เขียนย่อความ',
      prompt:
        'จงเขียนย่อความจากบทความที่กำหนดให้ถูกต้องตามรูปแบบการย่อความและได้ใจความสำคัญครบถ้วน (ความยาว 4–6 บรรทัด)',
      maxScore: 10,
      rubricKeywords: ['ย่อ', 'ใจความ', 'สำคัญ', 'สรุป', 'เรื่อง', 'ของ'],
      sampleGuideline:
        'ขึ้นต้นด้วยคำนำย่อความที่ระบุประเภทเรื่อง ชื่อเรื่อง ผู้แต่ง/แหล่งที่มา แล้วสรุปสาระสำคัญด้วยภาษาของตนเองอย่างกระชับ ครบประเด็นหลัก',
    },
    {
      id: '30.2',
      label: 'ข้อ 30.2 แสดงความคิดเห็น',
      prompt:
        'จากบทความข้างต้น นักเรียนเห็นด้วยหรือไม่กับการนำไปประยุกต์ใช้ในชีวิตประจำวันของวัยรุ่นไทย จงแสดงความคิดเห็นพร้อมยกเหตุผลประกอบอย่างสมเหตุสมผล (ความยาว 6–8 บรรทัด)',
      maxScore: 20,
      rubricKeywords: ['เห็นด้วย', 'เพราะ', 'เหตุผล', 'ประยุกต์', 'ประโยชน์', 'ควร'],
      sampleGuideline:
        'ระบุจุดยืนชัดเจน (เห็นด้วย/ไม่เห็นด้วย/เห็นด้วยบางส่วน) พร้อมเหตุผลสนับสนุนอย่างน้อย 2–3 ประเด็น เชื่อมโยงตัวอย่างจริงและใช้ภาษาไทยระดับทางการที่สุภาพถูกต้องตามอักขรวิธี',
    },
  ];
}

// ==========================================
// O-NET 2568 COMPLETE STARTER BANK BUILDER
// Produces exact quotas:
// - thai: 30 (29 mc + 1 subjective_essay [30.1=10pts, 30.2=20pts])
// - math: 20 (15 mc + 4 numeric + 1 true_false)
// - sci:  35 (31 mc + 1 ordering + 3 complex_mc)
// - eng:  32 (31 mc + 1 dropdown [6 sub-items])
// ==========================================

function makeThaiMcTemplates(): Array<Omit<OnetQuestionData, 'id' | 'examSetId' | 'subject' | 'type'>> {
  return [
    {
      standard: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)',
      difficultyTarget: 'ปานกลาง',
      question: 'ข้อความใดมีลักษณะเป็น "ข้อคิดเห็น" มากกว่า "ข้อเท็จจริง"',
      options: [
        'การอ่านวันละ 20 นาทีเป็นวิธีที่ดีที่สุดในการพัฒนาทักษะการคิดวิเคราะห์',
        'กระทรวงศึกษาธิการประกาศเปิดภาคเรียนที่ 1 ในเดือนพฤษภาคม',
        'พจนานุกรมฉบับราชบัณฑิตยสถาน พ.ศ. 2554 มีคำศัพท์มากกว่า 39,000 คำ',
        'กรุงเทพมหานครแบ่งเขตการปกครองออกเป็น 50 เขต',
      ],
      correctAnswer: 0,
      explanation: 'คำว่า "ดีที่สุด" เป็นการประเมินค่าและแสดงความรู้สึกของผู้เขียน จึงเป็นข้อคิดเห็น',
    },
    {
      standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
      difficultyTarget: 'ปานกลาง',
      question: 'คำในข้อใดทุกคำเป็น "คำสมาสแบบไม่มีสนธิ"',
      options: [
        'เกษตรศาสตร์, ภูมิศาสตร์, วีรบุรุษ',
        'สุริโยทัย, วิทยาลัย, ธันวาคม',
        'มโหฬาร, ปัญญาชน, ผลไม้',
        'พลเมือง, ราชวัง, กาลเวลา',
      ],
      correctAnswer: 0,
      explanation: 'เกษตร+ศาสตร์, ภูมิ+ศาสตร์, วีร+บุรุษ เป็นคำบาลีสันสกฤตชนกันโดยไม่กลมกลืนสระ',
    },
    {
      standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
      difficultyTarget: 'ปานกลาง',
      question: 'คำประพันธ์ "เสียงลือเสียงเล่าอ้าง อันใด พี่เอย" ใช้ระดับภาษาและลักษณะเด่นด้านใด',
      options: [
        'ภาษากวี มีการใช้คำซ้ำและคำสัมผัสอักษร',
        'ภาษาปาก ไม่มีการบังคับสัมผัส',
        'ภาษาราชการ ใช้คำราชาศัพท์',
        'ภาษาสนทนา ใช้คำทับศัพท์ภาษาอังกฤษ',
      ],
      correctAnswer: 0,
      explanation: 'มาจากลิลิตพระลอ ใช้ภาษาร้อยกรองที่มีการเล่นคำ "เสียง" และสัมผัสอักษร ล',
    },
    {
      standard: 'ท 5.1 ม.3/2 (โวหารภาพพจน์และคุณค่าวรรณคดี)',
      difficultyTarget: 'ปานกลาง',
      question: '"ท้องฟ้าคำรามก้องราวกับกำลังโกรธเกรี้ยว" ปรากฏโวหารภาพพจน์ใดเด่นชัดที่สุด',
      options: ['บุคลาธิษฐาน', 'ปฏิพากย์', 'สัทพจน์', 'นามนัย'],
      correctAnswer: 0,
      explanation: 'สมมติให้ "ท้องฟ้า" ซึ่งเป็นสิ่งไม่มีชีวิตมีกิริยา "คำราม" และความรู้สึก "โกรธเกรี้ยว" เหมือนมนุษย์',
    },
    {
      standard: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)',
      difficultyTarget: 'ง่าย',
      question: 'ข้อใดกล่าวถึง "ใจความสำคัญ" ของย่อหน้าได้ถูกต้องที่สุด',
      options: [
        'ข้อความหลักที่ครอบคลุมเนื้อหาทั้งหมดในย่อหน้านั้น',
        'ตัวอย่างประกอบเพื่อให้ผู้อ่านเห็นภาพชัดเจนขึ้น',
        'คำอุปมาเปรียบเทียบที่วางไว้ท้ายย่อหน้าเสมอ',
        'รายละเอียดปลีกย่อยหรือตัวเลขสถิติทั้งหมด',
      ],
      correctAnswer: 0,
      explanation: 'ใจความสำคัญคือแก่นสาระหลักของย่อหน้า ส่วนตัวอย่างและสถิติเป็นพลความขยาย',
    },
    {
      standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
      difficultyTarget: 'ปานกลาง',
      question: 'คำยืมภาษาต่างประเทศคู่ใดมาจาก "ภาษาจีน" ทั้งสองคำ',
      options: [
        'ก๋วยเตี๋ยว, ซาลาเปา',
        'บุหลัน, บุหงา',
        'กุหลาบ, องุ่น',
        'บัณฑิต, กฎหมาย',
      ],
      correctAnswer: 0,
      explanation: 'ก๋วยเตี๋ยว และ ซาลาเปา เป็นคำยืมภาษาจีน (แต้จิ๋ว) ส่วนบุหลัน-บุหงา เป็นมลายู/ชวา',
    },
    {
      standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
      difficultyTarget: 'ยาก',
      question: 'ประโยคใดเป็น "ประโยคความซ้อน" (สังกรประโยค)',
      options: [
        'นักเรียนที่ตั้งใจทบทวนบทเรียนมักทำคะแนนสอบได้ดี',
        'สมชายชอบอ่านหนังสือประวัติศาสตร์และวิทยาศาสตร์',
        'ฝนตกหนักแต่การจราจรยังคล่องตัว',
        'คุณครูเดินเข้ามาในห้องเรียนอย่างรวดเร็ว',
      ],
      correctAnswer: 0,
      explanation: 'มีอนุประโยค "ที่ตั้งใจทบทวนบทเรียน" ทำหน้าที่ขยายนาม "นักเรียน" โดยมีประพันธสรรพนาม "ที่"',
    },
    {
      standard: 'ท 5.1 ม.3/2 (โวหารภาพพจน์และคุณค่าวรรณคดี)',
      difficultyTarget: 'ปานกลาง',
      question: 'ข้อใดใช้คำราชาศัพท์ได้ถูกต้องเหมาะสมในประโยค',
      options: [
        'พระบาทสมเด็จพระเจ้าอยู่หัวพระราชทานปริญญาบัตรแก่บัณฑิต',
        'สมเด็จพระนางเจ้าฯ ทรงประชวรพระวรกาย',
        'พระมหากษัตริย์ทรงเสด็จพระราชดำเนินไปทรงเปิดงาน',
        'พระบรมวงศานุวงศ์ถวายพระพรชัยมงคลแด่พระเจ้าอยู่หัวทรงพระเจริญ',
      ],
      correctAnswer: 0,
      explanation: 'พระราชทาน ใช้กับพระมหากษัตริย์ได้ถูกต้อง ส่วน "ทรงเสด็จ" และ "ทรงประชวร" (ควรใช้ประชวรเฉยๆ)',
    },
  ];
}

function makeMathMcTemplates(): Array<Omit<OnetQuestionData, 'id' | 'examSetId' | 'subject' | 'type'>> {
  return [
    {
      standard: 'ค 1.1 ม.3/1 (เลขยกกำลัง)',
      difficultyTarget: 'ปานกลาง',
      question: 'ค่าของ (3⁴ × 9⁻²) ÷ 3⁻³ เท่ากับข้อใด',
      options: ['3', '9', '27', '81'],
      correctAnswer: 2,
      explanation: '9⁻² = (3²)⁻² = 3⁻⁴ ดังนั้น (3⁴ × 3⁻⁴) ÷ 3⁻³ = 3⁰ ÷ 3⁻³ = 3³ = 27',
    },
    {
      standard: 'ค 1.2 ม.3/1-2 (พหุนามและฟังก์ชันกำลังสอง)',
      difficultyTarget: 'ปานกลาง',
      question: 'กราฟของฟังก์ชันกำลังสอง y = -(x - 3)² + 5 มีจุดยอดอยู่ที่พิกัดใด',
      options: ['(3, 5)', '(-3, 5)', '(3, -5)', '(-3, -5)'],
      correctAnswer: 0,
      explanation: 'รูปมาตรฐาน y = a(x - h)² + k มีจุดยอด (h, k) = (3, 5)',
    },
    {
      standard: 'ค 1.3 ม.3/1-3 (อสมการ สมการกำลังสอง ระบบสมการ)',
      difficultyTarget: 'ปานกลาง',
      question: 'ผลบวกของคำตอบทั้งหมดของสมการ x² - 7x + 12 = 0 เท่ากับเท่าใด',
      options: ['5', '7', '12', '-7'],
      correctAnswer: 1,
      explanation: 'แยกตัวประกอบได้ (x - 3)(x - 4) = 0 คำตอบคือ 3 และ 4 ผลบวกคือ 3 + 4 = 7',
    },
    {
      standard: 'ค 2.1 ม.3/1-2 (พื้นที่ผิวและปริมาตร)',
      difficultyTarget: 'ปานกลาง',
      question: 'กรวยตรงมีรัศมีฐาน 6 ซม. สูงเอียง 10 ซม. กรวยนี้มีปริมาตรกี่ลูกบาศก์เซนติเมตร (ตอบติด π)',
      options: ['60π', '96π', '120π', '288π'],
      correctAnswer: 1,
      explanation: 'หาสูงตรง h = √(10² - 6²) = 8 ซม. ปริมาตร = (1/3)π(6²)(8) = 96π ลบ.ซม.',
    },
    {
      standard: 'ค 2.2 ม.3/1-3 (ความคล้าย ตรีโกณมิติ วงกลม)',
      difficultyTarget: 'ปานกลาง',
      question: 'กำหนดให้ ΔABC เป็นรูปสามเหลี่ยมมุมฉาก มีมุม C = 90° และ sin A = 3/5 ค่าของ cos A เท่ากับข้อใด',
      options: ['3/4', '4/5', '4/3', '5/4'],
      correctAnswer: 1,
      explanation: 'จากอัตราส่วน 3-4-5 ด้านประชิดมุม A ยาว 4 หน่วย ดังนั้น cos A = 4/5',
    },
    {
      standard: 'ค 3.1-3.2 ม.3/1 (แผนภาพกล่องและความน่าจะเป็น)',
      difficultyTarget: 'ง่าย',
      question: 'ทอดลูกเต๋าเที่ยงตรง 2 ลูกพร้อมกัน 1 ครั้ง ความน่าจะเป็นที่ผลรวมแต้มเท่ากับ 7 คือข้อใด',
      options: ['1/12', '1/6', '5/36', '7/36'],
      correctAnswer: 1,
      explanation: 'ผลรวมเป็น 7 มี 6 แบบ: (1,6),(2,5),(3,4),(4,3),(5,2),(6,1) จาก 36 แบบ = 6/36 = 1/6',
    },
  ];
}

function makeSciMcTemplates(): Array<Omit<OnetQuestionData, 'id' | 'examSetId' | 'subject' | 'type'>> {
  return [
    {
      standard: 'ว 1.1 ม.3/4 (การถ่ายทอดพลังงานในระบบนิเวศ)',
      difficultyTarget: 'ปานกลาง',
      question: 'ในโซ่อาหาร: หญ้า → ตั๊กแตน → กบ → งู หากหญ้ามีพลังงาน 50,000 กิโลแคลอรี กบจะได้รับพลังงานประมาณเท่าใด',
      options: ['50 กิโลแคลอรี', '500 กิโลแคลอรี', '5,000 กิโลแคลอรี', '50,000 กิโลแคลอรี'],
      correctAnswer: 1,
      explanation: 'ตามกฎ 10% ตั๊กแตนได้ 5,000 กิโลแคลอรี และกบได้ 10% ต่อจากตั๊กแตนคือ 500 กิโลแคลอรี',
    },
    {
      standard: 'ว 1.3 ม.3/2 (พันธุกรรมและการถ่ายทอดลักษณะ)',
      difficultyTarget: 'ปานกลาง',
      question: 'พ่อและแม่มีหมู่เลือด A และ B ทั้งคู่เป็นพันธุ์ทาง (Iᴬi × Iᴮi) ลูกมีโอกาสเกิดหมู่เลือดใดได้บ้าง',
      options: ['A และ B เท่านั้น', 'AB เท่านั้น', 'A, B และ AB เท่านั้น', 'A, B, AB และ O'],
      correctAnswer: 3,
      explanation: 'Iᴬi × Iᴮi ได้จีโนไทป์ IᴬIᴮ (AB), Iᴬi (A), Iᴮi (B), ii (O) ครบทั้ง 4 หมู่เลือด',
    },
    {
      standard: 'ว 2.1 ม.3/1 (สมบัติของวัสดุและปฏิกิริยาเคมี)',
      difficultyTarget: 'ปานกลาง',
      question: 'เมื่อนำโลหะสังกะสีใส่ลงในกรดไฮโดรคลอริกเจือจาง จะเกิดแก๊สชนิดใดผุดขึ้นมา',
      options: ['แก๊สออกซิเจน', 'แก๊สไฮโดรเจน', 'แก๊สคาร์บอนไดออกไซด์', 'แก๊สไนโตรเจน'],
      correctAnswer: 1,
      explanation: 'โลหะทำปฏิกิริยากับกรดจะได้เกลือของโลหะและแก๊สไฮโดรเจน (H₂)',
    },
    {
      standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)',
      difficultyTarget: 'ปานกลาง',
      question: 'เครื่องทำน้ำอุ่นกำลังไฟฟ้า 3,000 วัตต์ เปิดใช้งานวันละ 20 นาที เป็นเวลา 30 วัน ใช้พลังงานไฟฟ้ากี่ยูนิต',
      options: ['15 ยูนิต', '20 ยูนิต', '30 ยูนิต', '60 ยูนิต'],
      correctAnswer: 2,
      explanation: '20 นาที × 30 วัน = 600 นาที = 10 ชั่วโมง; ยูนิต = (3,000 × 10) / 1,000 = 30 ยูนิต',
    },
    {
      standard: 'ว 3.1 ม.3/2 (ระบบสุริยะและปรากฏการณ์น้ำขึ้นน้ำลง)',
      difficultyTarget: 'ง่าย',
      question: 'ปรากฏการณ์น้ำเกิด (Spring Tide) เกิดขึ้นในวันใดของเดือนทางจันทรคติ',
      options: ['ขึ้น 8 ค่ำ และแรม 8 ค่ำ', 'ขึ้น 15 ค่ำ และแรม 15 ค่ำ', 'ขึ้น 4 ค่ำ และแรม 4 ค่ำ', 'ขึ้น 11 ค่ำ และแรม 11 ค่ำ'],
      correctAnswer: 1,
      explanation: 'วันเพ็ญ (ขึ้น 15 ค่ำ) และวันเดือนดับ (แรม 15 ค่ำ) ดวงอาทิตย์ โลก และดวงจันทร์เรียงแนวตรงกัน',
    },
  ];
}

function makeEngMcTemplates(): Array<Omit<OnetQuestionData, 'id' | 'examSetId' | 'subject' | 'type'>> {
  return [
    {
      standard: 'ต 1.1 ม.3/4 (Reading Comprehension & Signs)',
      difficultyTarget: 'ง่าย',
      question: 'Notice at a national park: "FEEDING WILD MONKEYS IS STRICTLY PROHIBITED." What does this mean?',
      options: [
        'Visitors must not give food to the monkeys.',
        'Visitors can feed the monkeys only in the morning.',
        'Park rangers will give free bananas to visitors.',
        'Monkeys are not allowed inside the park.',
      ],
      correctAnswer: 0,
      explanation: '"Strictly prohibited" หมายถึง ห้ามอย่างเด็ดขาด จึงห้ามให้อาหารลิงป่า',
    },
    {
      standard: 'ต 1.2 ม.3/1 (Situational Dialogues)',
      difficultyTarget: 'ปานกลาง',
      question: 'Nida: "Would you mind turning down the music? I am studying for O-NET."\nPloy: "______"',
      options: [
        'Not at all. Sorry for bothering you.',
        'Yes, I mind it very much.',
        'Thank you for turning it off.',
        'I am listening to my favorite band.',
      ],
      correctAnswer: 0,
      explanation: 'การตอบรับคำขอร้อง "Would you mind...?" เพื่อแสดงความเต็มใจช่วยใช้ "Not at all."',
    },
    {
      standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
      difficultyTarget: 'ปานกลาง',
      question: 'Our school football team ______ the regional trophy three times since 2022.',
      options: ['wins', 'won', 'has won', 'is winning'],
      correctAnswer: 2,
      explanation: 'มีคำบอกเวลา "since 2022" และ "three times" ใช้ Present Perfect (has won)',
    },
    {
      standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
      difficultyTarget: 'ปานกลาง',
      question: 'If students review past O-NET papers regularly, they ______ more confident in the exam room.',
      options: ['will feel', 'felt', 'would have felt', 'were feeling'],
      correctAnswer: 0,
      explanation: 'If-Clause Type 1: If + Present Simple (review), Future Simple (will feel)',
    },
    {
      standard: 'ต 1.1 ม.3/4 (Reading Comprehension & Signs)',
      difficultyTarget: 'ปานกลาง',
      question: 'Read the chart note: "Solar power usage rose sharply from 15% in 2023 to 40% in 2025." Which word is closest in meaning to "sharply"?',
      options: ['rapidly', 'slowly', 'hardly', 'quietly'],
      correctAnswer: 0,
      explanation: '"sharply" ในบริบทกราฟหมายถึง เพิ่มขึ้นอย่างรวดเร็ว/มาก (rapidly)',
    },
  ];
}

export function createStarterQuestionForFormat(
  examSetId: string,
  subject: 'thai' | 'math' | 'sci' | 'eng',
  type: OnetQuestionType,
  indexWithinType: number,
  seedOffset = 0
): OnetQuestionData {
  const safeSetTag = examSetId.replace(/[^A-Z0-9_-]/gi, '') || 'SET';
  const uid = `Q-${safeSetTag}-${subject.toUpperCase()}-${type.toUpperCase()}-${seedOffset + indexWithinType + 1}`;

  if (type === 'subjective_essay' && subject === 'thai') {
    return {
      id: uid,
      subject: 'thai',
      examSetId,
      type: 'subjective_essay',
      itemNumber: 30,
      maxScore: 30,
      standard: 'ท 2.1 ม.3/1-5 (การเขียนย่อความและแสดงความคิดเห็น)',
      difficultyTarget: 'ยาก',
      question:
        'ข้อ 30 (อัตนัย รวม 30 คะแนน) อ่านบทความเรื่อง "เยาวชนกับการใช้สื่อดิจิทัลอย่างรู้เท่าทันในยุค AI" แล้วตอบคำถาม 2 ข้อย่อย ได้แก่ ข้อ 30.1 เขียนย่อความ (10 คะแนน) และข้อ 30.2 แสดงความคิดเห็น (20 คะแนน)\n\n[บทความย่อ] ปัจจุบันเยาวชนไทยใช้สื่อสังคมออนไลน์และเครื่องมือปัญญาประดิษฐ์เฉลี่ยวันละกว่า 4 ชั่วโมง แม้จะช่วยค้นคว้าความรู้และฝึกทักษะภาษาได้รวดเร็ว แต่หากขาดวิจารณญาณในการตรวจสอบแหล่งข้อมูล อาจหลงเชื่อข่าวลวงหรือคัดลอกผลงานโดยไม่คิดวิเคราะห์ นักวิชาการด้านสื่อจึงเสนอให้สถานศึกษาฝึกทักษะการตั้งคำถาม การตรวจสอบข้อเท็จจริงจากแหล่งที่น่าเชื่อถือ และการสร้างจริยธรรมดิจิทัลควบคู่ไปกับการใช้เทคโนโลยีในห้องเรียน',
      essayParts: createDefaultEssayParts(),
      explanation:
        'ข้อ 30.1 (10 คะแนน): ตรวจรูปแบบคำนำย่อความและการเก็บสาระสำคัญครบ 3 ประเด็น (ประโยชน์สื่อ/AI ความเสี่ยงข่าวลวง และแนวทางสร้างรู้เท่าทัน) | ข้อ 30.2 (20 คะแนน): ตรวจจุดยืน เหตุผลสนับสนุน ตัวอย่างจริง และความถูกต้องของภาษา',
    };
  }

  if (type === 'numeric' && subject === 'math') {
    const mathNumericPresets = [
      {
        standard: 'ค 1.1 ม.3/1 (เลขยกกำลัง)',
        q: 'กำหนดให้ 2ˣ = 64 และ 3ʸ = 81 จงหาค่าของ x + y (ระบายคำตอบเป็นจำนวนเต็ม)',
        ans: '10',
        exp: '2⁶ = 64 ได้ x = 6 และ 3⁴ = 81 ได้ y = 4 ดังนั้น x + y = 6 + 4 = 10',
      },
      {
        standard: 'ค 2.1 ม.3/1-2 (พื้นที่ผิวและปริมาตร)',
        q: 'ทรงกระบอกตันมีรัศมีฐาน 7 เซนติเมตร สูง 10 เซนติเมตร จะมีปริมาตรกี่ลูกบาศก์เซนติเมตร (กำหนด π ≈ 22/7)',
        ans: '1540',
        exp: 'ปริมาตรทรงกระบอก = πr²h = (22/7) × 7 × 7 × 10 = 1,540 ลบ.ซม.',
      },
      {
        standard: 'ค 1.3 ม.3/1-3 (อสมการ สมการกำลังสอง ระบบสมการ)',
        q: 'ผลบวกของจำนวนเต็มคู่สามจำนวนเรียงติดกันเท่ากับ 78 จงหาค่าของจำนวนที่มากที่สุด',
        ans: '28',
        exp: 'ให้สามจำนวนเป็น x, x+2, x+4 จะได้ 3x + 6 = 78 → x = 24 จำนวนมากสุดคือ 24 + 4 = 28',
      },
      {
        standard: 'ค 3.1-3.2 ม.3/1 (แผนภาพกล่องและความน่าจะเป็น)',
        q: 'ข้อมูลชุดหนึ่งเรียงจากน้อยไปมากคือ 12, 15, 18, 22, 24, 29, 31 จงหาค่ามัธยฐาน (Q₂) ของข้อมูลชุดนี้',
        ans: '22',
        exp: 'ข้อมูลมี 7 จำนวน ตำแหน่งมัธยฐานคือ (7+1)/2 = ตัวที่ 4 ซึ่งมีค่าเท่ากับ 22',
      },
    ];
    const preset = mathNumericPresets[indexWithinType % mathNumericPresets.length];
    return {
      id: uid,
      subject: 'math',
      examSetId,
      type: 'numeric',
      maxScore: 1,
      standard: preset.standard,
      difficultyTarget: 'ปานกลาง',
      question: preset.q,
      numericAnswer: preset.ans,
      numericTolerance: 0,
      explanation: preset.exp,
    };
  }

  if (type === 'true_false' && subject === 'math') {
    return {
      id: uid,
      subject: 'math',
      examSetId,
      type: 'true_false',
      maxScore: 1,
      standard: 'ค 2.2 ม.3/1-3 (ความคล้าย ตรีโกณมิติ วงกลม)',
      difficultyTarget: 'ปานกลาง',
      question:
        'พิจารณาข้อความเกี่ยวกับสมการและรูปเรขาคณิตต่อไปนี้ แล้วเลือกตอบว่าข้อความย่อยแต่ละข้อ "ถูก" หรือ "ผิด"',
      trueFalseItems: [
        {
          id: 'tf1',
          statement: '1) มุมในครึ่งวงกลมมีขนาดเท่ากับ 90 องศาเสมอ',
          correct: true,
        },
        {
          id: 'tf2',
          statement: '2) สมการกำลังสอง x² + 4 = 0 มีคำตอบเป็นจำนวนจริง 2 คำตอบ',
          correct: false,
        },
      ],
      explanation:
        'ข้อ 1 ถูก ตามทฤษฎีบทวงกลมมุมในครึ่งวงกลมกาง 90° เสมอ | ข้อ 2 ผิด เพราะ x² = -4 ไม่มีจำนวนจริงใดยกกำลังสองแล้วได้ค่าลบ',
    };
  }

  if (type === 'ordering' && subject === 'sci') {
    return {
      id: uid,
      subject: 'sci',
      examSetId,
      type: 'ordering',
      maxScore: 1,
      standard: 'ว 1.3 ม.3/2 (พันธุกรรมและการถ่ายทอดลักษณะ)',
      difficultyTarget: 'ปานกลาง',
      question:
        'จงเรียงลำดับขั้นตอนการแบ่งเซลล์แบบไมโทซิส (Mitosis) ตั้งแต่เริ่มต้นจนสิ้นสุดจากลำดับที่ 1 ถึงลำดับที่ 4 ให้ถูกต้อง',
      orderItems: [
        'ระยะโพรเฟส (Prophase): โครโมโซมขดตัวหนาแน่น เยื่อหุ้มนิวเคลียสเริ่มสลาย',
        'ระยะเมทาเฟส (Metaphase): โครโมโซมเรียงตัวบริเวณกึ่งกลางเซลล์',
        'ระยะแอนาเฟส (Anaphase): โครมาทิดแยกตัวออกจากกันไปยังขั้วเซลล์ตรงข้าม',
        'ระยะเทโลเฟส (Telophase): เกิดเยื่อหุ้มนิวเคลียสใหม่และแบ่งไซโทพลาซึมได้ 2 เซลล์',
      ],
      explanation:
        'ลำดับการแบ่งนิวเคลียสแบบไมโทซิสจำง่ายๆ ว่า PMAT: Prophase → Metaphase → Anaphase → Telophase',
    };
  }

  if (type === 'complex_mc' && subject === 'thai') {
    const thaiComplexPresets = [
      {
        standard: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)',
        q: 'อ่านข้อความต่อไปนี้แล้วเลือกคำตอบที่ถูกต้องที่สุด 2 ข้อ (5 ตัวเลือก เลือก 2 คำตอบ)\n"การปลูกป่าชายเลนช่วยป้องกันการกัดเซาะชายฝั่งและเป็นแหล่งอนุบาลสัตว์น้ำวัยอ่อน จึงควรส่งเสริมให้ชุมชนมีส่วนร่วมดูแลอย่างต่อเนื่อง"',
        opts: [
          { id: 'c1', text: 'ป่าชายเลนช่วยลดความรุนแรงของการกัดเซาะชายฝั่ง', isCorrect: true },
          { id: 'c2', text: 'ข้อความตอนท้ายมีการแสดงข้อเสนอแนะเชิงคุณค่า', isCorrect: true },
          { id: 'c3', text: 'ป่าชายเลนเป็นพื้นที่ที่ไม่เหมาะต่อการดำรงชีวิตของสัตว์น้ำ', isCorrect: false },
          { id: 'c4', text: 'บทความระบุว่าชุมชนไม่สามารถเข้ามามีส่วนร่วมอนุรักษ์ได้', isCorrect: false },
          { id: 'c5', text: 'ข้อความทั้งหมดเป็นบทประพันธ์ประเภทร้อยกรอง', isCorrect: false },
        ],
        exp: 'ส่วนแรกกล่าวถึงประโยชน์เชิงประจักษ์ของป่าชายเลนต่อสัตว์น้ำวัยอ่อนและการกันกัดเซาะ และตอนท้ายใช้คำว่า "จึงควร" แสดงข้อเสนอแนะ',
      },
      {
        standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
        q: 'ข้อใดมีคำที่เกิดจากการสร้างคำแบบ "คำสมาส" หรือ "คำสนธิ" ถูกต้อง (เลือก 2 คำตอบจาก 5 ตัวเลือก)',
        opts: [
          { id: 'c1', text: 'วิทยาคาร และ ภูมิศาสตร์', isCorrect: true },
          { id: 'c2', text: 'ธันวาคม และ วีรบุรุษ', isCorrect: true },
          { id: 'c3', text: 'ผลไม้ และ ราชวัง', isCorrect: false },
          { id: 'c4', text: 'แม่น้ำ และ พลเมือง', isCorrect: false },
          { id: 'c5', text: 'ลูกเสือ และ รถไฟ', isCorrect: false },
        ],
        exp: 'วิทยาคาร (สนธิ) ภูมิศาสตร์ (สมาส) ธันวาคม (สนธิ) วีรบุรุษ (สมาส) ล้วนมาจากภาษาบาลี-สันสกฤตทั้งสองคำ',
      },
    ];
    const preset = thaiComplexPresets[indexWithinType % thaiComplexPresets.length];
    return {
      id: uid,
      subject: 'thai',
      examSetId,
      type: 'complex_mc',
      maxScore: 1,
      standard: preset.standard,
      difficultyTarget: 'ปานกลาง',
      question: preset.q,
      complexOptions: preset.opts,
      explanation: preset.exp,
    };
  }

  if (type === 'complex_mc' && subject === 'sci') {
    const complexPresets = [
      {
        standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)',
        q: 'จากกฎของโอห์มและการต่อวงจรไฟฟ้าในบ้าน ข้อความใดต่อไปนี้กล่าวถูกต้อง (เลือกตอบได้มากกว่า 1 ข้อ)',
        opts: [
          { id: 'c1', text: 'การต่อเครื่องใช้ไฟฟ้าในบ้านแบบขนาน ทำให้แต่ละเครื่องได้รับแรงดันไฟฟ้า 220 V เท่ากัน', isCorrect: true },
          { id: 'c2', text: 'ฟิวส์และเบรกเกอร์ต้องต่อแบบอนุกรมกับวงจรหลักเพื่อตัดกระแสเมื่อไฟฟ้าลัดวงจร', isCorrect: true },
          { id: 'c3', text: 'เมื่อเพิ่มความต้านทานโดยแรงดันไฟฟ้าคงที่ กระแสไฟฟ้าจะไหลผ่านมากขึ้น', isCorrect: false },
          { id: 'c4', text: 'การต่อหลอดไฟแบบอนุกรม หากหลอดหนึ่งขาด หลอดที่เหลือจะยังคงสว่างปกติ', isCorrect: false },
        ],
        exp: 'เครื่องใช้ไฟฟ้าในบ้านต่อขนานเพื่อให้ V เท่ากันและเปิด-ปิดอิสระ ส่วนฟิวส์ต่ออนุกรมเพื่อตัดวงจรทั้งหมดเมื่อกระแสเกิน',
      },
      {
        standard: 'ว 2.1 ม.3/1 (สมบัติของวัสดุและปฏิกิริยาเคมี)',
        q: 'ปัจจัยใดต่อไปนี้ทำให้อัตราการเกิดปฏิกิริยาเคมีเพิ่มขึ้น (เลือกทุกข้อที่ถูกต้อง)',
        opts: [
          { id: 'c1', text: 'การเพิ่มความเข้มข้นของสารตั้งต้น', isCorrect: true },
          { id: 'c2', text: 'การบดสารตั้งต้นที่เป็นของแข็งให้เป็นผงละเอียด', isCorrect: true },
          { id: 'c3', text: 'การลดอุณหภูมิของระบบลงให้เย็นจัด', isCorrect: false },
          { id: 'c4', text: 'การเติมตัวเร่งปฏิกิริยา (Catalyst) ที่เหมาะสม', isCorrect: true },
        ],
        exp: 'ความเข้มข้น พื้นที่ผิว อุณหภูมิที่สูงขึ้น และตัวเร่งปฏิกิริยา ล้วนช่วยเร่งอัตราการเกิดปฏิกิริยาเคมี',
      },
      {
        standard: 'ว 1.1 ม.3/4 (การถ่ายทอดพลังงานในระบบนิเวศ)',
        q: 'เกี่ยวกับการหมุนเวียนสารและการถ่ายทอดพลังงานในระบบนิเวศ ข้อใดถูกต้อง (เลือกทุกข้อที่ถูกต้อง)',
        opts: [
          { id: 'c1', text: 'ผู้ผลิตสามารถตรึงพลังงานแสงอาทิตย์มาสร้างอาหารผ่านการสังเคราะห์ด้วยแสง', isCorrect: true },
          { id: 'c2', text: 'พลังงานที่ส่งต่อในโซ่อาหารลดลงเรื่อยๆ ตามลำดับขั้นการบริโภค', isCorrect: true },
          { id: 'c3', text: 'พลังงานความร้อนที่สูญเสียออกสู่สิ่งแวดล้อมสามารถหมุนเวียนกลับมาใช้ใหม่ได้ 100%', isCorrect: false },
          { id: 'c4', text: 'ผู้ย่อยสลายช่วยคืนแร่ธาตุกลับสู่ดินให้ผู้ผลิตนำกลับมาใช้ได้อีก', isCorrect: true },
        ],
        exp: 'สสารหมุนเวียนเป็นวัฏจักรโดยผู้ย่อยสลาย แต่พลังงานถ่ายทอดแบบทางเดียวและสูญเสียเป็นความร้อนตลอดเวลา',
      },
    ];
    const preset = complexPresets[indexWithinType % complexPresets.length];
    return {
      id: uid,
      subject: 'sci',
      examSetId,
      type: 'complex_mc',
      maxScore: 1,
      standard: preset.standard,
      difficultyTarget: 'ปานกลาง',
      question: preset.q,
      complexOptions: preset.opts,
      explanation: preset.exp,
    };
  }

  if (type === 'ordering' && subject === 'eng') {
    return {
      id: uid,
      subject: 'eng',
      examSetId,
      type: 'ordering',
      maxScore: 1,
      standard: 'ต 1.2 ม.3/1 (Situational Dialogues)',
      difficultyTarget: 'ปานกลาง',
      question:
        'Rearrange the following sentences (1 to 4) into a logical polite conversation at a school library.',
      orderItems: [
        'Student: Excuse me, may I borrow these two science textbooks for a week?',
        'Librarian: Certainly. May I see your student ID card, please?',
        'Student: Here you are. When do I need to return them?',
        'Librarian: They are due next Friday. Please return them before 4:00 p.m.',
      ],
      explanation:
        'ลำดับบทสนทนา: ขอืมหนังสือ → บรรณารักษ์ขอดูบัตรนักเรียน → ยื่นบัตรและถามวันคืน → แจ้งกำหนดส่งคืน',
    };
  }

  if (type === 'dnd') {
    const dndPresets: Record<
      'thai' | 'math' | 'sci' | 'eng',
      Array<{
        standard: string;
        q: string;
        pairs: QuestionPairSpec[];
        exp: string;
      }>
    > = {
      thai: [
        {
          standard: 'ท 5.1 ม.3/2 (โวหารภาพพจน์และคุณค่าวรรณคดี)',
          q: 'จงลากวางจับคู่ตัวอย่างข้อความประพันธ์กับชนิดของโวหารภาพพจน์ให้ถูกต้อง',
          pairs: [
            { id: 'p1', left: 'งามละม้ายคล้ายเดือนเพ็ญ', right: 'อุปมา (เปรียบเทียบว่าเหมือน)' },
            { id: 'p2', left: 'ครูคือประทีปส่องปัญญา', right: 'อุปลักษณ์ (เปรียบเป็น)' },
            { id: 'p3', left: 'สายลมหนาวกระซิบแผ่ว', right: 'บุคลาธิษฐาน' },
            { id: 'p4', left: 'คิดถึงแทบขาดใจ', right: 'อติพจน์ (กล่าวเกินจริง)' },
          ],
          exp: 'คล้าย = อุปมา, คือ = อุปลักษณ์, สายลมกระซิบ = บุคลาธิษฐาน, แทบขาดใจ = อติพจน์',
        },
        {
          standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
          q: 'จงลากวางจับคู่คำต่อไปนี้กับที่มาของคำยืมในภาษาไทยให้ถูกต้อง',
          pairs: [
            { id: 'p1', left: 'เสวย, บังคม, ทูล', right: 'คำยืมภาษาเขมร' },
            { id: 'p2', left: 'ก๋วยเตี๋ยว, ซาลาเปา, เต้าหู้', right: 'คำยืมภาษาจีน' },
            { id: 'p3', left: 'ปัญญา, เมตตา, กรุณา', right: 'คำยืมภาษาบาลี' },
            { id: 'p4', left: 'เว็บไซต์, อีเมล, อินเทอร์เน็ต', right: 'คำยืมภาษาอังกฤษ' },
          ],
          exp: 'คำราชาศัพท์ส่วนใหญ่มาจากภาษาเขมร คำอาหารการค้ามาจากภาษาจีน และคำธรรมะมาจากบาลีสันสกฤต',
        },
      ],
      math: [
        {
          standard: 'ค 2.1 ม.3/1-2 (พื้นที่ผิวและปริมาตร)',
          q: 'จงลากวางจับคู่รูปเรขาคณิตสามมิติกับสูตรการหาปริมาตรให้ถูกต้อง',
          pairs: [
            { id: 'p1', left: 'ทรงกระบอก', right: 'πr²h' },
            { id: 'p2', left: 'กรวยตรง', right: '(1/3)πr²h' },
            { id: 'p3', left: 'ทรงกลม', right: '(4/3)πr³' },
            { id: 'p4', left: 'พีระมิด', right: '(1/3) × พื้นที่ฐาน × สูง' },
          ],
          exp: 'สูตรปริมาตรเรขาคณิตสามมิติที่ออกสอบ O-NET ม.3 ปี 66–68',
        },
        {
          standard: 'ค 1.1 ม.3/1 (เลขยกกำลัง)',
          q: 'จงลากวางจับคู่นิพจน์เลขยกกำลังกับค่าที่เท่ากันให้ถูกต้อง',
          pairs: [
            { id: 'p1', left: '2⁻³ × 2⁵', right: '4' },
            { id: 'p2', left: '3⁰ + 3¹', right: '4 (1 + 3)' },
            { id: 'p3', left: '5⁴ ÷ 5²', right: '25' },
            { id: 'p4', left: '√144 - √25', right: '7' },
          ],
          exp: 'ใช้สมบัติเลขยกกำลังและรากที่สองในการหาค่าที่เท่ากัน',
        },
      ],
      sci: [
        {
          standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)',
          q: 'จงลากวางจับคู่ปริมาณทางฟิสิกส์กับสูตรหรือหน่วยวัดมาตรฐานให้ถูกต้อง',
          pairs: [
            { id: 'p1', left: 'กฎของโอห์ม', right: 'V = IR (โวลต์)' },
            { id: 'p2', left: 'กำลังไฟฟ้า', right: 'P = VI (วัตต์)' },
            { id: 'p3', left: 'อัตราเร็วคลื่น', right: 'v = fλ (เมตร/วินาที)' },
            { id: 'p4', left: 'หน่วยไฟฟ้า (ยูนิต)', right: '(วัตต์ × ชั่วโมง) ÷ 1,000' },
          ],
          exp: 'สูตรคำนวณพื้นฐานในข้อสอบ O-NET วิทยาศาสตร์ ม.3 ปี 66–68',
        },
        {
          standard: 'ว 2.1 ม.3/1 (สมบัติของวัสดุและปฏิกิริยาเคมี)',
          q: 'จงลากวางจับคู่ประเภทของวัสดุกับสมบัติเด่นให้ถูกต้อง',
          pairs: [
            { id: 'p1', left: 'พอลิเมอร์', right: 'น้ำหนักเบา ไม่นำไฟฟ้า ขึ้นรูปง่าย' },
            { id: 'p2', left: 'เซรามิก', right: 'ทนความร้อนสูง แข็งแต่เปราะ' },
            { id: 'p3', left: 'โลหะ', right: 'นำความร้อนและไฟฟ้าได้ดี เหนียว' },
            { id: 'p4', left: 'วัสดุผสม', right: 'รวมวัสดุ 2 ชนิดขึ้นไปเพื่อเสริมสมบัติ' },
          ],
          exp: 'สมบัติของวัสดุทั้ง 4 กลุ่มตามตัวชี้วัด ว 2.1 ม.3',
        },
      ],
      eng: [
        {
          standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
          q: 'Match each English grammar structure with its correct formula.',
          pairs: [
            { id: 'p1', left: 'If-Clause Type 1', right: 'If + V.1, will + V.inf' },
            { id: 'p2', left: 'If-Clause Type 2', right: 'If + V.2, would + V.inf' },
            { id: 'p3', left: 'Passive Voice', right: 'Verb to be + V.3' },
            { id: 'p4', left: 'Present Perfect', right: 'has/have + V.3' },
          ],
          exp: 'โครงสร้างไวยากรณ์หลักที่ออกสอบใน O-NET ม.3 ปี 66–68',
        },
        {
          standard: 'ต 1.1 ม.3/4 (Reading Comprehension & Signs)',
          q: 'Match each public notice with its correct meaning.',
          pairs: [
            { id: 'p1', left: 'OUT OF ORDER', right: 'เครื่องเสีย งดใช้งาน' },
            { id: 'p2', left: 'STAFF ONLY', right: 'เฉพาะเจ้าหน้าที่เท่านั้น' },
            { id: 'p3', left: 'HANDLE WITH CARE', right: 'จับด้วยความระมัดระวัง' },
            { id: 'p4', left: 'KEEP OFF THE GRASS', right: 'ห้ามเดินลัดสนามหญ้า' },
          ],
          exp: 'ป้ายประกาศสาธารณะที่ออกสอบบ่อยใน O-NET ภาษาอังกฤษ',
        },
      ],
    };
    const preset = dndPresets[subject][indexWithinType % dndPresets[subject].length];
    return {
      id: uid,
      subject,
      examSetId,
      type: 'dnd',
      maxScore: 1,
      standard: preset.standard,
      difficultyTarget: 'ปานกลาง',
      question: preset.q,
      pairs: preset.pairs,
      explanation: preset.exp,
    };
  }

  if (type === 'dropdown') {
    const dropdownPresets: Record<
      'thai' | 'math' | 'sci' | 'eng',
      Array<{
        standard: string;
        q: string;
        template: string;
        blanks: QuestionBlankSpec[];
        exp: string;
      }>
    > = {
      thai: [
        {
          standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
          q: 'เลือกคำตอบที่ถูกต้องเติมลงในช่องว่างเรื่องหลักการสร้างคำในภาษาไทย',
          template:
            'คำว่า "ราชโอรส" เกิดจากการรวมคำบาลี-สันสกฤตโดยไม่กลมกลืนเสียง จัดเป็น [blank1] ส่วนคำว่า "ธันวาคม" เกิดจากการกลมกลืนเสียงสระ จัดเป็น [blank2]',
          blanks: [
            { id: 'blank1', options: ['คำสมาสแบบไม่มีสนธิ', 'คำประสม', 'คำซ้อน'], correct: 'คำสมาสแบบไม่มีสนธิ' },
            { id: 'blank2', options: ['สระสนธิ', 'พยัญชนะสนธิ', 'นิคหิตสนธิ'], correct: 'สระสนธิ' },
          ],
          exp: 'ราช+โอรส ชนกันตรงๆ เป็นคำสมาส ส่วน ธันว+อาคม กลมกลืนสระเป็นสระสนธิ',
        },
        {
          standard: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)',
          q: 'เลือกคำตอบเติมในช่องว่างเพื่อจำแนกข้อเท็จจริงและข้อคิดเห็น',
          template:
            'ข้อความ "ประเทศไทยมี 77 จังหวัดรวมกรุงเทพมหานคร" เป็น [blank1] ส่วนข้อความ "ทะเลภาคใต้งดงามที่สุดในโลก" เป็น [blank2]',
          blanks: [
            { id: 'blank1', options: ['ข้อเท็จจริง', 'ข้อคิดเห็น', 'คำขวัญ'], correct: 'ข้อเท็จจริง' },
            { id: 'blank2', options: ['ข้อเท็จจริง', 'ข้อคิดเห็น', 'บทนิยาม'], correct: 'ข้อคิดเห็น' },
          ],
          exp: 'ข้อมูลที่ตรวจสอบพิสูจน์ได้คือข้อเท็จจริง ส่วนการประเมินค่า "ที่สุด" คือข้อคิดเห็น',
        },
      ],
      math: [
        {
          standard: 'ค 2.1 ม.3/1-2 (พื้นที่ผิวและปริมาตร)',
          q: 'เลือกคำตอบเติมลงในช่องว่างเพื่อหาปริมาตรทรงกระบอกรัศมี 7 ซม. สูง 10 ซม. (π ≈ 22/7)',
          template: 'สูตรปริมาตรทรงกระบอกคือ [blank1] เมื่อแทนค่าจะได้ปริมาตรเท่ากับ [blank2] ลูกบาศก์เซนติเมตร',
          blanks: [
            { id: 'blank1', options: ['πr²h', '(1/3)πr²h', '2πrh'], correct: 'πr²h' },
            { id: 'blank2', options: ['440', '1,540', '513'], correct: '1,540' },
          ],
          exp: 'ปริมาตรทรงกระบอก = (22/7) × 7 × 7 × 10 = 1,540 ลบ.ซม.',
        },
        {
          standard: 'ค 3.1-3.2 ม.3/1 (แผนภาพกล่องและความน่าจะเป็น)',
          q: 'เลือกคำตอบเติมลงในช่องว่างเกี่ยวกับแผนภาพกล่องและความน่าจะเป็น',
          template:
            'ข้อมูลระหว่าง Q₁ ถึง Q₃ คิดเป็นร้อยละ [blank1] ของข้อมูลทั้งหมด และเมื่อทอดลูกเต๋า 1 ลูกพร้อมโยนเหรียญ 1 เหรียญ จะเกิดผลลัพธ์ทั้งหมด [blank2] แบบ',
          blanks: [
            { id: 'blank1', options: ['25%', '50%', '75%'], correct: '50%' },
            { id: 'blank2', options: ['8', '12', '36'], correct: '12' },
          ],
          exp: 'ช่วง Q₁ ถึง Q₃ ครอบคลุม 50% ตรงกลาง และจำนวนผลลัพธ์ = 6 × 2 = 12 แบบ',
        },
      ],
      sci: [
        {
          standard: 'ว 1.1 ม.3/4 (การถ่ายทอดพลังงานในระบบนิเวศ)',
          q: 'เลือกคำตอบเติมในช่องว่างเกี่ยวกับระบบนิเวศและปรากฏการณ์น้ำขึ้นน้ำลง',
          template:
            'การถ่ายทอดพลังงานในโซ่อาหารเป็นไปตามกฎ [blank1] และปรากฏการณ์น้ำเกิดมักเกิดขึ้นในวัน [blank2]',
          blanks: [
            { id: 'blank1', options: ['10%', '50%', '100%'], correct: '10%' },
            { id: 'blank2', options: ['ขึ้น 15 ค่ำ และแรม 15 ค่ำ', 'ขึ้น 8 ค่ำ และแรม 8 ค่ำ', 'ขึ้น 4 ค่ำ'], correct: 'ขึ้น 15 ค่ำ และแรม 15 ค่ำ' },
          ],
          exp: 'พลังงานส่งต่อลำดับละ 10% และน้ำเกิดเกิดเมื่อดวงอาทิตย์ โลก และดวงจันทร์อยู่แนวเส้นตรงเดียวกัน',
        },
        {
          standard: 'ว 2.1 ม.3/1 (สมบัติของวัสดุและปฏิกิริยาเคมี)',
          q: 'เลือกคำตอบเติมในช่องว่างเรื่องวัสดุพอลิเมอร์และอัตราการเกิดปฏิกิริยาเคมี',
          template:
            'พลาสติกจัดเป็นวัสดุประเภท [blank1] และการบดสารตั้งต้นให้เป็นผงละเอียดจะทำให้ปฏิกิริยาเกิด [blank2]',
          blanks: [
            { id: 'blank1', options: ['พอลิเมอร์', 'เซรามิก', 'โลหะเจือ'], correct: 'พอลิเมอร์' },
            { id: 'blank2', options: ['เร็วขึ้น', 'ช้าลง', 'เท่าเดิม'], correct: 'เร็วขึ้น' },
          ],
          exp: 'พลาสติกเป็นพอลิเมอร์ และการเพิ่มพื้นที่ผิวสัมผัสช่วยเร่งอัตราการเกิดปฏิกิริยาเคมี',
        },
      ],
      eng: [
        {
          standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
          q: 'Choose the correct grammar forms to complete the paragraph.',
          template:
            'If it [blank1] tomorrow, we will cancel the outdoor activity. Our team [blank2] for this competition since last month.',
          blanks: [
            { id: 'blank1', options: ['rain', 'rains', 'rained'], correct: 'rains' },
            { id: 'blank2', options: ['practice', 'practiced', 'has practiced'], correct: 'has practiced' },
          ],
          exp: 'If-Clause Type 1 ใช้ rains และมี since last month ใช้ Present Perfect (has practiced)',
        },
        {
          standard: 'ต 1.2 ม.3/1 (Situational Dialogues)',
          q: 'Choose the most polite responses to complete the dialogue.',
          template:
            'Tourist: "Excuse me, could you tell me how to get to the train station?"\nStudent: "[blank1] Go straight and turn left."\nTourist: "Thank you."\nStudent: "[blank2]"',
          blanks: [
            { id: 'blank1', options: ['Sure, no problem.', 'Never mind.', 'Congratulations!'], correct: 'Sure, no problem.' },
            { id: 'blank2', options: ['You are welcome.', 'See you yesterday.', 'Good luck.'], correct: 'You are welcome.' },
          ],
          exp: 'ตอบรับคำขอร้องใช้ Sure, no problem. และตอบรับคำขอบคุณใช้ You are welcome.',
        },
      ],
    };
    const preset = dropdownPresets[subject][indexWithinType % dropdownPresets[subject].length];
    return {
      id: uid,
      subject,
      examSetId,
      type: 'dropdown',
      maxScore: 1,
      standard: preset.standard,
      difficultyTarget: 'ปานกลาง',
      question: preset.q,
      template: preset.template,
      blanks: preset.blanks,
      explanation: preset.exp,
    };
  }

  // Default MC templates per subject (with slight variation across slots)
  const templatePool =
    subject === 'thai'
      ? makeThaiMcTemplates()
      : subject === 'math'
      ? makeMathMcTemplates()
      : subject === 'sci'
      ? makeSciMcTemplates()
      : makeEngMcTemplates();

  const tpl = templatePool[indexWithinType % templatePool.length];
  const cycleRound = Math.floor(indexWithinType / templatePool.length);
  const variationSuffix = cycleRound > 0 ? ` [แนวข้อสอบ O-NET ชุดที่ ${cycleRound + 1}]` : '';

  const defaultMaxScore = examSetId === 'SET-REAL-2568' && subject === 'eng' ? 3.125 : 1;

  return {
    id: uid,
    subject,
    examSetId,
    type: 'mc',
    maxScore: defaultMaxScore,
    standard: tpl.standard,
    difficultyTarget: tpl.difficultyTarget,
    question: `${tpl.question}${variationSuffix}`,
    options: [...(tpl.options || ['ก', 'ข', 'ค', 'ง'])],
    correctAnswer: tpl.correctAnswer ?? 0,
    explanation: tpl.explanation,
  };
}

export function buildMissingOnetQuestionsForYear(
  existingQuestions: OnetQuestionData[],
  examSetId: string,
  year: string,
  targetSubjects: Array<'thai' | 'math' | 'sci' | 'eng'> = ['thai', 'math', 'sci', 'eng']
): OnetQuestionData[] {
  const existingIds = new Set(existingQuestions.map((q) => q.id));
  const created: OnetQuestionData[] = [];
  let seqSeed = Date.now() % 100000;

  for (const sub of targetSubjects) {
    const spec = getOnetOfficialSpecForYear(year, sub) || ONET_2568_BLUEPRINT_SPEC[sub];
    const currentSubTotal = existingQuestions.filter(
      (q) => q.examSetId === examSetId && q.subject === sub
    ).length;
    let remainingCapacity = Math.max(0, spec.totalQuestions - currentSubTotal);
    if (remainingCapacity === 0) continue;

    const quotaStatus = computeOnetQuotaStatusForYear(existingQuestions, examSetId, year, sub);
    for (const fmt of quotaStatus.formats) {
      const toCreate = Math.min(fmt.remaining, remainingCapacity);
      for (let i = 0; i < toCreate; i++) {
        seqSeed += 1;
        let q = createStarterQuestionForFormat(
          examSetId,
          sub,
          fmt.type,
          fmt.current + i,
          seqSeed
        );
        while (existingIds.has(q.id)) {
          seqSeed += 1;
          q = {
            ...q,
            id: `Q${year}-${examSetId}-${sub.toUpperCase()}-${fmt.type.toUpperCase()}-${seqSeed}`,
          };
        }
        existingIds.add(q.id);
        created.push(q);
        remainingCapacity -= 1;
      }
      if (remainingCapacity <= 0) break;
    }
  }

  return created;
}

export function buildMissingOnet2568Questions(
  existingQuestions: OnetQuestionData[],
  examSetId = 'SET-REAL-2568',
  targetSubjects: Array<'thai' | 'math' | 'sci' | 'eng'> = ['thai', 'math', 'sci', 'eng']
): OnetQuestionData[] {
  return buildMissingOnetQuestionsForYear(existingQuestions, examSetId, '2568', targetSubjects);
}

export function buildStarterTeacherPracticeQuestions(
  existingQuestions: OnetQuestionData[],
  examSetId = 'SET-TEACHER-PRACTICE',
  targetSubjects: Array<'thai' | 'math' | 'sci' | 'eng'> = ['thai', 'math', 'sci', 'eng']
): OnetQuestionData[] {
  const existingIds = new Set(existingQuestions.map((q) => q.id));
  const created: OnetQuestionData[] = [];
  let seqSeed = Date.now() % 100000;

  const practiceMix: Array<{ type: OnetQuestionType; count: number }> = [
    { type: 'mc', count: 14 },
    { type: 'dnd', count: 3 },
    { type: 'dropdown', count: 3 },
  ];

  for (const sub of targetSubjects) {
    const currentSubTotal = existingQuestions.filter(
      (q) => q.examSetId === examSetId && q.subject === sub
    ).length;
    let remaining = Math.max(0, PRACTICE_EXAM_QUESTION_COUNT - currentSubTotal);
    if (remaining === 0) continue;

    for (const fmt of practiceMix) {
      const currentFmtCount = existingQuestions.filter(
        (q) => q.examSetId === examSetId && q.subject === sub && q.type === fmt.type
      ).length;
      const toCreate = Math.min(Math.max(0, fmt.count - currentFmtCount), remaining);
      for (let i = 0; i < toCreate; i++) {
        seqSeed += 1;
        let q = createStarterQuestionForFormat(
          examSetId,
          sub,
          fmt.type,
          currentFmtCount + i,
          seqSeed
        );
        while (existingIds.has(q.id)) {
          seqSeed += 1;
          q = {
            ...q,
            id: `QPRAC-${sub.toUpperCase()}-${fmt.type.toUpperCase()}-${seqSeed}`,
          };
        }
        existingIds.add(q.id);
        created.push(q);
        remaining -= 1;
      }
      if (remaining <= 0) break;
    }
  }

  return created;
}

export interface Eng2568InstructionItem {
  key: string;
  text: string;
}

export const DEFAULT_ENG_2568_Q10_INSTRUCTIONS: Eng2568InstructionItem[] = [
  {
    key: 'A',
    text: 'Prepare the burgers, by mixing the beef mince with salt, pepper, onion and eggs.',
  },
  {
    key: 'B',
    text: 'Use hands or a burger mold to shape the meat mixture into flat burger patties.',
  },
  {
    key: 'C',
    text: 'Fry the burgers for 5-6 minutes on each side.',
  },
  {
    key: 'D',
    text: 'Make the burger sauce, by whisking together mayonnaise, ketchup, mustard and vinegar in a bowl.',
  },
  {
    key: 'E',
    text: 'Fill the buns with the burger, lettuce, cheese and tomato slides.',
  },
  {
    key: 'F',
    text: 'Toast the hamburger buns and spread burger sauce on the bottom.',
  },
];

export const DEFAULT_ENG_2568_Q10_SEQUENCE = ['D', 'A', 'B', 'C', 'F', 'E'];

export function buildEng2568Q10DropdownSpec(
  instructions?: Eng2568InstructionItem[],
  answerSeq?: string[]
): {
  instructionsTextBlock: string;
  template: string;
  blanks: QuestionBlankSpec[];
} {
  const normalizedInstructions =
    Array.isArray(instructions) && instructions.length > 0
      ? instructions
          .map((item, idx) => ({
            key: String(item.key || String.fromCharCode(65 + idx))
              .trim()
              .toUpperCase(),
            text: String(item.text || '').trim(),
          }))
          .filter((item) => item.key && item.text)
      : DEFAULT_ENG_2568_Q10_INSTRUCTIONS;

  const letters = normalizedInstructions.map((item) => item.key);
  const expected =
    Array.isArray(answerSeq) && answerSeq.length === normalizedInstructions.length
      ? answerSeq.map((k) => String(k || '').trim().toUpperCase())
      : DEFAULT_ENG_2568_Q10_SEQUENCE.slice(0, normalizedInstructions.length);

  const instructionsTextBlock = normalizedInstructions
    .map((item) => `${item.key}. ${item.text}`)
    .join('\n');

  const templateLines = expected.map(
    (_, idx) => `ข้อย่อย 10.${idx + 1} (Picture ${idx + 1} — ขั้นตอนที่ ${idx + 1}): [blank${idx + 1}]`
  );

  const blanks: QuestionBlankSpec[] = expected.map((correctKey, idx) => ({
    id: `blank${idx + 1}`,
    options: letters,
    correct: correctKey,
  }));

  return {
    instructionsTextBlock,
    template: templateLines.join('\n'),
    blanks,
  };
}

