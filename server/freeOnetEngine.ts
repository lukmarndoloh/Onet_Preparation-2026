import { extractText } from 'unpdf';
import {
  buildMissingOnetQuestionsForYear,
  createStarterQuestionForFormat,
  getNietsSourcesByYear,
  getOnetOfficialSpecForYear,
  ONET_66_68_OFFICIAL_CONTENT,
  PRACTICE_EXAM_QUESTION_COUNT,
  type OnetQuestionType,
} from '../src/utils/onet2568Spec.ts';

export interface FreeMcQuestion {
  subject: string;
  standard: string;
  difficultyTarget: string;
  sourceLabel?: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export interface FreeStudioQuestion {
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

interface CuratedExamEntry extends FreeMcQuestion {
  category: 'real_onet' | 'pre_onet';
  year: '2566' | '2567' | '2568' | '2569';
  keywords: string[];
}

const SUBJECT_NAMES: Record<string, string> = {
  math: 'คณิตศาสตร์',
  sci: 'วิทยาศาสตร์',
  thai: 'ภาษาไทย',
  eng: 'ภาษาอังกฤษ',
};

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffleWithAnswer(
  correctVal: string,
  distractors: string[]
): { options: string[]; correctAnswer: number } {
  const uniqueDistractors: string[] = [];
  for (const d of distractors) {
    if (d !== correctVal && !uniqueDistractors.includes(d)) {
      uniqueDistractors.push(d);
    }
  }
  let pad = 1;
  while (uniqueDistractors.length < 3) {
    const candidate = `${correctVal} (ตัวเลือก ${pad++})`;
    if (candidate !== correctVal && !uniqueDistractors.includes(candidate)) {
      uniqueDistractors.push(candidate);
    }
  }
  const items = [
    { text: correctVal, isCorrect: true },
    ...uniqueDistractors.slice(0, 3).map((text) => ({ text, isCorrect: false })),
  ];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return {
    options: items.map((i) => i.text),
    correctAnswer: items.findIndex((i) => i.isCorrect),
  };
}

// ============================================================
// 1. CURATED OFFICIAL O-NET (2566–2568) EXAM BANK (REAL NIETS ONLY)
// ============================================================

const CURATED_EXAM_BANK: CuratedExamEntry[] = [
  // ---------- MATH ----------
  {
    subject: 'math',
    category: 'real_onet',
    year: '2566',
    sourceLabel: 'ข้อสอบจริง O-NET 2566 (สทศ.)',
    standard: 'ค 1.1 ม.3/1 (เลขยกกำลัง)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['เลขยกกำลัง', 'ทฤษฎีบทเลขยกกำลัง', 'ค 1.1', '2566'],
    question: 'ค่าของ (3⁻² × 9²) ÷ 3⁻¹ เท่ากับข้อใด',
    options: ['3', '9', '27', '81'],
    correctAnswer: 2,
    explanation: 'แปลง 9² = (3²)² = 3⁴ จะได้ (3⁻² × 3⁴) ÷ 3⁻¹ = 3² ÷ 3⁻¹ = 3²⁻⁽⁻¹⁾ = 3³ = 27',
  },
  {
    subject: 'math',
    category: 'real_onet',
    year: '2567',
    sourceLabel: 'ข้อสอบจริง O-NET 2567 (mathM3-67.pdf - สทศ.)',
    standard: 'ค 1.2 ม.3/1-2 (พหุนามและฟังก์ชันกำลังสอง)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['พหุนาม', 'ฟังก์ชันกำลังสอง', 'พาราโบลา', 'จุดยอด', '2567'],
    question: 'กราฟของฟังก์ชันกำลังสอง y = 2(x - 3)² + 5 มีจุดยอดอยู่ที่จุดใด และมีลักษณะอย่างไร',
    options: [
      'จุด (3, 5) กราฟหงาย',
      'จุด (-3, 5) กราฟหงาย',
      'จุด (3, 5) กราฟคว่ำ',
      'จุด (-3, -5) กราฟคว่ำ',
    ],
    correctAnswer: 0,
    explanation: 'จากรูปมาตรฐาน y = a(x - h)² + k ได้ a = 2 > 0 (กราฟหงาย) และจุดยอด (h, k) = (3, 5)',
  },
  {
    subject: 'math',
    category: 'real_onet',
    year: '2567',
    sourceLabel: 'ข้อสอบจริง O-NET 2567 (mathM3-67.pdf - สทศ.)',
    standard: 'ค 2.2 ม.3/1-3 (ความคล้าย ตรีโกณมิติ วงกลม)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['ตรีโกณมิติ', 'ความคล้าย', 'วงกลม', 'เงา', '2567'],
    question: 'เสาธงสูง 12 เมตร ทอดเงายาว 9 เมตร ในเวลาเดียวกัน ต้นไม้ใกล้เคียงทอดเงายาว 6 เมตร ต้นไม้สูงกี่เมตร',
    options: ['6 เมตร', '8 เมตร', '9 เมตร', '10 เมตร'],
    correctAnswer: 1,
    explanation: 'ใช้สมบัติสามเหลี่ยมคล้าย: ความสูงต้นไม้ / 6 = 12 / 9 ⇒ ความสูงต้นไม้ = (12 × 6) / 9 = 8 เมตร',
  },
  {
    subject: 'math',
    category: 'real_onet',
    year: '2568',
    sourceLabel: 'ข้อสอบจริง O-NET 2568 (MathM368.pdf - สทศ.)',
    standard: 'ค 1.3 ม.3/1-3 (อสมการ สมการกำลังสอง ระบบสมการ)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['ระบบสมการ', 'สมการเชิงเส้น', 'โจทย์ปัญหา', 'ค 1.3', '2568'],
    question: 'สวนสัตว์แห่งหนึ่งเก็บค่าเข้าชมผู้ใหญ่คนละ 80 บาท เด็กคนละ 30 บาท วันหนึ่งมีผู้เข้าชม 120 คน เก็บเงินได้ 6,600 บาท มีผู้ใหญ่เข้าชมกี่คน',
    options: ['48 คน', '56 คน', '60 คน', '72 คน'],
    correctAnswer: 2,
    explanation: 'ให้ผู้ใหญ่ x คน เด็ก 120 - x คน จะได้ 80x + 30(120 - x) = 6,600 ⇒ 50x + 3,600 = 6,600 ⇒ x = 60 คน',
  },
  {
    subject: 'math',
    category: 'real_onet',
    year: '2568',
    sourceLabel: 'ข้อสอบจริง O-NET 2568 (MathM368.pdf - สทศ.)',
    standard: 'ค 2.1 ม.3/1-2 (พื้นที่ผิวและปริมาตร)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['ปริมาตร', 'กรวย', 'ทรงกระบอก', 'พื้นที่ผิว', '2568'],
    question: 'กรวยตันอันหนึ่งมีรัศมีฐานยาว 7 เซนติเมตร และสูงตรง 12 เซนติเมตร จะมีปริมาตรกี่ลูกบาศก์เซนติเมตร (กำหนด π ≈ 22/7)',
    options: ['264 ลบ.ซม.', '528 ลบ.ซม.', '616 ลบ.ซม.', '1,848 ลบ.ซม.'],
    correctAnswer: 2,
    explanation: 'ปริมาตรกรวย = (1/3)πr²h = (1/3) × (22/7) × 7 × 7 × 12 = 22 × 7 × 4 = 616 ลูกบาศก์เซนติเมตร',
  },

  // ---------- SCIENCE ----------
  {
    subject: 'sci',
    category: 'real_onet',
    year: '2566',
    sourceLabel: 'ข้อสอบจริง O-NET 2566 (สทศ.)',
    standard: 'ว 1.1 ม.3/4 (การถ่ายทอดพลังงานในระบบนิเวศ)',
    difficultyTarget: 'ง่าย',
    keywords: ['ระบบนิเวศ', 'โซ่อาหาร', 'พลังงาน', '10%', '2566'],
    question: 'ในโซ่อาหาร: หญ้า → ตั๊กแตน → กบ → งู หากหญ้าสะสมพลังงานไว้ 15,000 กิโลแคลอรี กบจะได้รับพลังงานประมาณกี่กิโลแคลอรี',
    options: ['15 กิโลแคลอรี', '150 กิโลแคลอรี', '1,500 กิโลแคลอรี', '15,000 กิโลแคลอรี'],
    correctAnswer: 1,
    explanation: 'ตามกฎ 10% ตั๊กแตนได้รับ 10% ของ 15,000 = 1,500 กิโลแคลอรี และกบได้รับ 10% ของ 1,500 = 150 กิโลแคลอรี',
  },
  {
    subject: 'sci',
    category: 'real_onet',
    year: '2567',
    sourceLabel: 'ข้อสอบจริง O-NET 2567 (sciM3-67.pdf - สทศ.)',
    standard: 'ว 1.3 ม.3/2 (พันธุกรรมและการถ่ายทอดลักษณะ)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['พันธุกรรม', 'ยีน', 'โครโมโซม', 'ไมโอซิส', '2567'],
    question: 'พ่อและแม่มีจีโนไทป์ของลักษณะหนึ่งเป็น Tt ทั้งคู่ (T แทนยีนเด่น, t แทนยีนด้อย) โอกาสที่ลูกจะแสดงลักษณะด้อยคิดเป็นร้อยละเท่าใด',
    options: ['ร้อยละ 0', 'ร้อยละ 25', 'ร้อยละ 50', 'ร้อยละ 75'],
    correctAnswer: 1,
    explanation: 'Tt × Tt ให้รุ่นลูก TT : Tt : tt ในอัตราส่วน 1 : 2 : 1 ดังนั้นโอกาสเกิด tt (ลักษณะด้อย) เท่ากับ 1/4 หรือร้อยละ 25',
  },
  {
    subject: 'sci',
    category: 'real_onet',
    year: '2567',
    sourceLabel: 'ข้อสอบจริง O-NET 2567 (sciM3-67.pdf - สทศ.)',
    standard: 'ว 3.1 ม.3/2 (ระบบสุริยะและปรากฏการณ์น้ำขึ้นน้ำลง)',
    difficultyTarget: 'ง่าย',
    keywords: ['น้ำขึ้นน้ำลง', 'น้ำเกิด', 'ดวงจันทร์', 'ระบบสุริยะ', '2567'],
    question: 'ปรากฏการณ์ "น้ำเกิด" (ระดับน้ำขึ้นสูงสุดและลงต่ำสุดต่างกันมาก) มักเกิดขึ้นในช่วงเวลาใด',
    options: [
      'วันขึ้น 8 ค่ำ และแรม 8 ค่ำ',
      'วันขึ้น 15 ค่ำ และแรม 15 ค่ำ',
      'วันขึ้น 4 ค่ำ และแรม 4 ค่ำ',
      'วันแรม 11 ค่ำ เท่านั้น',
    ],
    correctAnswer: 1,
    explanation: 'วันขึ้น 15 ค่ำ (เพ็ญ) และแรม 15 ค่ำ (เดือนดับ) ดวงอาทิตย์ โลก และดวงจันทร์อยู่ในแนวเส้นตรงเดียวกัน แรงดึงดูดเสริมกันจึงเกิดน้ำเกิด',
  },
  {
    subject: 'sci',
    category: 'real_onet',
    year: '2568',
    sourceLabel: 'ข้อสอบจริง O-NET 2568 (ScienceM368.pdf - สทศ.)',
    standard: 'ว 2.1 ม.3/1 (สมบัติของวัสดุและปฏิกิริยาเคมี)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['พอลิเมอร์', 'เซรามิก', 'ปฏิกิริยาเคมี', 'วัสดุ', '2568'],
    question: 'ข้อใดเป็นการเปลี่ยนแปลงทางเคมีทั้งหมด',
    options: [
      'การหลอมเหลวของน้ำแข็ง และการระเหิดของลูกเหม็น',
      'การเกิดสนิมเหล็ก และการหมักน้ำส้มสายชู',
      'การละลายน้ำตาล และการฉีกกระดาษ',
      'การต้มน้ำให้เดือด และการกลั่นลำดับส่วน',
    ],
    correctAnswer: 1,
    explanation: 'การเกิดสนิมเหล็กและการหมักน้ำส้มสายชูทำให้เกิดสารใหม่ที่มีสมบัติเปลี่ยนไป จึงเป็นการเปลี่ยนแปลงทางเคมี',
  },
  {
    subject: 'sci',
    category: 'real_onet',
    year: '2568',
    sourceLabel: 'ข้อสอบจริง O-NET 2568 (ScienceM368.pdf - สทศ.)',
    standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['ไฟฟ้า', 'หน่วยไฟฟ้า', 'กำลังไฟฟ้า', 'โอห์ม', '2568'],
    question: 'เครื่องทำน้ำอุ่นขนาด 3,000 วัตต์ เปิดใช้งานวันละ 20 นาที เป็นเวลา 30 วัน หากค่าไฟฟ้าหน่วยละ 4 บาท ต้องจ่ายค่าไฟฟ้าจากเครื่องนี้กี่บาท',
    options: ['80 บาท', '120 บาท', '160 บาท', '240 บาท'],
    correctAnswer: 1,
    explanation: 'เวลาใช้งานรวม = (20/60) × 30 = 10 ชั่วโมง; จำนวนหน่วย = (3,000 × 10) / 1,000 = 30 หน่วย; ค่าไฟ = 30 × 4 = 120 บาท',
  },

  // ---------- THAI ----------
  {
    subject: 'thai',
    category: 'real_onet',
    year: '2566',
    sourceLabel: 'ข้อสอบจริง O-NET 2566 (สทศ.)',
    standard: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['ข้อเท็จจริง', 'ข้อคิดเห็น', 'จับใจความ', '2566'],
    question: 'ข้อความใดต่อไปนี้เป็น "ข้อเท็จจริง" ทั้งประโยค',
    options: [
      'การออกกำลังกายเป็นสิ่งที่ทุกคนควรปฏิบัติเพื่อชีวิตที่มีความสุข',
      'จังหวัดเชียงใหม่มีอากาศหนาวเย็นน่าท่องเที่ยวมากกว่าทุกจังหวัด',
      'ประเทศไทยมีอาณาเขตทิศเหนือติดกับสาธารณรัฐแห่งสหภาพเมียนมาและลาว',
      'อาหารพื้นเมืองภาคเหนือมีรสชาติกลมกล่อมถูกปากนักท่องเที่ยวต่างชาติ',
    ],
    correctAnswer: 2,
    explanation: 'ข้อเท็จจริงคือข้อความที่ตรวจสอบพิสูจน์ได้จริง ไม่แสดงอารมณ์ความรู้สึกหรือการประเมินค่า',
  },
  {
    subject: 'thai',
    category: 'real_onet',
    year: '2567',
    sourceLabel: 'ข้อสอบจริง O-NET 2567 (thaiM3-67.pdf - สทศ.)',
    standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['คำสมาส', 'คำสนธิ', 'บาลี', 'สันสกฤต', '2567'],
    question: 'คำในข้อใดเป็น "คำสมาสที่มีสนธิ" ทุกคำ',
    options: [
      'ราชการ, พลเมือง',
      'มโหฬาร, วิทยาคาร',
      'ผลไม้, ศิลปกรรม',
      'สุภาพบุรุษ, คุณค่า',
    ],
    correctAnswer: 1,
    explanation: 'มโหฬาร (มหา + โอฬาร) และ วิทยาคาร (วิทยา + อาคาร) เป็นการเชื่อมกลมกลืนเสียงสระแบบสระสนธิ',
  },
  {
    subject: 'thai',
    category: 'real_onet',
    year: '2567',
    sourceLabel: 'ข้อสอบจริง O-NET 2567 (thaiM3-67.pdf - สทศ.)',
    standard: 'ท 5.1 ม.3/2 (โวหารภาพพจน์และคุณค่าวรรณคดี)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['ภาพพจน์', 'บุคลาธิษฐาน', 'อุปมา', 'อุปลักษณ์', '2567'],
    question: 'ข้อความ "สายลมหนาวพัดมากระซิบข้างหูปลอบโยนหัวใจที่เหนื่อยล้า" ใช้โวหารภาพพจน์ชนิดใด',
    options: ['อุปมา', 'อุปลักษณ์', 'บุคลาธิษฐาน', 'อติพจน์'],
    correctAnswer: 2,
    explanation: 'บุคลาธิษฐานคือการสมมติให้สิ่งไม่มีชีวิต (สายลม) มีกิริยาอาการเหมือนมนุษย์ (กระซิบ, ปลอบโยน)',
  },
  {
    subject: 'thai',
    category: 'real_onet',
    year: '2568',
    sourceLabel: 'ข้อสอบจริง O-NET 2568 (ThaiM368.pdf - สทศ.)',
    standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['ระดับภาษา', 'ภาษาทางการ', 'ราชาศัพท์', '2568'],
    question: 'ประโยคใดใช้ภาษา "ระดับทางการ" ได้เหมาะสมที่สุดในการเขียนรายงานวิชาการ',
    options: [
      'นักเรียนหลายคนบ่นอุบว่าข้อสอบปีนี้หินสุดๆ',
      'ทางโรงเรียนได้จัดโครงการติวเข้มเพื่อยกระดับผลสัมฤทธิ์ทางการเรียน',
      'ผลสำรวจชี้ให้เห็นว่าผู้เรียนร้อยละ 75 มีพัฒนาการด้านการอ่านเพิ่มขึ้น',
      'คุณครูเลยแนะแนวทางให้เด็กๆ ฝึกทำโจทย์ทุกวันก่อนสอบจริง',
    ],
    correctAnswer: 2,
    explanation: 'ใช้ถ้อยคำสุภาพ ตรงตามหลักไวยากรณ์ มีข้อมูลเชิงประจักษ์ และไม่มีภาษาปากหรือคำสแลง',
  },

  // ---------- ENGLISH ----------
  {
    subject: 'eng',
    category: 'real_onet',
    year: '2566',
    sourceLabel: 'ข้อสอบจริง O-NET 2566 (สทศ.)',
    standard: 'ต 1.1 ม.3/4 (Reading Comprehension & Signs)',
    difficultyTarget: 'ง่าย',
    keywords: ['Sign', 'Notice', 'Reading', 'ป้าย', '2566'],
    question: 'If you see a sign "STAFF ONLY" on a door at a hospital, what does it mean?',
    options: [
      'Visitors can wait inside this room.',
      'Only people who work here may enter.',
      'You must take off your shoes before entering.',
      'This room is closed for repair today.',
    ],
    correctAnswer: 1,
    explanation: '"STAFF ONLY" หมายถึงอนุญาตให้เฉพาะเจ้าหน้าที่หรือบุคลากรของสถานที่นั้นเข้าเท่านั้น',
  },
  {
    subject: 'eng',
    category: 'real_onet',
    year: '2567',
    sourceLabel: 'ข้อสอบจริง O-NET 2567 (engM3-67.pdf - สทศ.)',
    standard: 'ต 1.2 ม.3/1 (Situational Dialogues)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['Dialogue', 'Conversation', 'Situation', '2567'],
    question: 'Ploy: "I won first prize in the English speech contest!"\nNicha: "______"',
    options: [
      'Never mind.',
      'Congratulations! I am proud of you.',
      'Get well soon.',
      'Excuse me, where is the stage?',
    ],
    correctAnswer: 1,
    explanation: 'เมื่อเพื่อนได้รับรางวัลหรือข่าวดี ต้องแสดงความยินดีด้วยประโยค "Congratulations!"',
  },
  {
    subject: 'eng',
    category: 'real_onet',
    year: '2567',
    sourceLabel: 'ข้อสอบจริง O-NET 2567 (engM3-67.pdf - สทศ.)',
    standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
    difficultyTarget: 'ยาก',
    keywords: ['Passive Voice', 'Present Perfect', 'Grammar', '2567'],
    question: 'The new science laboratory ______ by the students since last Monday.',
    options: ['has used', 'has been used', 'is using', 'was using'],
    correctAnswer: 1,
    explanation: 'ประธาน "The new science laboratory" เป็นผู้ถูกใช้ (Passive Voice) ร่วมกับ "since last Monday" จึงใช้ Present Perfect Passive: has been + V.3',
  },
  {
    subject: 'eng',
    category: 'real_onet',
    year: '2568',
    sourceLabel: 'ข้อสอบจริง O-NET 2568 (EnglishM368.pdf - สทศ.)',
    standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['If-Clause', 'Grammar', 'Conditional', '2568'],
    question: 'If it ______ tomorrow, the school will cancel the outdoor sports day.',
    options: ['rain', 'rains', 'rained', 'will rain'],
    correctAnswer: 1,
    explanation: 'If-Clause Type 1 (เงื่อนไขที่เป็นไปได้ในอนาคต): If + Present Simple (it rains), S + will + V.inf',
  },
  // ---------- PRE O-NET 2569 (อ้างอิงมาตรฐาน 2566–2568) ----------
  {
    subject: 'math',
    category: 'pre_onet',
    year: '2569',
    sourceLabel: 'แนวข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน O-NET 66–68)',
    standard: 'ค 1.2 ม.3/1-2 (พหุนามและฟังก์ชันกำลังสอง)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['Pre O-NET 2569', 'พหุนาม', 'ฟังก์ชันกำลังสอง', 'จุดยอด'],
    question: 'กราฟของฟังก์ชันกำลังสอง y = -(x + 2)² + 9 มีจุดยอดอยู่ที่พิกัดใด และให้ค่าสูงสุดหรือต่ำสุดเท่าใด',
    options: [
      'จุดยอด (-2, 9) ค่าสูงสุดคือ 9',
      'จุดยอด (2, 9) ค่าสูงสุดคือ 9',
      'จุดยอด (-2, 9) ค่าต่ำสุดคือ 9',
      'จุดยอด (2, -9) ค่าต่ำสุดคือ -9',
    ],
    correctAnswer: 0,
    explanation: 'จาก y = a(x - h)² + k ได้ a = -1 < 0 (กราฟคว่ำ มีค่าสูงสุด) และจุดยอด (-2, 9) ค่าสูงสุดคือ 9',
  },
  {
    subject: 'sci',
    category: 'pre_onet',
    year: '2569',
    sourceLabel: 'แนวข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน O-NET 66–68)',
    standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['Pre O-NET 2569', 'ไฟฟ้า', 'กำลังไฟฟ้า', 'กฎของโอห์ม'],
    question: 'หม้อหุงข้าวขนาด 1,200 วัตต์ เสียบใช้งานวันละ 30 นาที เป็นเวลา 30 วัน หากค่าไฟฟ้าหน่วยละ 4 บาท ต้องจ่ายค่าไฟฟ้าเดือนละกี่บาท',
    options: ['48 บาท', '72 บาท', '96 บาท', '144 บาท'],
    correctAnswer: 1,
    explanation: 'เวลาใช้งานรวม = (30/60) × 30 = 15 ชั่วโมง; หน่วยไฟฟ้า = (1,200 × 15) / 1,000 = 18 หน่วย; ค่าไฟ = 18 × 4 = 72 บาท',
  },
  {
    subject: 'thai',
    category: 'pre_onet',
    year: '2569',
    sourceLabel: 'แนวข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน O-NET 66–68)',
    standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['Pre O-NET 2569', 'คำสมาส', 'คำสนธิ', 'ระดับภาษา'],
    question: 'คำในข้อใดมีทั้งคำสมาสแบบไม่มีสนธิ และคำสมาสที่มีสนธิอยู่ด้วยกัน',
    options: [
      'ภูมิศาสตร์ และ มโหฬาร',
      'ผลไม้ และ ราชวัง',
      'แม่น้ำ และ ลูกเสือ',
      'ก๋วยเตี๋ยว และ ซาลาเปา',
    ],
    correctAnswer: 0,
    explanation: 'ภูมิศาสตร์ (ภูมิ + ศาสตร์) เป็นคำสมาสไม่มีสนธิ ส่วน มโหฬาร (มหา + โอฬาร) เป็นคำสมาสมีสระสนธิ',
  },
  {
    subject: 'eng',
    category: 'pre_onet',
    year: '2569',
    sourceLabel: 'แนวข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน O-NET 66–68)',
    standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
    difficultyTarget: 'ปานกลาง',
    keywords: ['Pre O-NET 2569', 'If-Clause', 'Grammar'],
    question: 'If the school library ______ earlier on Saturdays, more Grade 9 students would visit to prepare for O-NET.',
    options: ['opens', 'opened', 'will open', 'has opened'],
    correctAnswer: 1,
    explanation: 'ประโยคหลักใช้ "would visit" จึงเป็น If-Clause Type 2 (If + Past Simple V.2) ใช้ "opened"',
  },
];

export function freeSearchOnetExams(params: {
  subject: string;
  examCategory?: string;
  year: string;
  topic: string;
  count: number;
}): {
  analysisSummary: string;
  blueprintTrends: string[];
  sources: Array<{ title: string; uri: string }>;
  questions: FreeStudioQuestion[];
} {
  const subjectLabel = SUBJECT_NAMES[params.subject] || 'คณิตศาสตร์';
  const topicClean = params.topic.trim().toLowerCase();
  const effectiveYear =
    params.year === '2566' ||
    params.year === '2567' ||
    params.year === '2568' ||
    params.year === '2569'
      ? params.year
      : '2566-2569';
  const effectiveCategory =
    params.examCategory === 'real_onet' || params.examCategory === 'pre_onet'
      ? params.examCategory
      : effectiveYear === '2569'
      ? 'pre_onet'
      : 'all';

  const pool: Array<CuratedExamEntry & Partial<FreeStudioQuestion>> = CURATED_EXAM_BANK.filter((b) => {
    if (effectiveCategory === 'real_onet') return b.category === 'real_onet';
    if (effectiveCategory === 'pre_onet') return b.category === 'pre_onet';
    return true;
  }).map((b) => ({
    ...b,
    type: 'mc' as OnetQuestionType,
  }));

  const enrichCandidates: Array<{
    year: '2569' | '2568' | '2567';
    setId: string;
    category: 'real_onet' | 'pre_onet';
  }> = [
    { year: '2569', setId: 'SET-PRE-2569', category: 'pre_onet' },
    { year: '2568', setId: 'SET-REAL-2568', category: 'real_onet' },
    { year: '2567', setId: 'SET-REAL-2567', category: 'real_onet' },
  ];

  const enrichYears = enrichCandidates.filter((entry) => {
    if (effectiveCategory !== 'all' && entry.category !== effectiveCategory) return false;
    if (effectiveYear === '2566-2569') return true;
    return entry.year === effectiveYear;
  });

  for (const { year: yr, setId, category } of enrichYears) {
    const pdfRef = getNietsSourcesByYear(yr === '2567' ? '2567' : '2568', params.subject)[0];
    const officialPool = buildMissingOnetQuestionsForYear([], setId, yr, [
      params.subject as 'thai' | 'math' | 'sci' | 'eng',
    ]).sort((a, b) => (a.type !== 'mc' ? 0 : 1) - (b.type !== 'mc' ? 0 : 1));

    for (const oq of officialPool) {
      if (!pool.some((p) => p.question === oq.question && p.year === yr)) {
        pool.push({
          subject: oq.subject,
          category,
          year: yr,
          sourceLabel:
            yr === '2569'
              ? 'แนวข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน 66–68)'
              : `ข้อสอบจริง O-NET ${yr} (${pdfRef?.fileName || 'สทศ.'})`,
          standard: oq.standard,
          difficultyTarget: oq.difficultyTarget || 'ปานกลาง',
          keywords: [oq.standard, oq.type, yr],
          type: oq.type as OnetQuestionType,
          question: oq.question,
          options: oq.options || ['ก', 'ข', 'ค', 'ง'],
          correctAnswer: oq.correctAnswer ?? 0,
          explanation: oq.explanation,
          ...(oq.itemNumber ? { itemNumber: oq.itemNumber } : {}),
          ...(oq.maxScore ? { maxScore: oq.maxScore } : {}),
          ...(oq.pairs ? { pairs: oq.pairs } : {}),
          ...(oq.template ? { template: oq.template } : {}),
          ...(oq.blanks ? { blanks: oq.blanks } : {}),
          ...(oq.numericAnswer !== undefined
            ? { numericAnswer: oq.numericAnswer, numericTolerance: oq.numericTolerance ?? 0 }
            : {}),
          ...(oq.trueFalseItems ? { trueFalseItems: oq.trueFalseItems } : {}),
          ...(oq.orderItems ? { orderItems: oq.orderItems } : {}),
          ...(oq.complexOptions ? { complexOptions: oq.complexOptions } : {}),
          ...(oq.essayParts ? { essayParts: oq.essayParts } : {}),
        });
      }
    }
  }

  let matched = pool.filter((item) => {
    if (item.subject !== params.subject) return false;
    if (effectiveYear !== '2566-2569' && item.year !== effectiveYear) return false;
    return true;
  });

  if (topicClean) {
    const topicFiltered = matched.filter(
      (item) =>
        item.question.toLowerCase().includes(topicClean) ||
        item.standard.toLowerCase().includes(topicClean) ||
        item.keywords.some((k) => k.toLowerCase().includes(topicClean))
    );
    if (topicFiltered.length > 0) {
      matched = topicFiltered;
    }
  }

  if (matched.length < params.count) {
    const fallbackSameSubject = pool.filter(
      (item) => item.subject === params.subject && !matched.includes(item)
    );
    matched = [...matched, ...fallbackSameSubject];
  }

  const selected: FreeStudioQuestion[] = matched
    .slice(0, params.count)
    .map(({ category: _c, year: _y, keywords: _k, ...q }) => ({
      ...q,
      type: q.type || 'mc',
    }));

  const standardCounts: Record<string, number> = {};
  selected.forEach((q) => {
    standardCounts[q.standard] = (standardCounts[q.standard] || 0) + 1;
  });
  const topStandards = Object.entries(standardCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([std]) => std);

  const specYear =
    effectiveYear === '2569'
      ? '2569'
      : effectiveYear === '2567'
      ? '2567'
      : effectiveYear === '2566'
      ? '2566'
      : '2568';
  const officialSpec = getOnetOfficialSpecForYear(specYear, params.subject);
  const orderedNiets = getNietsSourcesByYear(
    effectiveYear === '2566-2569' || effectiveYear === '2569' ? 'all' : specYear,
    params.subject
  );
  const primaryNiets = orderedNiets[0];

  const yearDesc =
    effectiveYear === '2566-2569'
      ? 'ข้อสอบจริง O-NET สทศ. ปีการศึกษา 2566–2568 และ Pre O-NET ปี 2569'
      : effectiveYear === '2569'
      ? 'แนวข้อสอบ Pre O-NET ปีการศึกษา 2569 (อ้างอิงมาตรฐาน 66–68)'
      : `เฉพาะข้อสอบจริง O-NET สทศ. ปีการศึกษา ${effectiveYear}`;

  const analysisSummary =
    `การวิเคราะห์ข้อสอบ O-NET ระดับชั้น ม.3 วิชา${subjectLabel} (${yearDesc}) อ้างอิงมาตรฐาน/ตัวชี้วัดฉบับจริงจาก สทศ. (${primaryNiets?.fileName || 'สทศ.'}) ` +
    `พบข้อสอบตรงเงื่อนไข ${selected.length} ข้อ${params.topic ? ` โดยเน้นหัวข้อ "${params.topic}"` : ''} ` +
    `โครงสร้าง${effectiveYear === '2569' ? ' Pre O-NET 2569' : `ปี ${specYear}`} วิชา${subjectLabel}: ${officialSpec?.summaryText || ''} ` +
    `ตัวชี้วัดสำคัญที่พบบ่อยคือ ${topStandards.slice(0, 2).join(' และ ')} สามารถเปิดดูต้นฉบับ PDF จาก สทศ. ปี 67–68 ด้านขวามือได้ทันที`;

  const spec67 = getOnetOfficialSpecForYear('2567', params.subject);
  const spec68 = getOnetOfficialSpecForYear('2568', params.subject);
  const spec69 = getOnetOfficialSpecForYear('2569', params.subject);

  const blueprintTrends = [
    `Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน 66–68): ${spec69?.summaryText || ''}`,
    `ปี 2568 (${getNietsSourcesByYear('2568', params.subject)[0]?.fileName}): ${spec68?.summaryText || ''}`,
    `ปี 2567 (${getNietsSourcesByYear('2567', params.subject)[0]?.fileName}): ${spec67?.summaryText || ''}`,
    `ตัวชี้วัดที่ออกสอบต่อเนื่อง (2566–2568 และ Pre O-NET 69): ${topStandards[0] || ONET_66_68_OFFICIAL_CONTENT[params.subject as 'thai' | 'math' | 'sci' | 'eng']?.[0]?.standard || ''}`,
  ];

  const sources = [
    ...orderedNiets.map((s) => ({ title: s.title, uri: s.uri })),
    {
      title: 'คลังข้อสอบ O-NET ม.3 พร้อมเฉลยทั้งหมด (สทศ. NIETS)',
      uri: 'https://www.niets.or.th/th/catalog/view/254',
    },
  ];

  return {
    analysisSummary,
    blueprintTrends,
    sources,
    questions: selected,
  };
}

// ============================================================
// 2. FREE O-NET 2566–2568 QUESTION GENERATOR (NO BLUEPRINT 69)
// ============================================================

function genMathMc(standard: string, difficulty: string, topicHint: string): FreeStudioQuestion {
  const hint = topicHint ? ` (${topicHint})` : '';
  if (standard.includes('ค 1.1')) {
    const base = pickRandom([2, 3, 5]);
    const a = randInt(2, 4);
    const b = randInt(1, 2);
    const c = randInt(1, 2);
    const finalExp = Math.min(a + 2 * b + c, 6);
    const ans = Math.pow(base, finalExp);
    const fixedC = finalExp - a - 2 * b;
    const { options, correctAnswer } = shuffleWithAnswer(String(ans), [
      String(Math.pow(base, Math.max(1, finalExp - 1))),
      String(Math.pow(base, Math.max(1, finalExp - 2))),
      String(base * finalExp),
    ]);
    return {
      subject: 'math',
      type: 'mc',
      standard,
      difficultyTarget: difficulty,
      question: `ค่าของ (${base}^${a} × ${base * base}^${b}) ÷ ${base}^(${fixedC >= 0 ? `-${Math.abs(fixedC)}` : Math.abs(fixedC)}) เท่ากับข้อใด${hint}`,
      options,
      correctAnswer,
      explanation: `เปลี่ยน ${base * base}^${b} = (${base}²)^${b} = ${base}^${2 * b} จากนั้นใช้สมบัติเลขยกกำลังจะได้ฐาน ${base} ยกกำลัง ${finalExp} = ${ans}`,
    };
  }

  if (standard.includes('ค 1.2')) {
    const r1 = randInt(1, 5);
    const r2 = randInt(2, 6);
    const b = -(r1 + r2);
    const c = r1 * r2;
    const ans = `(x - ${r1})(x - ${r2})`;
    const { options, correctAnswer } = shuffleWithAnswer(ans, [
      `(x + ${r1})(x + ${r2})`,
      `(x - ${r1})(x + ${r2})`,
      `(x + ${r1})(x - ${r2})`,
    ]);
    return {
      subject: 'math',
      type: 'mc',
      standard,
      difficultyTarget: difficulty,
      question: `การแยกตัวประกอบของพหุนาม x² ${b < 0 ? `- ${Math.abs(b)}` : `+ ${b}`}x + ${c} ตรงกับข้อใด${hint}`,
      options,
      correctAnswer,
      explanation: `หาจำนวนสองจำนวนที่คูณกันได้ ${c} และบวกกันได้ ${b} คือ -${r1} และ -${r2} จึงแยกได้เป็น ${ans}`,
    };
  }

  if (standard.includes('ค 1.3')) {
    const pens = randInt(4, 9);
    const pencils = randInt(4, 9);
    const penPrice = pickRandom([10, 12, 15]);
    const pencilPrice = pickRandom([5, 6, 8]);
    const totalItems = pens + pencils;
    const totalCost = pens * penPrice + pencils * pencilPrice;
    const { options, correctAnswer } = shuffleWithAnswer(`${pens} ด้าม`, [
      `${Math.max(1, pens - 2)} ด้าม`,
      `${pens + 2} ด้าม`,
      `${pencils} ด้าม`,
    ]);
    return {
      subject: 'math',
      type: 'mc',
      standard,
      difficultyTarget: difficulty,
      question: `ร้านค้าขายปากกาด้ามละ ${penPrice} บาท และดินสอแท่งละ ${pencilPrice} บาท ถ้าซื้อรวมกัน ${totalItems} ชิ้น จ่ายเงินทั้งหมด ${totalCost} บาท ซื้อปากกากี่ด้าม${hint}`,
      options,
      correctAnswer,
      explanation: `ให้ซื้อปากกา x ด้าม ดินสอ ${totalItems} - x แท่ง จะได้ ${penPrice}x + ${pencilPrice}(${totalItems} - x) = ${totalCost} แก้สมการได้ x = ${pens} ด้าม`,
    };
  }

  if (standard.includes('ค 2.1')) {
    const r = pickRandom([3, 6, 7]);
    const h = pickRandom([5, 7, 10]);
    if (r === 7) {
      const vol = Math.round((1 / 3) * 22 * 7 * h);
      const { options, correctAnswer } = shuffleWithAnswer(`${vol} ลบ.ซม.`, [
        `${vol * 3} ลบ.ซม.`,
        `${Math.round(vol / 2)} ลบ.ซม.`,
        `${vol + 154} ลบ.ซม.`,
      ]);
      return {
        subject: 'math',
        type: 'mc',
        standard,
        difficultyTarget: difficulty,
        question: `กรวยตรงอันหนึ่งมีรัศมีฐาน ${r} เซนติเมตร และสูงตรง ${h} เซนติเมตร จะมีปริมาตรเท่าใด (กำหนด π ≈ 22/7)${hint}`,
        options,
        correctAnswer,
        explanation: `ปริมาตรกรวย = (1/3)πr²h = (1/3) × (22/7) × 7² × ${h} = ${vol} ลูกบาศก์เซนติเมตร`,
      };
    }
    const coeff = Math.round((1 / 3) * r * r * h);
    const { options, correctAnswer } = shuffleWithAnswer(`${coeff}π ลบ.ซม.`, [
      `${coeff * 3}π ลบ.ซม.`,
      `${r * h}π ลบ.ซม.`,
      `${coeff + 12}π ลบ.ซม.`,
    ]);
    return {
      subject: 'math',
      type: 'mc',
      standard,
      difficultyTarget: difficulty,
      question: `กรวยฐานวงกลมรัศมี ${r} ซม. สูง ${h} ซม. มีปริมาตรกี่ลูกบาศก์เซนติเมตร (ตอบติดค่า π)${hint}`,
      options,
      correctAnswer,
      explanation: `ปริมาตรกรวย = (1/3)πr²h = (1/3) × π × ${r}² × ${h} = ${coeff}π ลบ.ซม.`,
    };
  }

  if (standard.includes('ค 2.2')) {
    const shadow1 = pickRandom([4, 6, 8]);
    const ratio = pickRandom([2, 3]);
    const height1 = shadow1 * ratio;
    const shadow2 = pickRandom([3, 5, 7]);
    const height2 = shadow2 * ratio;
    const { options, correctAnswer } = shuffleWithAnswer(`${height2} เมตร`, [
      `${height2 + 2} เมตร`,
      `${Math.max(2, height2 - 3)} เมตร`,
      `${shadow2 + ratio} เมตร`,
    ]);
    return {
      subject: 'math',
      type: 'mc',
      standard,
      difficultyTarget: difficulty,
      question: `เสาไฟฟ้าสูง ${height1} เมตร ทอดเงายาว ${shadow1} เมตร ในเวลาเดียวกันต้นไม้ใกล้เคียงทอดเงายาว ${shadow2} เมตร ต้นไม้สูงกี่เมตร${hint}`,
      options,
      correctAnswer,
      explanation: `ใช้สมบัติรูปสามเหลี่ยมคล้าย: สูงต้นไม้ / ${shadow2} = ${height1} / ${shadow1} = ${ratio} ดังนั้นต้นไม้สูง ${height2} เมตร`,
    };
  }

  const red = randInt(2, 5);
  const blue = randInt(2, 4);
  const green = 12 - red - blue;
  const target = red + green;
  const { options, correctAnswer } = shuffleWithAnswer(`${target}/12`, [
    `${blue}/12`,
    `${red}/12`,
    `${green}/12`,
  ]);
  return {
    subject: 'math',
    type: 'mc',
    standard,
    difficultyTarget: difficulty,
    question: `กล่องใบหนึ่งมีลูกแก้วสีแดง ${red} ลูก สีน้ำเงิน ${blue} ลูก และสีเขียว ${green} ลูก สุ่มหยิบ 1 ลูก ความน่าจะเป็นที่จะหยิบได้ "ไม่ใช่สีน้ำเงิน" เท่ากับข้อใด${hint}`,
    options,
    correctAnswer,
    explanation: `ลูกแก้วทั้งหมด 12 ลูก ลูกที่ไม่ใช่สีน้ำเงินมี ${red} + ${green} = ${target} ลูก ความน่าจะเป็นจึงเท่ากับ ${target}/12`,
  };
}

function genSciMc(standard: string, difficulty: string, topicHint: string): FreeStudioQuestion {
  const hint = topicHint ? ` (${topicHint})` : '';
  if (standard.includes('ว 1.1')) {
    const producerEnergy = pickRandom([10000, 20000, 35000, 50000]);
    const primary = producerEnergy * 0.1;
    const secondary = primary * 0.1;
    const { options, correctAnswer } = shuffleWithAnswer(`${secondary.toLocaleString()} กิโลแคลอรี`, [
      `${primary.toLocaleString()} กิโลแคลอรี`,
      `${(secondary / 10).toLocaleString()} กิโลแคลอรี`,
      `${producerEnergy.toLocaleString()} กิโลแคลอรี`,
    ]);
    return {
      subject: 'sci',
      type: 'mc',
      standard,
      difficultyTarget: difficulty,
      question: `โซ่อาหาร: ข้าวโพด → หนูนา → เหยี่ยว หากต้นข้าวโพดมีพลังงาน ${producerEnergy.toLocaleString()} กิโลแคลอรี เหยี่ยวจะได้รับพลังงานประมาณเท่าใด${hint}`,
      options,
      correctAnswer,
      explanation: `ตามกฎ 10% หนูนาได้รับ 10% = ${primary.toLocaleString()} กิโลแคลอรี และเหยี่ยวได้รับอีก 10% = ${secondary.toLocaleString()} กิโลแคลอรี`,
    };
  }

  if (standard.includes('ว 1.3')) {
    const scenario = pickRandom([
      { p1: 'TT', p2: 'tt', ans: 'ร้อยละ 100', d: ['ร้อยละ 25', 'ร้อยละ 50', 'ร้อยละ 75'], exp: 'TT × tt ได้ลูกจีโนไทป์ Tt ทั้งหมด 100% จึงแสดงลักษณะเด่นทุกตัว' },
      { p1: 'Tt', p2: 'Tt', ans: 'ร้อยละ 75', d: ['ร้อยละ 25', 'ร้อยละ 50', 'ร้อยละ 100'], exp: 'Tt × Tt ได้ TT, Tt, Tt, tt แสดงลักษณะเด่น 3 ใน 4 ส่วน หรือร้อยละ 75' },
      { p1: 'Tt', p2: 'tt', ans: 'ร้อยละ 50', d: ['ร้อยละ 25', 'ร้อยละ 75', 'ร้อยละ 100'], exp: 'Tt × tt ได้ Tt : tt = 1 : 1 แสดงลักษณะเด่นร้อยละ 50' },
    ]);
    const { options, correctAnswer } = shuffleWithAnswer(scenario.ans, scenario.d);
    return {
      subject: 'sci',
      type: 'mc',
      standard,
      difficultyTarget: difficulty,
      question: `ในการผสมพันธุ์ถั่วลันเตาที่พ่อและแม่มีจีโนไทป์ ${scenario.p1} × ${scenario.p2} (T เด่น, t ด้อย) ลูกที่เกิดมามีโอกาสแสดงลักษณะเด่นร้อยละเท่าใด${hint}`,
      options,
      correctAnswer,
      explanation: scenario.exp,
    };
  }

  if (standard.includes('ว 2.1')) {
    const picked = pickRandom([
      {
        q: 'วัสดุประเภทใดเกิดจากสารโมเลกุลขนาดเล็กหลายหน่วยเชื่อมต่อกันเป็นสายยาว มีสมบัติยืดหยุ่นหรือขึ้นรูปได้ เช่น พลาสติกและยางพารา',
        ans: 'พอลิเมอร์',
        d: ['เซรามิก', 'โลหะเจือ', 'สารประกอบไอออนิก'],
        exp: 'พอลิเมอร์ (Polymer) คือสารโมเลกุลใหญ่ที่เกิดจากมอนอเมอร์เชื่อมต่อกัน',
      },
      {
        q: 'ข้อใดช่วยเร่งอัตราการเกิดปฏิกิริยาเคมีของเม็ดฟู่ในน้ำให้เร็วขึ้นได้ชัดเจนที่สุด',
        ans: 'บดเม็ดฟู่ให้ละเอียดและใช้น้ำอุ่น',
        d: ['ใช้น้ำเย็นจัดและไม่คนสารละลาย', 'ใส่เม็ดฟู่ทั้งเม็ดในน้ำแข็ง', 'ลดปริมาณน้ำและปิดฝาภาชนะ'],
        exp: 'การเพิ่มพื้นที่ผิว (บดละเอียด) และการเพิ่มอุณหภูมิทำให้อนุภาคชนกันถี่และแรงขึ้น ปฏิกิริยาจึงเกิดเร็วขึ้น',
      },
    ]);
    const { options, correctAnswer } = shuffleWithAnswer(picked.ans, picked.d);
    return {
      subject: 'sci',
      type: 'mc',
      standard,
      difficultyTarget: difficulty,
      question: `${picked.q}${hint}`,
      options,
      correctAnswer,
      explanation: picked.exp,
    };
  }

  if (standard.includes('ว 2.3')) {
    const watt = pickRandom([1000, 1500, 2000]);
    const hoursPerDay = pickRandom([2, 3, 4]);
    const days = 30;
    const rate = 4;
    const units = (watt * hoursPerDay * days) / 1000;
    const cost = units * rate;
    const { options, correctAnswer } = shuffleWithAnswer(`${cost} บาท`, [
      `${cost / 2} บาท`,
      `${cost * 2} บาท`,
      `${units} บาท`,
    ]);
    return {
      subject: 'sci',
      type: 'mc',
      standard,
      difficultyTarget: difficulty,
      question: `เตารีดไฟฟ้าขนาด ${watt.toLocaleString()} วัตต์ ใช้งานวันละ ${hoursPerDay} ชั่วโมง เป็นเวลา ${days} วัน ถ้าค่าไฟฟ้าหน่วยละ ${rate} บาท จะเสียค่าไฟฟ้ากี่บาท${hint}`,
      options,
      correctAnswer,
      explanation: `จำนวนหน่วยไฟฟ้า = (${watt} × ${hoursPerDay} × ${days}) / 1,000 = ${units} หน่วย; ค่าไฟฟ้า = ${units} × ${rate} = ${cost} บาท`,
    };
  }

  const astroPool = [
    {
      q: 'ปรากฏการณ์น้ำตาย (Neap Tide) เกิดขึ้นเมื่อดวงจันทร์ ดวงอาทิตย์ และโลก ทำมุมกันลักษณะใด',
      ans: 'ตั้งฉากกัน (90 องศา) ในวันขึ้น 8 ค่ำ และแรม 8 ค่ำ',
      d: [
        'อยู่ในแนวเส้นตรงเดียวกันในวันขึ้น 15 ค่ำ',
        'อยู่ในแนวเส้นตรงเดียวกันในวันแรม 15 ค่ำ',
        'ดวงจันทร์อยู่ใกล้โลกมากที่สุดในรอบปี',
      ],
      exp: 'เมื่อดวงอาทิตย์และดวงจันทร์ตั้งฉากกัน แรงดึงดูดจะหักล้างกันบางส่วน ทำให้น้ำขึ้นไม่สูงมากและลงไม่ต่ำมาก',
    },
    {
      q: 'ดาวเคราะห์ดวงใดในระบบสุริยะที่หมุนรอบตัวเองในทิศทางตรงข้ามกับโลก (หมุนตามเข็มนาฬิกา) และมีอุณหภูมิพื้นผิวสูงที่สุด',
      ans: 'ดาวศุกร์',
      d: ['ดาวพุธ', 'ดาวอังคาร', 'ดาวพฤหัสบดี'],
      exp: 'ดาวศุกร์หมุนรอบตัวเองจากตะวันออกไปตะวันตก และมีก๊าซคาร์บอนไดออกไซด์หนาแน่นทำให้เกิดภาวะเรือนกระจกรุนแรง',
    },
  ];
  const picked = pickRandom(astroPool);
  const { options, correctAnswer } = shuffleWithAnswer(picked.ans, picked.d);
  return {
    subject: 'sci',
    type: 'mc',
    standard,
    difficultyTarget: difficulty,
    question: `${picked.q}${hint}`,
    options,
    correctAnswer,
    explanation: picked.exp,
  };
}

function genThaiOrEngMc(
  subject: 'thai' | 'eng',
  standard: string,
  difficulty: string,
  topicHint: string,
  index: number
): FreeStudioQuestion {
  const thaiBank = [
    {
      std: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)',
      q: 'ข้อความใดมีลักษณะเป็น "ข้อคิดเห็น"',
      ans: 'การเรียนภาษาที่สามช่วยเปิดโลกทัศน์และสร้างโอกาสที่ดีที่สุดในอนาคต',
      d: [
        'กรุงเทพมหานครตั้งอยู่ริมฝั่งแม่น้ำเจ้าพระยา',
        'ประเทศไทยแบ่งการปกครองส่วนภูมิภาคออกเป็น 76 จังหวัด',
        'กรมอุตุนิยมวิทยารายงานปริมาณน้ำฝนสะสม 45 มิลลิเมตร',
      ],
      exp: 'คำว่า "ดีที่สุด" เป็นการประเมินค่าตามความรู้สึกของผู้พูด จึงเป็นข้อคิดเห็น',
    },
    {
      std: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
      q: 'คำในข้อใดเกิดจากการ "สมาสแบบมีสนธิ" (สระสนธิ)',
      ans: 'สุริโยทัย (สุริยะ + อุทัย)',
      d: ['ราชวัง (ราช + วัง)', 'ผลไม้ (ผล + ไม้)', 'รถไฟฟ้า (รถ + ไฟฟ้า)'],
      exp: 'สุริโยทัย เกิดจากการเชื่อมเสียงสระ อะ + อุ เป็น โอ ตามหลักสระสนธิ',
    },
    {
      std: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
      q: 'คำยืมภาษาอังกฤษในข้อใดเขียนทับศัพท์ได้ถูกต้องตามหลักราชบัณฑิตยสภา',
      ans: 'อินเทอร์เน็ต, เว็บไซต์',
      d: ['อินเตอร์เนต, เวปไซท์', 'อินเทอร์เนต, เว็บไซด์', 'อินเตอร์เน็ต, เวปไซต์'],
      exp: 'คำทับศัพท์มาตรฐานราชบัณฑิตยสภาคือ "อินเทอร์เน็ต" และ "เว็บไซต์"',
    },
    {
      std: 'ท 5.1 ม.3/2 (โวหารภาพพจน์และคุณค่าวรรณคดี)',
      q: 'ข้อความ "ความเมตตาของครูคือประทีปส่องทางชีวิตศิษย์" ใช้โวหารภาพพจน์ใด',
      ans: 'อุปลักษณ์',
      d: ['อุปมา', 'บุคลาธิษฐาน', 'สัทพจน์'],
      exp: 'เปรียบสิ่งหนึ่งเป็นอีกสิ่งหนึ่งโดยใช้คำเชื่อม "คือ" เป็นลักษณะของอุปลักษณ์',
    },
  ];

  const engBank = [
    {
      std: 'ต 1.1 ม.3/4 (Reading Comprehension & Signs)',
      q: 'On a medicine bottle label: "KEEP OUT OF REACH OF CHILDREN". What should you do?',
      ans: 'Store the medicine in a high or locked cabinet.',
      d: [
        'Give the medicine to children before meals.',
        'Throw the bottle away immediately.',
        'Mix the medicine with fruit juice.',
      ],
      exp: 'ป้ายเตือนให้เก็บยาให้พ้นมือเด็ก ควรวางไว้ในที่สูงหรือตู้ที่ล็อกปลอดภัย',
    },
    {
      std: 'ต 1.2 ม.3/1 (Situational Dialogues)',
      q: 'Tourist: "Excuse me, could you tell me the way to the train station?"\nStudent: "______"',
      ans: 'Sure, go straight ahead and turn left at the traffic lights.',
      d: [
        'No, I went there yesterday morning.',
        'The train arrives at six o’clock.',
        'You are welcome to stay here.',
      ],
      exp: 'เป็นการตอบคำถามบอกเส้นทางอย่างสุภาพและตรงประเด็น',
    },
    {
      std: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
      q: 'If I ______ enough money, I would buy a new microscope for the science club.',
      ans: 'had',
      d: ['have', 'has', 'will have'],
      exp: 'สังเกตประโยคหลักใช้ "would buy" จึงเป็น If-Clause Type 2 (If + Past Simple V.2) ใช้ "had"',
    },
    {
      std: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
      q: 'All the O-NET practice papers ______ by the academic committee every semester.',
      ans: 'are reviewed',
      d: ['review', 'are reviewing', 'have reviewed'],
      exp: 'ประธาน "papers" ถูกตรวจสอบ (Passive Voice) และมี "every semester" (Present Simple) จึงใช้ are reviewed',
    },
  ];

  const pool = subject === 'thai' ? thaiBank : engBank;
  const matching = pool.filter((p) => standard.includes(p.std.split(' ')[0]) || p.std === standard);
  const chosen = (matching.length > 0 ? matching : pool)[
    index % (matching.length > 0 ? matching.length : pool.length)
  ];
  const { options, correctAnswer } = shuffleWithAnswer(chosen.ans, chosen.d);
  const hint = topicHint ? ` (${topicHint})` : '';

  return {
    subject,
    type: 'mc',
    standard: standard || chosen.std,
    difficultyTarget: difficulty,
    question: `${chosen.q}${hint}`,
    options,
    correctAnswer,
    explanation: chosen.exp,
  };
}

function genDndQuestion(subject: string, standard: string, difficulty: string, index: number): FreeStudioQuestion {
  const presets: Record<string, Array<{ q: string; pairs: Array<{ id: string; left: string; right: string }>; exp: string }>> = {
    math: [
      {
        q: 'จับคู่สูตรเรขาคณิตและตรีโกณมิติจากเนื้อหา O-NET ปี 66–68 ให้ถูกต้อง',
        pairs: [
          { id: 'p1', left: 'ปริมาตรกรวย', right: '(1/3)πr²h' },
          { id: 'p2', left: 'ปริมาตรทรงกลม', right: '(4/3)πr³' },
          { id: 'p3', left: 'พื้นที่ผิวทรงกลม', right: '4πr²' },
          { id: 'p4', left: 'อัตราส่วน sin θ', right: 'ข้าม / ฉาก' },
        ],
        exp: 'ทบทวนสูตรมาตรฐานเรขาคณิต 3 มิติและอัตราส่วนตรีโกณมิติที่ออกสอบ O-NET ม.3 ปี 66–68',
      },
      {
        q: 'จับคู่สมบัติเลขยกกำลังและพหุนามต่อไปนี้ให้สัมพันธ์กัน',
        pairs: [
          { id: 'p1', left: 'aᵐ × aⁿ', right: 'aᵐ⁺ⁿ' },
          { id: 'p2', left: '(aᵐ)ⁿ', right: 'aᵐⁿ' },
          { id: 'p3', left: 'a² - b²', right: '(a - b)(a + b)' },
          { id: 'p4', left: 'a⁰ (เมื่อ a ≠ 0)', right: '1' },
        ],
        exp: 'สมบัติเลขยกกำลังและการแยกตัวประกอบผลต่างกำลังสองเป็นพื้นฐานสำคัญในข้อสอบจริงปี 66–68',
      },
    ],
    sci: [
      {
        q: 'จับคู่ปริมาณทางฟิสิกส์กับสูตรหรือหน่วยวัดมาตรฐานให้ถูกต้อง',
        pairs: [
          { id: 'p1', left: 'กฎของโอห์ม (แรงดันไฟฟ้า)', right: 'V = IR' },
          { id: 'p2', left: 'กำลังไฟฟ้า', right: 'P = VI (วัตต์)' },
          { id: 'p3', left: 'อัตราเร็วคลื่น', right: 'v = fλ' },
          { id: 'p4', left: 'พลังงานไฟฟ้า (หน่วย)', right: '(วัตต์ × ชั่วโมง) ÷ 1,000' },
        ],
        exp: 'เป็นสูตรคำนวณหลักในสาระวิทยาศาสตร์กายภาพของข้อสอบ O-NET ม.3 ปี 66–68',
      },
    ],
    thai: [
      {
        q: 'จับคู่ชนิดของโวหารภาพพจน์กับตัวอย่างประโยคให้ถูกต้อง',
        pairs: [
          { id: 'p1', left: 'อุปมา (เปรียบเทียบ)', right: 'ขาวดุจปุยฝ้าย' },
          { id: 'p2', left: 'อุปลักษณ์ (เปรียบเป็น)', right: 'ครูคือแสงเทียน' },
          { id: 'p3', left: 'บุคลาธิษฐาน', right: 'สายลมกระซิบแผ่ว' },
          { id: 'p4', left: 'อติพจน์ (เกินจริง)', right: 'คิดถึงใจจะขาด' },
        ],
        exp: 'โวหารภาพพจน์ทั้ง 4 ชนิดออกสอบในสาระวรรณคดี ท 5.1 ในข้อสอบ O-NET ปี 66–68',
      },
    ],
    eng: [
      {
        q: 'จับคู่โครงสร้างไวยากรณ์ภาษาอังกฤษ (Grammar Structures) ให้ถูกต้อง',
        pairs: [
          { id: 'p1', left: 'If-Clause Type 1', right: 'If + V.1, will + V.inf' },
          { id: 'p2', left: 'If-Clause Type 2', right: 'If + V.2, would + V.inf' },
          { id: 'p3', left: 'Passive Voice', right: 'Verb to be + V.3' },
          { id: 'p4', left: 'Present Perfect', right: 'has/have + V.3' },
        ],
        exp: 'โครงสร้างไวยากรณ์หลัก 4 รูปแบบที่ออกสอบใน O-NET ภาษาอังกฤษ ม.3 ปี 66–68',
      },
    ],
  };

  const list = presets[subject] || presets.math;
  const item = list[index % list.length];
  return {
    subject,
    type: 'dnd',
    standard,
    difficultyTarget: difficulty,
    question: item.q,
    pairs: item.pairs,
    explanation: item.exp,
  };
}

function genDropdownQuestion(subject: string, standard: string, difficulty: string, index: number): FreeStudioQuestion {
  const presets: Record<string, Array<{ q: string; template: string; blanks: Array<{ id: string; options: string[]; correct: string }>; exp: string }>> = {
    math: [
      {
        q: 'เลือกค่าที่ถูกต้องเติมลงในช่องว่างเพื่อหาปริมาตรทรงกระบอกรัศมี 7 ซม. สูง 10 ซม. (π ≈ 22/7)',
        template: 'สูตรปริมาตรทรงกระบอกคือ [blank1] เมื่อแทนค่าจะได้ปริมาตรเท่ากับ [blank2] ลูกบาศก์เซนติเมตร',
        blanks: [
          { id: 'blank1', options: ['πr²h', '(1/3)πr²h', '2πrh'], correct: 'πr²h' },
          { id: 'blank2', options: ['440', '1,540', '513'], correct: '1,540' },
        ],
        exp: 'ปริมาตรทรงกระบอก = (22/7) × 7 × 7 × 10 = 1,540 ลบ.ซม.',
      },
    ],
    sci: [
      {
        q: 'เลือกคำตอบเติมในช่องว่างเกี่ยวกับการถ่ายทอดพลังงานและการเกิดน้ำขึ้นน้ำลง',
        template: 'การส่งต่อพลังงานในโซ่อาหารเป็นไปตามกฎ [blank1] ส่วนปรากฏการณ์น้ำเกิดจะเกิดในวัน [blank2]',
        blanks: [
          { id: 'blank1', options: ['10%', '50%', '100%'], correct: '10%' },
          { id: 'blank2', options: ['ขึ้น 15 ค่ำ และแรม 15 ค่ำ', 'ขึ้น 8 ค่ำ และแรม 8 ค่ำ', 'ขึ้น 4 ค่ำ'], correct: 'ขึ้น 15 ค่ำ และแรม 15 ค่ำ' },
        ],
        exp: 'พลังงานถ่ายทอดต่อลำดับละ 10% และน้ำเกิดเกิดเมื่อดวงอาทิตย์ โลก ดวงจันทร์เรียงเป็นเส้นตรง',
      },
    ],
    thai: [
      {
        q: 'เลือกคำตอบเติมในช่องว่างเรื่องหลักการสร้างคำในภาษาไทย',
        template: 'คำว่า "วิทยาลัย" เกิดจากการรวมคำบาลีสันสกฤตแบบ [blank1] ส่วนคำว่า "พลเมือง" เป็น [blank2]',
        blanks: [
          { id: 'blank1', options: ['คำสนธิ (สระสนธิ)', 'คำประสม', 'คำซ้อน'], correct: 'คำสนธิ (สระสนธิ)' },
          { id: 'blank2', options: ['คำประสม', 'คำสมาส', 'คำซ้ำ'], correct: 'คำประสม' },
        ],
        exp: 'วิทยา + อาลัย กลมกลืนเสียงสระเป็นคำสนธิ ส่วน พล + เมือง (บาลี + ไทย) เป็นคำประสม',
      },
    ],
    eng: [
      {
        q: 'Choose the correct grammar forms to complete the sentences.',
        template: 'If Malee [blank1] hard, she will pass the O-NET exam. The results [blank2] next month.',
        blanks: [
          { id: 'blank1', options: ['study', 'studies', 'studied'], correct: 'studies' },
          { id: 'blank2', options: ['will announce', 'will be announced', 'announced'], correct: 'will be announced' },
        ],
        exp: 'If-Clause Type 1 ใช้ studies กับประธานเอกพจน์ และผลสอบใช้ Future Passive (will be announced)',
      },
    ],
  };

  const list = presets[subject] || presets.math;
  const item = list[index % list.length];
  return {
    subject,
    type: 'dropdown',
    standard,
    difficultyTarget: difficulty,
    question: item.q,
    template: item.template,
    blanks: item.blanks,
    explanation: item.exp,
  };
}

export function freeGenerateOnetQuestions(params: {
  createMode?: 'real_year' | 'custom_66_68';
  subject: string;
  year?: '2566' | '2567' | '2568' | '2569';
  standard?: string;
  questionType?: OnetQuestionType | 'mixed_practice';
  difficulty?: string;
  count?: number;
  topicHint?: string;
  referenceYear?: string;
}): {
  blueprintNote: string;
  sourcePdf?: { title: string; uri: string };
  questions: FreeStudioQuestion[];
} {
  const normSub = (
    params.subject === 'thai' || params.subject === 'sci' || params.subject === 'eng'
      ? params.subject
      : 'math'
  ) as 'thai' | 'math' | 'sci' | 'eng';
  const subjectLabel = SUBJECT_NAMES[normSub] || 'คณิตศาสตร์';
  const difficulty = params.difficulty || 'ปานกลาง';

  // โหมด 1: สร้างข้อสอบโหมด "ข้อสอบจริง ปี 66–68 / Pre O-NET ปี 69" — ยึดจำนวนข้อตามข้อสอบจริงของแต่ละปี
  if (params.createMode === 'real_year') {
    const year: '2566' | '2567' | '2568' | '2569' =
      params.year === '2569' || params.year === '2567' || params.year === '2566'
        ? params.year
        : '2568';
    const targetSetId = year === '2569' ? 'SET-PRE-2569' : `SET-REAL-${year}`;
    const spec = getOnetOfficialSpecForYear(year, normSub);
    const pdfRef = getNietsSourcesByYear(year === '2567' ? '2567' : '2568', normSub)[0];
    const built = buildMissingOnetQuestionsForYear([], targetSetId, year, [normSub]);

    const questions: FreeStudioQuestion[] = built.map((q) => ({
      subject: q.subject,
      type: q.type as OnetQuestionType,
      standard: q.standard,
      difficultyTarget: difficulty,
      sourceLabel:
        year === '2569'
          ? 'ข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน O-NET 66–68)'
          : `ข้อสอบจริง O-NET ${year} (${pdfRef?.fileName || 'สทศ.'})`,
      itemNumber: q.itemNumber,
      maxScore: q.maxScore,
      question: q.question,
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
      explanation: q.explanation,
    }));

    const labelPrefix =
      year === '2569'
        ? 'ข้อสอบ Pre O-NET ปีการศึกษา 2569 (อ้างอิงมาตรฐาน 66–68)'
        : `ข้อสอบจริง ปีการศึกษา ${year}`;

    return {
      blueprintNote: `สร้างชุด${labelPrefix} วิชา${subjectLabel} จำนวน ${questions.length} ข้อ (ยึดตามจำนวนข้อและรูปแบบจริง: ${spec?.summaryText || ''})`,
      sourcePdf: pdfRef ? { title: pdfRef.title, uri: pdfRef.uri } : undefined,
      questions,
    };
  }

  // โหมด 2: ครูเลือกสร้างเอง (ไม่ใช่ข้อสอบ O-NET จริง) — ตั้งค่าสร้างชุดละ 20 ข้อสำหรับโหมดฝึกฝนนักเรียน
  const allowedList = ONET_66_68_OFFICIAL_CONTENT[normSub];
  const matchedTopic =
    allowedList.find((c) => c.standard === params.standard) || allowedList[0];
  const safeStandard = matchedTopic.standard;
  const effectiveHint = (params.topicHint || matchedTopic.topic).trim();
  const refYear =
    params.referenceYear === '2566' ||
    params.referenceYear === '2567' ||
    params.referenceYear === '2568' ||
    params.referenceYear === '2569'
      ? params.referenceYear
      : '2566-2569';
  const pdfRef = getNietsSourcesByYear(refYear === '2567' ? '2567' : '2568', normSub)[0];
  const requestedType = params.questionType || 'mixed_practice';
  const count = PRACTICE_EXAM_QUESTION_COUNT;

  const questions: FreeStudioQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const slotType: OnetQuestionType =
      requestedType === 'mixed_practice'
        ? i < 14
          ? 'mc'
          : i < 17
          ? 'dnd'
          : 'dropdown'
        : requestedType;
    const slotStandard =
      requestedType === 'mixed_practice' && i >= 6
        ? allowedList[i % allowedList.length].standard
        : safeStandard;

    let qItem: FreeStudioQuestion;
    if (slotType === 'dnd') {
      qItem = genDndQuestion(normSub, slotStandard, difficulty, i);
    } else if (slotType === 'dropdown') {
      qItem = genDropdownQuestion(normSub, slotStandard, difficulty, i);
    } else if (
      slotType === 'numeric' ||
      slotType === 'true_false' ||
      slotType === 'ordering' ||
      slotType === 'complex_mc' ||
      slotType === 'subjective_essay'
    ) {
      const targetSub = slotType === 'subjective_essay' ? 'thai' : normSub;
      const starterSetId =
        refYear === '2569' ? 'SET-PRE-2569' : `SET-REAL-${refYear === '2567' ? '2567' : '2568'}`;
      const starter = createStarterQuestionForFormat(
        starterSetId,
        targetSub,
        slotType,
        i,
        i
      );
      qItem = {
        subject: normSub,
        type: slotType,
        standard: slotStandard,
        difficultyTarget: difficulty,
        itemNumber: starter.itemNumber,
        maxScore: starter.maxScore,
        question: params.topicHint ? `${starter.question} (${params.topicHint})` : starter.question,
        numericAnswer: starter.numericAnswer,
        numericTolerance: starter.numericTolerance,
        trueFalseItems: starter.trueFalseItems,
        orderItems: starter.orderItems,
        complexOptions: starter.complexOptions,
        essayParts: starter.essayParts,
        explanation: starter.explanation,
      };
    } else if (normSub === 'math') {
      qItem = genMathMc(slotStandard, difficulty, params.topicHint || '');
    } else if (normSub === 'sci') {
      qItem = genSciMc(slotStandard, difficulty, params.topicHint || '');
    } else {
      qItem = genThaiOrEngMc(normSub, slotStandard, difficulty, params.topicHint || '', i);
    }

    questions.push({
      ...qItem,
      sourceLabel:
        refYear === '2569'
          ? 'ชุดฝึกฝน 20 ข้อ (ครูสร้างอ้างอิงมาตรฐาน 66–68 / Pre 69)'
          : `ชุดฝึกฝน 20 ข้อ (ครูสร้างจากมาตรฐาน O-NET ปี ${refYear})`,
    });
  }

  return {
    blueprintNote:
      `สร้างข้อสอบชุดฝึกฝนโดยครูจำนวน ${questions.length} ข้อ (ตั้งค่าชุดละ 20 ข้อ • สำหรับโหมดฝึกฝน 40 นาที) อ้างอิงมาตรฐาน O-NET ปี 2566–2568 และ Pre O-NET 2569 (${refYear}) วิชา${subjectLabel} ` +
      `หัวข้อ "${effectiveHint}" (ตัวชี้วัด: ${safeStandard})`,
    sourcePdf: pdfRef ? { title: pdfRef.title, uri: pdfRef.uri } : undefined,
    questions,
  };
}

// ============================================================
// 3. FREE PDF TEXT EXTRACTION & THAI O-NET QUESTION PARSER
// ============================================================

function detectSubjectAndStandard(text: string): { subject: string; standard: string } {
  const lower = text.toLowerCase();
  if (/(สมการ|พหุนาม|ตรีโกณ|กรวย|ทรงกลม|เลขยกกำลัง|ความน่าจะเป็น)/.test(lower)) {
    return { subject: 'math', standard: 'ค 1.1-3.2 ม.3 (O-NET 66–68)' };
  }
  if (/(ระบบนิเวศ|พันธุกรรม|พอลิเมอร์|ไฟฟ้า|วัตต์|คลื่น|ดวงจันทร์|ปฏิกิริยาเคมี)/.test(lower)) {
    return { subject: 'sci', standard: 'ว 1.1-3.1 ม.3 (O-NET 66–68)' };
  }
  if (/(สมาส|สนธิ|ภาพพจน์|โวหาร|คำประสม|ข้อเท็จจริง|ระดับภาษา|วรรณคดี)/.test(lower)) {
    return { subject: 'thai', standard: 'ท 1.1-5.1 ม.3 (O-NET 66–68)' };
  }
  if (/(choose the|grammar|dialogue|if-clause|because|yesterday|students)/.test(lower)) {
    return { subject: 'eng', standard: 'ต 1.1-2.2 ม.3 (O-NET 66–68)' };
  }
  return { subject: 'math', standard: 'มาตรฐาน O-NET ม.3 (ปี 66–68)' };
}

export async function freeExtractPdfQuestions(
  pdfBuffer: Buffer,
  fileName: string
): Promise<{
  summary: string;
  questions: FreeMcQuestion[];
}> {
  const result = await extractText(new Uint8Array(pdfBuffer), { mergePages: true });
  const rawText = (typeof result.text === 'string' ? result.text : '').replace(/\r/g, '\n');

  if (rawText.trim().length < 30) {
    return {
      summary: `ไฟล์ "${fileName}" (${result.totalPages ?? 1} หน้า) เป็นไฟล์สแกนรูปภาพหรือไม่มีข้อความที่เลือกคัดลอกได้ (โหมดฟรีรองรับการอ่านไฟล์ PDF ที่มีข้อความในตัวไฟล์ หากเป็นภาพสแกนแนะนำให้อัปโหลดผ่าน CSV/JSON หรือใช้โหมด AI เมื่อเปิดใช้งาน API แล้ว)`,
      questions: [],
    };
  }

  const answerMap: Record<number, number> = {};
  const choiceLetterToIdx: Record<string, number> = {
    ก: 0, ข: 1, ค: 2, ง: 3,
    a: 0, b: 1, c: 2, d: 3,
    '1': 0, '2': 1, '3': 2, '4': 3,
  };
  const keyMatches = rawText.matchAll(/(?:เฉลย|ตอบ|ข้อ)\s*(\d{1,3})\s*[.):-]?\s*([กขคงABCDabcd1234])\b/g);
  for (const m of keyMatches) {
    const qNum = Number(m[1]);
    const idx = choiceLetterToIdx[m[2].toLowerCase()];
    if (!Number.isNaN(qNum) && idx !== undefined) {
      answerMap[qNum] = idx;
    }
  }

  const blocks = rawText.split(/(?:^|\n)\s*(?:ข้อ(?:ที่)?\s*)?(\d{1,3})\s*[.)]\s+/);
  const extracted: FreeMcQuestion[] = [];

  for (let i = 1; i < blocks.length - 1; i += 2) {
    const qNum = Number(blocks[i]);
    const body = (blocks[i + 1] || '').trim();
    if (!body || body.length < 10) continue;

    const thaiMatch = body.match(
      /^([\s\S]+?)\s*(?:ก[.)]|1\))\s*([\s\S]+?)\s*(?:ข[.)]|2\))\s*([\s\S]+?)\s*(?:ค[.)]|3\))\s*([\s\S]+?)\s*(?:ง[.)]|4\))\s*([^\n]+(?:\n(?![กขคง1-4]\)).+)*)/
    );
    const engMatch = body.match(
      /^([\s\S]+?)\s*A[.)]\s*([\s\S]+?)\s*B[.)]\s*([\s\S]+?)\s*C[.)]\s*([\s\S]+?)\s*D[.)]\s*([^\n]+)/
    );

    const matched = thaiMatch || engMatch;
    if (!matched) continue;

    const qText = matched[1].replace(/\s+/g, ' ').trim();
    const opts = [matched[2], matched[3], matched[4], matched[5]].map((o) =>
      o.replace(/\s+/g, ' ').replace(/เฉลย.*$/i, '').trim()
    );
    if (!qText || opts.some((o) => !o)) continue;

    const { subject, standard } = detectSubjectAndStandard(`${qText} ${opts.join(' ')}`);
    const ansIdx = answerMap[qNum] ?? 0;

    extracted.push({
      subject,
      standard,
      difficultyTarget: 'ปานกลาง',
      question: qText,
      options: opts,
      correctAnswer: ansIdx,
      explanation:
        answerMap[qNum] !== undefined
          ? `สกัดจากไฟล์ ${fileName} (ตรวจพบเฉลยข้อ ${['ก', 'ข', 'ค', 'ง'][ansIdx]})`
          : `สกัดจากไฟล์ ${fileName} (กรุณาตรวจสอบตัวเลือกเฉลยก่อนนำเข้าคลังข้อสอบ)`,
    });

    if (extracted.length >= 35) break;
  }

  const summary =
    extracted.length > 0
      ? `อ่านไฟล์ "${fileName}" (${result.totalPages ?? 1} หน้า) ด้วยโหมดฟรีสำเร็จ พบข้อสอบปรนัย 4 ตัวเลือกจำนวน ${extracted.length} ข้อ พร้อมจับคู่ตัวชี้วัด O-NET ม.3`
      : `อ่านข้อความจากไฟล์ "${fileName}" (${result.totalPages ?? 1} หน้า) ได้แล้ว แต่รูปแบบหัวข้อในไฟล์ไม่ตรงกับแพตเทิร์นข้อสอบมาตรฐาน (เช่น "1. คำถาม ก. ... ข. ... ค. ... ง. ...") จึงสกัดข้อสอบอัตโนมัติได้ 0 ข้อ แนะนำให้นำเข้าผ่าน CSV/JSON หรือจัดรูปแบบตัวเลือก ก. ข. ค. ง.`;

  return { summary, questions: extracted };
}
