import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen, Users, Award, Clock, CheckCircle2, XCircle, AlertCircle,
  BarChart3, Settings, Plus, Trash2, Edit3, Search, ChevronRight,
  ChevronLeft, Flag, RotateCcw, Download, Printer, Sparkles,
  GraduationCap, ShieldCheck, Layers, HelpCircle, Check, ArrowRight,
  Sliders, FileText, TrendingUp, UserPlus, LogOut, LayoutDashboard,
  Lightbulb, Target, GripVertical, Upload, Database, FolderOpen,
  FileSpreadsheet, Filter, CheckSquare, Calendar, Trophy, Flame,
  Cloud, RefreshCw
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, LineChart, Line
} from 'recharts';
import {
  ParsedPdfQuestion,
  PdfAnalyzeModal,
} from './PdfAnalyzeModal';
import {
  ExamSearchAndGeneratorTab,
  StudioQuestionItem,
} from './ExamSearchAndGeneratorTab';
import { A4ScoreReportSheet } from './A4ScoreReportSheet';
import {
  LeaderboardPanel,
  computeExamXp,
  computeStudentGamification,
} from './LeaderboardAndGamification';
import {
  buildOverallStudentAdvice,
  buildSingleExamAdvice,
} from './StudentAdvisor';
import { GoogleSheetsSyncTab } from './GoogleSheetsSyncTab';
import {
  appendResultToGoogleSheets,
  getInitialGasWebAppUrl,
  loadFromGoogleSheets,
  saveAllToGoogleSheets,
  saveGasWebAppUrl,
  type SyncDatabasePayload,
} from '../utils/googleSheetsSync';
import {
  buildMissingOnet2568Questions,
  buildMissingOnetQuestionsForYear,
  computeOnet2568QuotaStatus,
  createDefaultEssayParts,
  getOnet2568Spec,
  getOnetOfficialSpecForYear,
  getQuestionTypeLabel,
  isRealOnet2568ExamSet,
  ONET_66_68_OFFICIAL_CONTENT,
  type ComplexMcOption,
  type EssayPartSpec,
  type OnetQuestionData,
  type OnetQuestionType,
  type TrueFalseSubItem,
} from '../utils/onet2568Spec';
import {
  ComplexMcQuestionView,
  evaluateQuestionAnswer,
  hasStudentAnsweredQuestion,
  NumericQuestionView,
  OnetQuestionReviewDiff,
  OrderingQuestionView,
  SubjectiveEssayQuestionView,
  TrueFalseQuestionView,
} from './OnetAdvancedQuestionViews';
import { Onet2568BlueprintQuotaCard } from './Onet2568BlueprintQuotaCard';
import {
  buildOnet2568JsonTemplate,
  formatImportSummaryText,
  parseJsonQuestionsImport,
  type JsonQuestionParseResult,
} from '../utils/jsonQuestionImporter';

// ==========================================
// 1. TYPES, INITIAL DATA & O-NET M.3 TEST BLUEPRINT
// ==========================================

interface QuestionPair {
  id: string;
  left: string;
  right: string;
}

interface QuestionBlank {
  id: string;
  options: string[];
  correct: string;
}

type QuestionItem = OnetQuestionData & {
  pairs?: QuestionPair[];
  blanks?: QuestionBlank[];
};

interface ExamSetItem {
  id: string;
  category: string;
  year: string;
  title: string;
  description?: string;
}

interface StudentItem {
  id: string;
  studentCode: string;
  name: string;
  classroom: string;
  number?: number;
}

interface ExamResultDetail {
  questionId: string;
  instanceId?: string;
  isCorrect: boolean;
  earnedPoints?: number;
  maxPoints?: number;
  userAnswer?: any;
}

interface ExamResult {
  id: string;
  studentId: string;
  subject: string;
  examSetId: string;
  date: string;
  score: number;
  total: number;
  percentage: number;
  timeSpentSec: number;
  details: ExamResultDetail[];
  examSnapshot?: QuestionItem[];
}

interface BlueprintGuide {
  title: string;
  standards: { code: string; desc: string }[];
  formulas: string[];
}

const SUBJECTS = [
  { id: 'math', name: 'คณิตศาสตร์', code: 'ค 23101', color: 'blue', icon: '📐', bgClass: 'bg-blue-600', lightBg: 'bg-blue-50', textClass: 'text-blue-700', borderClass: 'border-blue-200' },
  { id: 'sci', name: 'วิทยาศาสตร์', code: 'ว 23101', color: 'emerald', icon: '🔬', bgClass: 'bg-emerald-600', lightBg: 'bg-emerald-50', textClass: 'text-emerald-700', borderClass: 'border-emerald-200' },
  { id: 'thai', name: 'ภาษาไทย', code: 'ท 23101', color: 'amber', icon: '📖', bgClass: 'bg-amber-600', lightBg: 'bg-amber-50', textClass: 'text-amber-700', borderClass: 'border-amber-200' },
  { id: 'eng', name: 'ภาษาอังกฤษ', code: 'อ 23101', color: 'purple', icon: '🌐', bgClass: 'bg-purple-600', lightBg: 'bg-purple-50', textClass: 'text-purple-700', borderClass: 'border-purple-200' },
];

// โครงสร้างสัดส่วน O-NET Test Blueprint มาตรฐาน (สทศ.) สำหรับเปรียบเทียบกับคลังข้อสอบในฐานข้อมูล
const BLUEPRINT_STANDARDS_MATRIX = [
  // คณิตศาสตร์
  { id: 'BP-M1', subject: 'math', strand: 'สาระที่ 1 จำนวนและพีชคณิต', standard: 'ค 1.1 ม.3/1 (เลขยกกำลัง)', targetWeightPercent: 15 },
  { id: 'BP-M2', subject: 'math', strand: 'สาระที่ 1 จำนวนและพีชคณิต', standard: 'ค 1.2 ม.3/1-2 (พหุนามและฟังก์ชันกำลังสอง)', targetWeightPercent: 20 },
  { id: 'BP-M3', subject: 'math', strand: 'สาระที่ 1 จำนวนและพีชคณิต', standard: 'ค 1.3 ม.3/1-3 (อสมการ สมการกำลังสอง ระบบสมการ)', targetWeightPercent: 20 },
  { id: 'BP-M4', subject: 'math', strand: 'สาระที่ 2 การวัดและเรขาคณิต', standard: 'ค 2.1 ม.3/1-2 (พื้นที่ผิวและปริมาตร)', targetWeightPercent: 15 },
  { id: 'BP-M5', subject: 'math', strand: 'สาระที่ 2 การวัดและเรขาคณิต', standard: 'ค 2.2 ม.3/1-3 (ความคล้าย ตรีโกณมิติ วงกลม)', targetWeightPercent: 15 },
  { id: 'BP-M6', subject: 'math', strand: 'สาระที่ 3 สถิติและความน่าจะเป็น', standard: 'ค 3.1-3.2 ม.3/1 (แผนภาพกล่องและความน่าจะเป็น)', targetWeightPercent: 15 },
  // วิทยาศาสตร์
  { id: 'BP-S1', subject: 'sci', strand: 'สาระที่ 1 วิทยาศาสตร์ชีวภาพ', standard: 'ว 1.1 ม.3/4 (การถ่ายทอดพลังงานในระบบนิเวศ)', targetWeightPercent: 15 },
  { id: 'BP-S2', subject: 'sci', strand: 'สาระที่ 1 วิทยาศาสตร์ชีวภาพ', standard: 'ว 1.3 ม.3/2 (พันธุกรรมและการถ่ายทอดลักษณะ)', targetWeightPercent: 20 },
  { id: 'BP-S3', subject: 'sci', strand: 'สาระที่ 2 วิทยาศาสตร์กายภาพ', standard: 'ว 2.1 ม.3/1 (สมบัติของวัสดุและปฏิกิริยาเคมี)', targetWeightPercent: 20 },
  { id: 'BP-S4', subject: 'sci', strand: 'สาระที่ 2 วิทยาศาสตร์กายภาพ', standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)', targetWeightPercent: 30 },
  { id: 'BP-S5', subject: 'sci', strand: 'สาระที่ 3 วิทยาศาสตร์โลก และอวกาศ', standard: 'ว 3.1 ม.3/2 (ระบบสุริยะและปรากฏการณ์น้ำขึ้นน้ำลง)', targetWeightPercent: 15 },
  // ภาษาไทย
  { id: 'BP-T1', subject: 'thai', strand: 'สาระที่ 1 การอ่าน', standard: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)', targetWeightPercent: 30 },
  { id: 'BP-T2', subject: 'thai', strand: 'สาระที่ 4 หลักการใช้ภาษาไทย', standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)', targetWeightPercent: 45 },
  { id: 'BP-T3', subject: 'thai', strand: 'สาระที่ 5 วรรณคดีและวรรณกรรม', standard: 'ท 5.1 ม.3/2 (โวหารภาพพจน์และคุณค่าวรรณคดี)', targetWeightPercent: 25 },
  // ภาษาอังกฤษ
  { id: 'BP-E1', subject: 'eng', strand: 'สาระที่ 1 ภาษาเพื่อการสื่อสาร', standard: 'ต 1.1 ม.3/4 (Reading Comprehension & Signs)', targetWeightPercent: 30 },
  { id: 'BP-E2', subject: 'eng', strand: 'สาระที่ 1 ภาษาเพื่อการสื่อสาร', standard: 'ต 1.2 ม.3/1 (Situational Dialogues)', targetWeightPercent: 30 },
  { id: 'BP-E3', subject: 'eng', strand: 'สาระที่ 1-2 โครงสร้างและคำศัพท์', standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)', targetWeightPercent: 40 },
];

const BLUEPRINT_GUIDES: Record<string, BlueprintGuide> = {
  math: {
    title: 'สรุปสาระสำคัญและ Test Blueprint คณิตศาสตร์ ม.3',
    standards: [
      { code: 'ค 1.1 ม.3/1', desc: 'เข้าใจและใช้สมบัติของเลขยกกำลังที่มีเลขชี้กำลังเป็นจำนวนเต็มในการแก้ปัญหา' },
      { code: 'ค 1.2 ม.3/1-2', desc: 'เข้าใจและใช้การแยกตัวประกอบของพหุนาม และฟังก์ชันกำลังสอง' },
      { code: 'ค 1.3 ม.3/1-3', desc: 'อสมการเชิงเส้นตัวแปรเดียว สมการกำลังสองตัวแปรเดียว และระบบสมการเชิงเส้นสองตัวแปร' },
      { code: 'ค 2.1 ม.3/1-2', desc: 'ประยุกต์ใช้ความรู้เรื่องพื้นที่ผิวและปริมาตรของพีระมิด กรวย และทรงกลม' },
      { code: 'ค 2.2 ม.3/1-3', desc: 'สมบัติของรูปสามเหลี่ยมที่คล้ายกัน อัตราส่วนตรีโกณมิติ และทฤษฎีบทเกี่ยวกับวงกลม' },
      { code: 'ค 3.1-3.2 ม.3/1', desc: 'สถิติ (แผนภาพกล่อง) และความน่าจะเป็นของเหตุการณ์' },
    ],
    formulas: [
      'ปริมาตรพีระมิด/กรวย = (1/3) × พื้นที่ฐาน × สูง',
      'ปริมาตรทรงกลม = (4/3)πr³ | พื้นที่ผิวทรงกลม = 4πr²',
      'ตรีโกณมิติ: sin = ข้าม/ฉาก, cos = ชิด/ฉาก, tan = ข้าม/ฉิด',
      'สูตรสมการกำลังสอง ax² + bx + c = 0 : x = [-b ± √(b² - 4ac)] / 2a'
    ]
  },
  sci: {
    title: 'สรุปสาระสำคัญและ Test Blueprint วิทยาศาสตร์ ม.3',
    standards: [
      { code: 'ว 1.1 - 1.3 ม.3', desc: 'ระบบนิเวศ การถ่ายทอดพลังงาน พันธุกรรม การแบ่งเซลล์แบบไมโทซิสและไมโอซิส' },
      { code: 'ว 2.1 ม.3/1-4', desc: 'สมบัติของวัสดุ พอลิเมอร์ เซรามิก วัสดุผสม และปฏิกิริยาเคมีในชีวิตประจำวัน' },
      { code: 'ว 2.2 - 2.3 ม.3', desc: 'แรงและการเคลื่อนที่ คลื่น แสง เลนส์ วงจรไฟฟ้า กำลังไฟฟ้า และพลังงานไฟฟ้า' },
      { code: 'ว 3.1 - 3.2 ม.3', desc: 'ระบบสุริยะ ปฏิสัมพันธ์ในระบบสุริยะ ปรากฏการณ์น้ำขึ้นน้ำลง และเทคโนโลยีอวกาศ' },
    ],
    formulas: [
      'กฎของโอห์ม: V = IR | กำลังไฟฟ้า: P = VI = I²R',
      'พลังงานไฟฟ้า (หน่วย/ยูนิต) = [กำลังไฟฟ้า (วัตต์) × ชั่วโมง] / 1000',
      'อัตราเร็วคลื่น: v = fλ (ความถี่ × ความยาวคลื่น)',
      'การถ่ายทอดพลังงานในโซ่อาหาร: กฎ 10% (ส่งต่อพลังงานไปลำดับถัดไปเพียง 10%)'
    ]
  },
  thai: {
    title: 'สรุปสาระสำคัญและ Test Blueprint ภาษาไทย ม.3',
    standards: [
      { code: 'ท 1.1 ม.3/1-5', desc: 'การอ่านจับใจความสำคัญ การตีความ วิเคราะห์เจตนาและข้อเท็จจริงกับข้อคิดเห็น' },
      { code: 'ท 2.1 ม.3/1-5', desc: 'การเขียนเรียงความ ย่อความ เขียนอธิบาย ชี้แจง แสดงความคิดเห็นและโต้แย้ง' },
      { code: 'ท 3.1 ม.3/1-3', desc: 'การพูดสรุปใจความ พูดวิเคราะห์วิจารณ์จากการฟังและการดู' },
      { code: 'ท 4.1 ม.3/1-5', desc: 'คำภาษาต่างประเทศในภาษาไทย คำสมาส คำสนธิ ประโยคซับซ้อน และระดับภาษา' },
      { code: 'ท 5.1 ม.3/1-4', desc: 'การวิเคราะห์คุณค่าวรรณคดีและวรรณกรรม โวหารภาพพจน์ และข้อคิดนำไปประยุกต์ใช้' },
    ],
    formulas: [
      'คำสมาส: บาลี+สันสกฤต ชนกัน ไม่แทรกสระ อ่านออกเสียงพยางค์ท้ายคำหน้า',
      'คำสนธิ: การกลมกลืนเสียง (สระสนธิ, พยัญชนะสนธิ, นิคหิตสนธิ)',
      'โวหารภาพพจน์: อุปมา (เหมือน/ดุจ), อุปลักษณ์ (เป็น/คือ), บุคลาธิษฐาน (สิ่งไม่มีชีวิตทำกิริยาคน), อติพจน์ (กล่าวเกินจริง)'
    ]
  },
  eng: {
    title: 'สรุปสาระสำคัญและ Test Blueprint ภาษาอังกฤษ ม.3',
    standards: [
      { code: 'ต 1.1 ม.3/1-4', desc: 'ปฏิบัติตามคำขอร้อง คำแนะนำ ตีความและถ่ายโอนข้อมูลจากสื่อที่ไม่ใช่ความเรียง (ป้าย/กราฟ)' },
      { code: 'ต 1.2 ม.3/1-5', desc: 'สนทนาแลกเปลี่ยนข้อมูลในสถานการณ์ต่างๆ (Situational Dialogues) อย่างเหมาะสมตามวัฒนธรรม' },
      { code: 'ต 1.3 ม.3/1-3', desc: 'เขียนและพูดนำเสนอข้อมูลเกี่ยวกับตนเอง กิจวัตร ประสบการณ์ และแสดงความคิดเห็นพร้อมเหตุผล' },
      { code: 'ต 2.1 - 2.2 ม.3', desc: 'เปรียบเทียบความเหมือนและความแตกต่างระหว่างโครงสร้างประโยค ภาษา และวัฒนธรรมเจ้าของภาษา' },
    ],
    formulas: [
      'If-Clause Type 1 (เป็นไปได้): If + Present Simple, S + will + V.inf',
      'If-Clause Type 2 (สมมติตรงข้ามปัจจุบัน): If + Past Simple (were), S + would + V.inf',
      'Passive Voice (ถูกกระทำ): S + Verb to be + V.3',
      'Present Perfect: S + has/have + V.3 (ใช้กับ since / for / already / yet)'
    ]
  }
};

// ชุดข้อสอบ (Exam Sets) เริ่มต้นในฐานข้อมูล
const INITIAL_EXAM_SETS: ExamSetItem[] = [
  { id: 'SET-REAL-2568', category: 'real_onet', year: '2568', title: 'ข้อสอบจริง O-NET ปีการศึกษา 2568 (สทศ.)', description: 'โครงสร้างจริง สทศ. ปี 2568: ไทย 30 ข้อ (ปรนัย 29 + อัตนัย 30.1/30.2) • คณิต 20 ข้อ • วิทย์ 35 ข้อ • อังกฤษ 32 ข้อ' },
  { id: 'SET-REAL-2567', category: 'real_onet', year: '2567', title: 'ข้อสอบจริง O-NET ปีการศึกษา 2567 (สทศ.)', description: 'โครงสร้างจริง สทศ. ปี 2567: ไทย 30 ข้อ (ปรนัย 25 + เลือก 2 คำตอบ 4 + อัตนัย 1) • คณิต 20 ข้อ • วิทย์ 35 ข้อ • อังกฤษ 32 ข้อ' },
  { id: 'SET-REAL-2566', category: 'real_onet', year: '2566', title: 'ข้อสอบจริง O-NET ปีการศึกษา 2566 (สทศ.)', description: 'ข้อสอบมาตรฐาน สทศ. รอบสอบจริง ประจำปีการศึกษา 2566 (ไทย 30 • คณิต 20 • วิทย์ 35 • อังกฤษ 32)' },
  { id: 'SET-PRE-1', category: 'pre_onet', year: '2568', title: 'ข้อสอบฝึกทำ ครั้งที่ 1 (เนื้อหา O-NET ปี 66–68)', description: 'ชุดข้อสอบฝึกทำแยกตามมาตรฐานการเรียนรู้ O-NET ปี 2566–2568' },
  { id: 'SET-PRE-2', category: 'pre_onet', year: '2568', title: 'ข้อสอบฝึกทำ ครั้งที่ 2 (เน้นจุดที่มักพลาด ปี 66–68)', description: 'ชุดข้อสอบซ่อมเสริมเน้นจุดที่นักเรียนมักพลาดบ่อยจากข้อสอบจริง ปี 66–68' },
  { id: 'SET-BANK', category: 'blueprint_bank', year: '2568', title: 'คลังข้อสอบครูสร้างเอง (เนื้อหา O-NET ปี 66–68)', description: 'คลังข้อสอบเสริมทักษะสำหรับครูเลือกสร้าง อ้างอิงเนื้อหาข้อสอบจริง O-NET ปี 2566–2568 เท่านั้น' },
];

const INITIAL_STUDENTS: StudentItem[] = [
  { id: 'STU-001', studentCode: '66301', name: 'เด็กชายธนกร รักเรียน', classroom: 'ม.3/1', number: 1 },
  { id: 'STU-002', studentCode: '66302', name: 'เด็กหญิงปาณิสรา ใจดี', classroom: 'ม.3/1', number: 2 },
  { id: 'STU-003', studentCode: '66303', name: 'เด็กชายภูริพัฒน์ เก่งกล้า', classroom: 'ม.3/1', number: 3 },
  { id: 'STU-004', studentCode: '66304', name: 'เด็กหญิงกัญญาวีร์ ศรีสุข', classroom: 'ม.3/1', number: 4 },
  { id: 'STU-005', studentCode: '66315', name: 'เด็กชายณัฐพล มั่นคง', classroom: 'ม.3/2', number: 1 },
  { id: 'STU-006', studentCode: '66316', name: 'เด็กหญิงพิมพ์ชนก วงศ์สวัสดิ์', classroom: 'ม.3/2', number: 2 },
  { id: 'STU-007', studentCode: '66317', name: 'เด็กชายกิตติกวิน เจริญสุข', classroom: 'ม.3/2', number: 3 },
  { id: 'STU-008', studentCode: '66318', name: 'เด็กหญิงชนาภา แก้วมณี', classroom: 'ม.3/2', number: 4 },
];

// ข้อสอบตัวอย่างครบ 4 วิชา ครบทุกรูปแบบ และผูกกับชุดข้อสอบจริง / Pre O-NET
const BASE_INITIAL_QUESTIONS: QuestionItem[] = [
  // ================= คณิตศาสตร์ (MATH) =================
  {
    id: 'M01', subject: 'math', examSetId: 'SET-REAL-2567', type: 'mc',
    standard: 'ค 1.1 ม.3/1 (เลขยกกำลัง)',
    difficultyTarget: 'ปานกลาง',
    question: 'ค่าของ (2⁻³ × 4²) ÷ 2⁻² เท่ากับข้อใด',
    options: ['2', '4', '8', '16'],
    correctAnswer: 2,
    explanation: 'เปลี่ยน 4² เป็น (2²)² = 2⁴ จะได้ (2⁻³ × 2⁴) ÷ 2⁻² = 2¹ ÷ 2⁻² = 2¹⁻⁽⁻²⁾ = 2³ = 8'
  },
  {
    id: 'M02', subject: 'math', examSetId: 'SET-REAL-2567', type: 'mc',
    standard: 'ค 1.3 ม.3/1-3 (อสมการ สมการกำลังสอง ระบบสมการ)',
    difficultyTarget: 'ปานกลาง',
    question: 'ร้านค้าขายปากกาด้ามละ 12 บาท และดินสอแท่งละ 5 บาท ถ้าสมชายซื้อปากกาและดินสอรวมกัน 15 ชิ้น จ่ายเงินไปทั้งหมด 131 บาท สมชายซื้อปากกากี่ด้าม',
    options: ['6 ด้าม', '7 ด้าม', '8 ด้าม', '9 ด้าม'],
    correctAnswer: 2,
    explanation: 'ให้ปากกา x ด้าม ดินสอ 15 - x แท่ง จะได้สมการ 12x + 5(15 - x) = 131 => 12x + 75 - 5x = 131 => 7x = 56 => x = 8 ด้าม'
  },
  {
    id: 'M03', subject: 'math', examSetId: 'SET-REAL-2566', type: 'dnd',
    standard: 'ค 2.1 ม.3/1-2 (พื้นที่ผิวและปริมาตร)',
    difficultyTarget: 'ปานกลาง',
    question: 'จงจับคู่รูปเรขาคณิตสามมิติกับสูตรการหาปริมาตรให้ถูกต้อง',
    pairs: [
      { id: 'p1', left: 'ทรงกระบอก', right: 'πr²h' },
      { id: 'p2', left: 'กรวย', right: '(1/3)πr²h' },
      { id: 'p3', left: 'ทรงกลม', right: '(4/3)πr³' },
      { id: 'p4', left: 'พีระมิด', right: '(1/3) × พื้นที่ฐาน × สูง' },
    ],
    explanation: 'ปริมาตรทรงกระบอก = πr²h, กรวย = (1/3)πr²h, ทรงกลม = (4/3)πr³ และพีระมิด = (1/3) × พื้นที่ฐาน × สูง'
  },
  {
    id: 'M04', subject: 'math', examSetId: 'SET-PRE-1', type: 'dropdown',
    standard: 'ค 2.2 ม.3/1-3 (ความคล้าย ตรีโกณมิติ วงกลม)',
    difficultyTarget: 'ง่าย',
    question: 'เติมคำตอบเกี่ยวกับอัตราส่วนตรีโกณมิติของมุมแหลมในรูปสามเหลี่ยมมุมฉากให้ถูกต้อง',
    template: 'ในรูปสามเหลี่ยมมุมฉาก ABC ที่มีมุม C เป็นมุมฉาก ค่าของ sin A คืออัตราส่วนของด้าน [blank1] ส่วนด้วยด้าน [blank2] และถ้ามุม A มีขนาด 30 องศา จะได้ค่า sin 30° เท่ากับ [blank3]',
    blanks: [
      { id: 'blank1', options: ['ตรงข้ามมุม A', 'ประชิดมุม A', 'ตรงข้ามมุมฉาก'], correct: 'ตรงข้ามมุม A' },
      { id: 'blank2', options: ['ประชิดมุม A', 'ตรงข้ามมุมฉาก', 'ตรงข้ามมุม B'], correct: 'ตรงข้ามมุมฉาก' },
      { id: 'blank3', options: ['1/2', '√3/2', '1'], correct: '1/2' },
    ],
    explanation: 'sin A = ข้าม/ฉาก (ด้านตรงข้ามมุม A / ด้านตรงข้ามมุมฉาก) และ sin 30° = 1/2'
  },
  {
    id: 'M05', subject: 'math', examSetId: 'SET-PRE-1', type: 'mc',
    standard: 'ค 3.1-3.2 ม.3/1 (แผนภาพกล่องและความน่าจะเป็น)',
    difficultyTarget: 'ปานกลาง',
    question: 'ข้อมูลชุดหนึ่งเรียงจากน้อยไปมากได้ดังนี้: 10, 12, 15, 18, 20, 24, 28, 30, 35 ควอร์ไทล์ที่ 3 (Q₃) มีค่าเท่าใด',
    options: ['24', '28', '29', '30'],
    correctAnswer: 2,
    explanation: 'ข้อมูลมี N = 9 ตัว ตำแหน่ง Q₃ = 3(9 + 1)/4 = 30/4 = 7.5 อยู่กึ่งกลางระหว่างตัวที่ 7 (28) และตัวที่ 8 (30) ดังนั้น Q₃ = (28 + 30)/2 = 29'
  },
  {
    id: 'M06', subject: 'math', examSetId: 'SET-REAL-2566', type: 'mc',
    standard: 'ค 3.1-3.2 ม.3/1 (แผนภาพกล่องและความน่าจะเป็น)',
    difficultyTarget: 'ง่าย',
    question: 'ทอดลูกเต๋าเที่ยงตรง 2 ลูกพร้อมกัน 1 ครั้ง ความน่าจะเป็นที่ผลรวมของแต้มบนหน้าลูกเต๋าทั้งสองจะเท่ากับ 8 คือข้อใด',
    options: ['4/36', '5/36', '6/36', '7/36'],
    correctAnswer: 1,
    explanation: 'n(S) = 36 เหตุการณ์ที่ผลรวมเป็น 8 คือ {(2,6), (3,5), (4,4), (5,3), (6,2)} มี 5 วิธี ดังนั้น P(E) = 5/36'
  },
  {
    id: 'M07', subject: 'math', examSetId: 'SET-PRE-2', type: 'mc',
    standard: 'ค 1.2 ม.3/1-2 (พหุนามและฟังก์ชันกำลังสอง)',
    difficultyTarget: 'ปานกลาง',
    question: 'ข้อใดเป็นการแยกตัวประกอบของพหุนาม x³ - 27',
    options: [
      '(x - 3)(x² + 3x + 9)',
      '(x - 3)(x² - 3x + 9)',
      '(x + 3)(x² - 3x + 9)',
      '(x - 3)(x² + 6x + 9)'
    ],
    correctAnswer: 0,
    explanation: 'ใช้สูตรผลต่างกำลังสาม A³ - B³ = (A - B)(A² + AB + B²) จะได้ x³ - 3³ = (x - 3)(x² + 3x + 9)'
  },
  {
    id: 'M08', subject: 'math', examSetId: 'SET-REAL-2567', type: 'mc',
    standard: 'ค 1.2 ม.3/1-2 (พหุนามและฟังก์ชันกำลังสอง)',
    difficultyTarget: 'ยาก',
    question: 'กราฟของฟังก์ชันกำลังสอง y = -2(x - 3)² + 5 มีจุดยอดอยู่ที่พิกัดใด และเป็นกราฟลักษณะใด',
    options: [
      'จุดยอด (-3, 5) กราฟหงาย',
      'จุดยอด (3, 5) กราฟคว่ำ',
      'จุดยอด (3, -5) กราฟคว่ำ',
      'จุดยอด (-3, -5) กราฟหงาย'
    ],
    correctAnswer: 1,
    explanation: 'จากรูปมาตรฐาน y = a(x - h)² + k ได้ h = 3, k = 5 จุดยอดคือ (3, 5) และเนื่องจาก a = -2 < 0 จึงเป็นพาราโบลาคว่ำ'
  },

  // ================= วิทยาศาสตร์ (SCIENCE) =================
  {
    id: 'S01', subject: 'sci', examSetId: 'SET-REAL-2567', type: 'mc',
    standard: 'ว 1.1 ม.3/4 (การถ่ายทอดพลังงานในระบบนิเวศ)',
    difficultyTarget: 'ปานกลาง',
    question: 'ในโซ่อาหาร: หญ้า → ตั๊กแตน → กบ → งู หากหญ้าสะสมพลังงานไว้ 50,000 กิโลแคลอรี งูจะได้รับพลังงานจากการกินกบประมาณเท่าใด',
    options: ['5,000 กิโลแคลอรี', '500 กิโลแคลอรี', '50 กิโลแคลอรี', '5 กิโลแคลอรี'],
    correctAnswer: 2,
    explanation: 'ตามกฎ 10% หญ้า (50,000) → ตั๊กแตน (5,000) → กบ (500) → งู (50 กิโลแคลอรี)'
  },
  {
    id: 'S02', subject: 'sci', examSetId: 'SET-REAL-2567', type: 'mc',
    standard: 'ว 1.3 ม.3/2 (พันธุกรรมและการถ่ายทอดลักษณะ)',
    difficultyTarget: 'ปานกลาง',
    question: 'กำหนดให้ T แทนยีนเด่นควบคุมลักษณะต้นสูง และ t แทนยีนด้อยควบคุมลักษณะต้นเตี้ย หากผสมพันธุ์ถั่วลันเตาต้นสูงพันธุ์ทาง (Tt) กับต้นเตี้ย (tt) ลูกที่เกิดขึ้นจะมีโอกาสเป็นต้นเตี้ยร้อยละเท่าใด',
    options: ['ร้อยละ 0', 'ร้อยละ 25', 'ร้อยละ 50', 'ร้อยละ 75'],
    correctAnswer: 2,
    explanation: 'Tt × tt จะได้ลูกที่มีจีโนไทป์ Tt : tt ในอัตราส่วน 1 : 1 ดังนั้นโอกาสได้ต้นเตี้ย (tt) คือ 50%'
  },
  {
    id: 'S03', subject: 'sci', examSetId: 'SET-PRE-1', type: 'dnd',
    standard: 'ว 2.1 ม.3/1 (สมบัติของวัสดุและปฏิกิริยาเคมี)',
    difficultyTarget: 'ง่าย',
    question: 'จงจับคู่ประเภทของวัสดุกับสมบัติเด่นและการนำไปใช้งานให้ถูกต้อง',
    pairs: [
      { id: 'sp1', left: 'พอลิเมอร์ (พลาสติก)', right: 'น้ำหนักเบา ไม่นำไฟฟ้า ขึ้นรูปง่าย' },
      { id: 'sp2', left: 'เซรามิก', right: 'ทนความร้อนสูง แข็งแต่เปราะ ไม่นำไฟฟ้า' },
      { id: 'sp3', left: 'โลหะ', right: 'นำความร้อนและไฟฟ้าได้ดี เหนียว ตีเป็นแผ่นได้' },
      { id: 'sp4', left: 'วัสดุผสม (Composite)', right: 'นำวัสดุตั้งแต่ 2 ชนิดมารวมกันเพื่อเสริมสมบัติ' },
    ],
    explanation: 'พอลิเมอร์เบาและเป็นฉนวน, เซรามิกทนความร้อนแต่เปราะ, โลหะนำไฟฟ้าได้ดี และวัสดุผสมเกิดจากการรวมวัสดุต่างชนิดเข้าด้วยกัน'
  },
  {
    id: 'S04', subject: 'sci', examSetId: 'SET-REAL-2566', type: 'dropdown',
    standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)',
    difficultyTarget: 'ปานกลาง',
    question: 'เลือกคำตอบที่ถูกต้องเกี่ยวกับการคำนวณค่าไฟฟ้าในบ้าน',
    template: 'เครื่องปรับอากาศขนาด 2,000 วัตต์ เปิดใช้งานวันละ 5 ชั่วโมง เป็นเวลา 30 วัน จะใช้พลังงานไฟฟ้าทั้งหมด [blank1] หน่วย (ยูนิต) หากค่าไฟฟ้าหน่วยละ 4 บาท จะต้องจ่ายค่าไฟสำหรับเครื่องปรับอากาศนี้เป็นเงิน [blank2] บาท',
    blanks: [
      { id: 'blank1', options: ['30 หน่วย', '300 หน่วย', '3,000 หน่วย'], correct: '300 หน่วย' },
      { id: 'blank2', options: ['120 บาท', '1,200 บาท', '12,000 บาท'], correct: '1,200 บาท' },
    ],
    explanation: 'พลังงานไฟฟ้า (หน่วย) = (2,000 วัตต์ × 5 ชม. × 30 วัน) / 1,000 = 300 หน่วย คิดเป็นเงิน 300 × 4 = 1,200 บาท'
  },
  {
    id: 'S05', subject: 'sci', examSetId: 'SET-PRE-1', type: 'mc',
    standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)',
    difficultyTarget: 'ปานกลาง',
    question: 'ถ้าต้องการใช้แว่นขยายส่องดูตัวอักษรขนาดเล็กให้เห็นภาพหัวตั้งขนาดใหญ่กว่าวัตถุ ต้องใช้เลนส์ชนิดใดและวางวัตถุไว้ที่ตำแหน่งใด',
    options: [
      'เลนส์นูน วางวัตถุไว้ที่ระยะมากกว่า 2 เท่าของความยาวโฟกัส',
      'เลนส์นูน วางวัตถุไว้ที่ระยะน้อยกว่าความยาวโฟกัส',
      'เลนส์เว้า วางวัตถุไว้ที่จุดโฟกัสพอดี',
      'เลนส์เว้า วางวัตถุไว้ที่ระยะมากกว่าความยาวโฟกัส'
    ],
    correctAnswer: 1,
    explanation: 'แว่นขยายใช้เลนส์นูน โดยวางวัตถุไว้ใกล้เลนส์น้อยกว่าความยาวโฟกัส (s < f) จะเกิดภาพเสมือนหัวตั้งขนาดใหญ่กว่าวัตถุ'
  },
  {
    id: 'S06', subject: 'sci', examSetId: 'SET-REAL-2566', type: 'mc',
    standard: 'ว 3.1 ม.3/2 (ระบบสุริยะและปรากฏการณ์น้ำขึ้นน้ำลง)',
    difficultyTarget: 'ปานกลาง',
    question: 'ช่วงเวลาใดที่ระดับน้ำทะเลจะเกิดปรากฏการณ์ "น้ำเกิด" (Spring Tide) ซึ่งมีระดับน้ำขึ้นสูงสุดและน้ำลงต่ำสุดต่างกันมากที่สุด',
    options: [
      'วันขึ้น 8 ค่ำ และวันแรม 8 ค่ำ',
      'วันขึ้น 15 ค่ำ และวันแรม 15 ค่ำ',
      'วันขึ้น 4 ค่ำ และวันแรม 4 ค่ำ',
      'วันขึ้น 11 ค่ำ และวันแรม 11 ค่ำ'
    ],
    correctAnswer: 1,
    explanation: 'วันขึ้น 15 ค่ำ และแรม 15 ค่ำ ดวงอาทิตย์ โลก และดวงจันทร์เรียงตัวอยู่ในแนวเส้นตรงเดียวกัน แรงดึงดูดเสริมกันทำให้เกิดน้ำเกิด'
  },

  // ================= ภาษาไทย (THAI) =================
  {
    id: 'T01', subject: 'thai', examSetId: 'SET-REAL-2567', type: 'mc',
    standard: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)',
    difficultyTarget: 'ง่าย',
    question: 'ข้อความใดต่อไปนี้เป็น "ข้อเท็จจริง" ทั้งหมด',
    options: [
      'จังหวัดเชียงใหม่เป็นเมืองท่องเที่ยวที่น่าประทับใจที่สุดในภาคเหนือ',
      'การดื่มน้ำวันละ 8 แก้วช่วยให้ผิวพรรณสวยงามและดูอ่อนเยาว์',
      'ดวงอาทิตย์ขึ้นทางทิศตะวันออกและตกทางทิศตะวันตกเป็นประจำทุกวัน',
      'นักเรียนชั้น ม.3 ทุกคนควรตั้งใจอ่านหนังสือเตรียมสอบ O-NET'
    ],
    correctAnswer: 2,
    explanation: 'ข้อ 3 เป็นความจริงตามธรรมชาติที่พิสูจน์ได้ ส่วนข้ออื่นมีคำแสดงความคิดเห็น/ความรู้สึก (น่าประทับใจที่สุด, ควร, ดูอ่อนเยาว์)'
  },
  {
    id: 'T02', subject: 'thai', examSetId: 'SET-REAL-2567', type: 'mc',
    standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
    difficultyTarget: 'ปานกลาง',
    question: 'ประโยคใดมีคำยืมจาก "ภาษาอังกฤษ" ปะปนอยู่มากที่สุด',
    options: [
      'คุณแม่ไปซื้อก๋วยเตี๋ยวและเต้าหู้ที่ตลาดสดใกล้บ้าน',
      'พนักงานออฟฟิศกำลังอัปเดตไฟล์ข้อมูลลงในคอมพิวเตอร์',
      'พระสงฆ์เจริญพระพุทธมนต์ในพิธีมงคลสมรสช่วงเช้า',
      'ชาวประมงนำเรือออกไปจับกุ้งและปูในทะเลอ่าวไทย'
    ],
    correctAnswer: 1,
    explanation: 'คำภาษาอังกฤษในข้อ 2 ได้แก่ ออฟฟิศ (office), อัปเดต (update), ไฟล์ (file), คอมพิวเตอร์ (computer)'
  },
  {
    id: 'T03', subject: 'thai', examSetId: 'SET-PRE-1', type: 'dnd',
    standard: 'ท 5.1 ม.3/2 (โวหารภาพพจน์และคุณค่าวรรณคดี)',
    difficultyTarget: 'ปานกลาง',
    question: 'จงจับคู่ข้อความประพันธ์กับชนิดของ "โวหารภาพพจน์" ให้ถูกต้อง',
    pairs: [
      { id: 'tp1', left: 'สูงระหงทรงเพรียวเรียวรูด งามละม้ายคล้ายอูฐกะหลาป๋า', right: 'อุปมา (เปรียบเทียบว่าเหมือน)' },
      { id: 'tp2', left: 'เสียงลือเสียงเล่าอ้าง อันใด พี่เอย เสียงย่อมยอยศใคร ทั่วหล้า', right: 'อติพจน์ (กล่าวเกินจริง)' },
      { id: 'tp3', left: 'สายลมกระซิบแผ่วเบาข้างใบหูของฉัน', right: 'บุคลาธิษฐาน (สิ่งไม่มีชีวิตทำกิริยาคน)' },
      { id: 'tp4', left: 'ครูคือเรือจ้างที่คอยส่งศิษย์ให้ถึงฝั่งฝัน', right: 'อุปลักษณ์ (เปรียบเป็นสิ่งหนึ่ง)' },
    ],
    explanation: 'คล้ายอูฐ = อุปมา, ทั่วหล้า = อติพจน์, สายลมกระซิบ = บุคลาธิษฐาน, ครูคือเรือจ้าง = อุปลักษณ์'
  },
  {
    id: 'T04', subject: 'thai', examSetId: 'SET-REAL-2566', type: 'dropdown',
    standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
    difficultyTarget: 'ปานกลาง',
    question: 'เลือกคำตอบที่ถูกต้องเกี่ยวกับหลักการสร้างคำสมาสและคำสนธิ',
    template: 'คำว่า "ราชโอรส" เกิดจากการรวมคำว่า ราช + โอรส โดยไม่มีการกลมกลืนเสียง จัดเป็น [blank1] ส่วนคำว่า "ธันวาคม" เกิดจาก ธันว + อาคม มีการกลมกลืนเสียงสระ จัดเป็น [blank2]',
    blanks: [
      { id: 'blank1', options: ['คำสมาสแบบมีสนธิ', 'คำสมาสแบบไม่มีสนธิ', 'คำประสม'], correct: 'คำสมาสแบบไม่มีสนธิ' },
      { id: 'blank2', options: ['สระสนธิ', 'พยัญชนะสนธิ', 'นิคหิตสนธิ'], correct: 'สระสนธิ' },
    ],
    explanation: 'ราชโอรส นำคำบาลี-สันสกฤตมาชนกันตรงๆ เป็นคำสมาสแบบไม่มีสนธิ ส่วน ธันวาคม (อ + อา = อา) เป็นสระสนธิ'
  },
  {
    id: 'T05', subject: 'thai', examSetId: 'SET-PRE-1', type: 'mc',
    standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
    difficultyTarget: 'ง่าย',
    question: 'ข้อความใดใช้ "ภาษาระดับทางการ" ได้อย่างเหมาะสมที่สุด',
    options: [
      'ขอเชิญชวนพี่น้องชาวไทยร่วมใจกันบริจาคโลหิตกันเยอะๆ นะครับ',
      'โรงเรียนขอความอนุเคราะห์ผู้ปกครองกรอกแบบสอบถามและส่งคืนภายในวันศุกร์นี้',
      'ตอนนี้ฝุ่น PM 2.5 เยอะมาก ทุกคนอย่าลืมใส่แมสก์ก่อนออกจากบ้านด้วยล่ะ',
      'การจัดงานวันเด็กปีนี้สนุกสุดๆ มีของรางวัลแจกเพียบเลย'
    ],
    correctAnswer: 1,
    explanation: 'ข้อ 2 ใช้ถ้อยคำสุภาพ เป็นแบบแผน ("ขอความอนุเคราะห์", "กรอกแบบสอบถาม") เหมาะกับหนังสือราชการ/ทางการ'
  },

  // ================= ภาษาอังกฤษ (ENGLISH) =================
  {
    id: 'E01', subject: 'eng', examSetId: 'SET-REAL-2567', type: 'mc',
    standard: 'ต 1.2 ม.3/1 (Situational Dialogues)',
    difficultyTarget: 'ง่าย',
    question: 'Situation: Tom accidentally steps on Lisa’s foot in the library.\nTom: "Oh, I’m terribly sorry! Are you okay?"\nLisa: "___________________"',
    options: [
      'You are very welcome.',
      'Never mind. It doesn’t hurt.',
      'Congratulations on your success!',
      'That sounds like a great idea.'
    ],
    correctAnswer: 1,
    explanation: 'เมื่อมีคนกล่าวขอโทษ (I’m terribly sorry) การตอบรับอย่างสุภาพคือ "Never mind. It doesn’t hurt." (ไม่เป็นไร ไม่เจ็บเลย)'
  },
  {
    id: 'E02', subject: 'eng', examSetId: 'SET-REAL-2567', type: 'mc',
    standard: 'ต 1.1 ม.3/4 (Reading Comprehension & Signs)',
    difficultyTarget: 'ง่าย',
    question: 'Sign: "FRAGILE: HANDLE WITH CARE"\nWhere would you most likely see this sign?',
    options: [
      'On a box containing glass cups',
      'At the entrance of a swimming pool',
      'On a cage at the zoo',
      'In a quiet study room'
    ],
    correctAnswer: 0,
    explanation: 'คำว่า "FRAGILE: HANDLE WITH CARE" แปลว่า "ระวังแตก จับด้วยความระมัดระวัง" จึงมักติดอยู่บนกล่องบรรจุแก้วหรือของแตกง่าย'
  },
  {
    id: 'E03', subject: 'eng', examSetId: 'SET-PRE-1', type: 'dnd',
    standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
    difficultyTarget: 'ปานกลาง',
    question: 'Match each English word with its correct Thai meaning. (จับคู่คำศัพท์กับความหมายให้ถูกต้อง)',
    pairs: [
      { id: 'ep1', left: 'Environment', right: 'สิ่งแวดล้อม' },
      { id: 'ep2', left: 'Pollution', right: 'มลพิษ' },
      { id: 'ep3', left: 'Reduce', right: 'ลดลง' },
      { id: 'ep4', left: 'Necessary', right: 'จำเป็น' },
    ],
    explanation: 'Environment = สิ่งแวดล้อม, Pollution = มลพิษ, Reduce = ลดลง, Necessary = จำเป็น'
  },
  {
    id: 'E04', subject: 'eng', examSetId: 'SET-REAL-2566', type: 'dropdown',
    standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
    difficultyTarget: 'ปานกลาง',
    question: 'Complete the paragraph with the correct grammatical forms.',
    template: 'If it [blank1] tomorrow, we will cancel the school sports day. Our students [blank2] hard for this event since last month, so everyone hopes the weather will be sunny.',
    blanks: [
      { id: 'blank1', options: ['rain', 'rains', 'rained'], correct: 'rains' },
      { id: 'blank2', options: ['practice', 'practiced', 'have practiced'], correct: 'have practiced' },
    ],
    explanation: 'ช่องแรกเป็น If-Clause Type 1 (If + Present Simple, ประธาน it เอกพจน์ใช้ rains) ช่องสองมีคำว่า since last month ใช้ Present Perfect (have practiced)'
  },
  {
    id: 'E05', subject: 'eng', examSetId: 'SET-PRE-1', type: 'mc',
    standard: 'ต 1.3 / ต 2.2 ม.3/1 (Grammar, Tenses & Vocabulary)',
    difficultyTarget: 'ปานกลาง',
    question: 'The Eiffel Tower in Paris ___________ by millions of tourists every year.',
    options: [
      'visits',
      'is visited',
      'was visiting',
      'has visited'
    ],
    correctAnswer: 1,
    explanation: 'หอไอเฟล "ถูกเยี่ยมชม" เป็นประโยค Passive Voice (be + V.3) และมีคำว่า every year (Present Simple) จึงใช้ is visited'
  },
  // เพิ่มข้อสอบรูปแบบ Drag & Drop และ Dropdown ในชุด Pre O-NET 2569 และข้อสอบจริง 2568 ครบทุกวิชา
  {
    id: 'M09', subject: 'math', examSetId: 'SET-PRE-2569', type: 'dnd',
    standard: 'ค 1.1 ม.3/1 (เลขยกกำลัง)',
    difficultyTarget: 'ปานกลาง',
    question: 'จงลากวางจับคู่นิพจน์เลขยกกำลังและจำนวนจริงกับค่าที่เท่ากันให้ถูกต้อง',
    pairs: [
      { id: 'mp9_1', left: '2⁻³ × 2⁵', right: '4' },
      { id: 'mp9_2', left: '(3²)⁰ + 3¹', right: '4 (หรือ 1 + 3)' },
      { id: 'mp9_3', left: '5⁴ ÷ 5²', right: '25' },
      { id: 'mp9_4', left: '√144 - √25', right: '7' },
    ],
    explanation: '2⁻³ × 2⁵ = 2² = 4, 3⁰ + 3¹ = 1 + 3 = 4, 5⁴ ÷ 5² = 5² = 25 และ √144 - √25 = 12 - 5 = 7'
  },
  {
    id: 'M10', subject: 'math', examSetId: 'SET-PRE-2', type: 'dropdown',
    standard: 'ค 3.1-3.2 ม.3/1 (แผนภาพกล่องและความน่าจะเป็น)',
    difficultyTarget: 'ปานกลาง',
    question: 'เลือกคำตอบเติมลงในช่องว่างเพื่อสรุปสมบัติของแผนภาพกล่องและความน่าจะเป็น',
    template: 'ในแผนภาพกล่อง ข้อมูลที่อยู่ระหว่าง Q₁ ถึง Q₃ คิดเป็นร้อยละ [blank1] ของข้อมูลทั้งหมด และถ้าโยนเหรียญ 1 เหรียญพร้อมทอดลูกเต๋า 1 ลูก จะเกิดผลลัพธ์ทั้งหมด [blank2] แบบ',
    blanks: [
      { id: 'blank1', options: ['25%', '50%', '75%'], correct: '50%' },
      { id: 'blank2', options: ['8', '12', '36'], correct: '12' },
    ],
    explanation: 'ช่วงระหว่าง Q₁ ถึง Q₃ คือช่วง IQR ครอบคลุมข้อมูล 50% ตรงกลาง และจำนวนแซมเปิลสเปซ = 2 × 6 = 12 แบบ'
  },
  {
    id: 'S07', subject: 'sci', examSetId: 'SET-PRE-2569', type: 'dnd',
    standard: 'ว 2.3 ม.3/8,15 (ไฟฟ้า คลื่น แสง และเลนส์)',
    difficultyTarget: 'ปานกลาง',
    question: 'จงลากวางจับคู่ปริมาณทางฟิสิกส์กับสูตรหรือหน่วยวัดมาตรฐานให้ถูกต้อง',
    pairs: [
      { id: 'sp7_1', left: 'กฎของโอห์ม (แรงดันไฟฟ้า)', right: 'V = IR (โวลต์)' },
      { id: 'sp7_2', left: 'กำลังไฟฟ้า', right: 'P = VI (วัตต์)' },
      { id: 'sp7_3', left: 'อัตราเร็วคลื่น', right: 'v = fλ (เมตร/วินาที)' },
      { id: 'sp7_4', left: 'ความถี่คลื่น', right: 'เฮิรตซ์ (Hz)' },
    ],
    explanation: 'ความสัมพันธ์พื้นฐานทางไฟฟ้าและคลื่นตาม Test Blueprint วิทยาศาสตร์ ม.3'
  },
  {
    id: 'S08', subject: 'sci', examSetId: 'SET-PRE-2', type: 'dropdown',
    standard: 'ว 2.1 ม.3/1 (สมบัติของวัสดุและปฏิกิริยาเคมี)',
    difficultyTarget: 'ปานกลาง',
    question: 'เลือกคำตอบที่ถูกต้องเติมลงในข้อความเกี่ยวกับวัสดุและปฏิกิริยาเคมี',
    template: 'วัสดุประเภท [blank1] เกิดจากการนำมอนอเมอร์มาเชื่อมต่อกันเป็นสายยาว เช่น พลาสติก ส่วนการบดสารตั้งต้นให้เป็นผงละเอียดจะทำให้ปฏิกิริยาเคมีเกิด [blank2] เพราะพื้นที่ผิวสัมผัสเพิ่มขึ้น',
    blanks: [
      { id: 'blank1', options: ['พอลิเมอร์', 'เซรามิก', 'โลหะเจือ'], correct: 'พอลิเมอร์' },
      { id: 'blank2', options: ['เร็วขึ้น', 'ช้าลง', 'เท่าเดิม'], correct: 'เร็วขึ้น' },
    ],
    explanation: 'พอลิเมอร์คือสายโซ่ของมอนอเมอร์ และการเพิ่มพื้นที่ผิวสัมผัสช่วยเพิ่มอัตราการเกิดปฏิกิริยาเคมี'
  },
  {
    id: 'T06', subject: 'thai', examSetId: 'SET-PRE-2569', type: 'dnd',
    standard: 'ท 4.1 ม.3/1,3,4 (คำยืม สมาสสนธิ ระดับภาษา)',
    difficultyTarget: 'ปานกลาง',
    question: 'จงจับคู่คำต่อไปนี้กับที่มาของคำยืมในภาษาไทยให้ถูกต้อง',
    pairs: [
      { id: 'tp6_1', left: 'เสวย, บังคม, ทูล', right: 'คำยืมภาษาเขมร' },
      { id: 'tp6_2', left: 'ก๋วยเตี๋ยว, ซาลาเปา, เต้าหู้', right: 'คำยืมภาษาจีน' },
      { id: 'tp6_3', left: 'เมตตา, กรุณา, ปัญญา', right: 'คำยืมภาษาบาลี' },
      { id: 'tp6_4', left: 'คอมพิวเตอร์, เว็บไซต์, อีเมล', right: 'คำยืมภาษาอังกฤษ' },
    ],
    explanation: 'คำราชาศัพท์มักมาจากภาษาเขมร คำอาหารการค้ามักมาจากภาษาจีน ส่วนคำวิชาการ/ธรรมะมาจากบาลีสันสกฤต'
  },
  {
    id: 'T07', subject: 'thai', examSetId: 'SET-PRE-2', type: 'dropdown',
    standard: 'ท 1.1 ม.3/3 (การอ่านจับใจความและแยกข้อเท็จจริง)',
    difficultyTarget: 'ง่าย',
    question: 'เลือกคำตอบเติมในช่องว่างเพื่อจำแนกลักษณะของข้อความ',
    template: 'ประโยค "จังหวัดสงขลามีพื้นที่ติดกับทะเลอ่าวไทย" เป็นข้อความประเภท [blank1] ส่วนประโยค "อาหารทะเลในภาคใต้อร่อยที่สุดในประเทศ" จัดเป็น [blank2]',
    blanks: [
      { id: 'blank1', options: ['ข้อเท็จจริง', 'ข้อคิดเห็น', 'คำขวัญ'], correct: 'ข้อเท็จจริง' },
      { id: 'blank2', options: ['ข้อเท็จจริง', 'ข้อคิดเห็น', 'นิยามศัพท์'], correct: 'ข้อคิดเห็น' },
    ],
    explanation: 'สภาพภูมิศาสตร์สามารถพิสูจน์ได้จริงจึงเป็นข้อเท็จจริง ส่วนคำว่า "อร่อยที่สุด" เป็นการประเมินค่าจึงเป็นข้อคิดเห็น'
  },
  {
    id: 'E06', subject: 'eng', examSetId: 'SET-PRE-2569', type: 'dnd',
    standard: 'ต 1.1 ม.3/4 (Reading Comprehension & Signs)',
    difficultyTarget: 'ปานกลาง',
    question: 'Match each English public sign with its correct meaning.',
    pairs: [
      { id: 'ep6_1', left: 'OUT OF ORDER', right: 'เครื่องเสีย งดใช้งานชั่วคราว' },
      { id: 'ep6_2', left: 'NO ENTRY', right: 'ห้ามเข้า' },
      { id: 'ep6_3', left: 'FRAGILE — HANDLE WITH CARE', right: 'ระวังแตก หยิบจับด้วยความระมัดระวัง' },
      { id: 'ep6_4', left: 'KEEP OFF THE GRASS', right: 'ห้ามเดินลัดสนามหญ้า' },
    ],
    explanation: 'ป้ายประกาศสาธารณะทั้ง 4 ป้ายเป็นคำศัพท์ที่ออกสอบ O-NET ม.3 บ่อยทุกปี'
  },
  {
    id: 'E07', subject: 'eng', examSetId: 'SET-PRE-2', type: 'dropdown',
    standard: 'ต 1.2 ม.3/1 (Situational Dialogues)',
    difficultyTarget: 'ปานกลาง',
    question: 'Choose the most appropriate expressions to complete the dialogue.',
    template: 'Tourist: "Excuse me, could you tell me how to get to the museum?"\nStudent: "[blank1] Go straight for two blocks and turn left."\nTourist: "Thank you very much."\nStudent: "[blank2]"',
    blanks: [
      { id: 'blank1', options: ['Sure, no problem.', 'Never mind.', 'Congratulations!'], correct: 'Sure, no problem.' },
      { id: 'blank2', options: ['You are welcome.', 'See you yesterday.', 'I am sorry to hear that.'], correct: 'You are welcome.' },
    ],
    explanation: 'เมื่อมีผู้ขอความช่วยเหลือตอบรับว่า Sure, no problem. และเมื่อได้รับคำขอบคุณตอบว่า You are welcome.'
  },
];

// เติมชุดข้อสอบจริง O-NET ปี 2568 และปี 2567 ให้ครบตามจำนวนข้อและรูปแบบจริง สทศ. (ไทย 30, คณิต 20, วิทย์ 35, อังกฤษ 32)
const QUESTIONS_WITH_2568: QuestionItem[] = [
  ...BASE_INITIAL_QUESTIONS,
  ...buildMissingOnetQuestionsForYear(BASE_INITIAL_QUESTIONS, 'SET-REAL-2568', '2568'),
];

const INITIAL_QUESTIONS: QuestionItem[] = [
  ...QUESTIONS_WITH_2568,
  ...buildMissingOnetQuestionsForYear(QUESTIONS_WITH_2568, 'SET-REAL-2567', '2567'),
];

// ข้อมูลประวัติการสอบเริ่มต้น
const INITIAL_RESULTS: ExamResult[] = [
  {
    id: 'RES-101',
    studentId: 'STU-001',
    subject: 'math',
    examSetId: 'SET-REAL-2567',
    date: '2026-11-15T09:30:00',
    score: 5,
    total: 8,
    percentage: 62.5,
    timeSpentSec: 720,
    details: [
      { questionId: 'M01', isCorrect: true },
      { questionId: 'M02', isCorrect: true },
      { questionId: 'M03', isCorrect: true },
      { questionId: 'M04', isCorrect: false },
      { questionId: 'M05', isCorrect: true },
      { questionId: 'M06', isCorrect: true },
      { questionId: 'M07', isCorrect: false },
      { questionId: 'M08', isCorrect: false },
    ]
  },
  {
    id: 'RES-102',
    studentId: 'STU-001',
    subject: 'math',
    examSetId: 'SET-PRE-1',
    date: '2026-11-28T14:15:00',
    score: 7,
    total: 8,
    percentage: 87.5,
    timeSpentSec: 650,
    details: [
      { questionId: 'M01', isCorrect: true },
      { questionId: 'M02', isCorrect: true },
      { questionId: 'M03', isCorrect: true },
      { questionId: 'M04', isCorrect: true },
      { questionId: 'M05', isCorrect: true },
      { questionId: 'M06', isCorrect: true },
      { questionId: 'M07', isCorrect: true },
      { questionId: 'M08', isCorrect: false },
    ]
  },
  {
    id: 'RES-103',
    studentId: 'STU-002',
    subject: 'sci',
    examSetId: 'SET-REAL-2567',
    date: '2026-11-20T10:00:00',
    score: 4,
    total: 6,
    percentage: 66.7,
    timeSpentSec: 540,
    details: [
      { questionId: 'S01', isCorrect: true },
      { questionId: 'S02', isCorrect: false },
      { questionId: 'S03', isCorrect: true },
      { questionId: 'S04', isCorrect: false },
      { questionId: 'S05', isCorrect: true },
      { questionId: 'S06', isCorrect: true },
    ]
  },
  {
    id: 'RES-104',
    studentId: 'STU-003',
    subject: 'eng',
    examSetId: 'SET-PRE-1',
    date: '2026-11-25T13:20:00',
    score: 3,
    total: 5,
    percentage: 60.0,
    timeSpentSec: 410,
    details: [
      { questionId: 'E01', isCorrect: true },
      { questionId: 'E02', isCorrect: true },
      { questionId: 'E03', isCorrect: true },
      { questionId: 'E04', isCorrect: false },
      { questionId: 'E05', isCorrect: false },
    ]
  },
  {
    id: 'RES-105',
    studentId: 'STU-004',
    subject: 'thai',
    examSetId: 'SET-REAL-2567',
    date: '2026-11-29T11:05:00',
    score: 4,
    total: 5,
    percentage: 80.0,
    timeSpentSec: 390,
    details: [
      { questionId: 'T01', isCorrect: true },
      { questionId: 'T02', isCorrect: true },
      { questionId: 'T03', isCorrect: true },
      { questionId: 'T04', isCorrect: false },
      { questionId: 'T05', isCorrect: true },
    ]
  },
  {
    id: 'RES-106',
    studentId: 'STU-005',
    subject: 'math',
    examSetId: 'SET-REAL-2567',
    date: '2026-11-30T09:15:00',
    score: 6,
    total: 8,
    percentage: 75.0,
    timeSpentSec: 610,
    details: [
      { questionId: 'M01', isCorrect: true },
      { questionId: 'M02', isCorrect: true },
      { questionId: 'M03', isCorrect: false },
      { questionId: 'M04', isCorrect: true },
      { questionId: 'M05', isCorrect: true },
      { questionId: 'M06', isCorrect: true },
      { questionId: 'M07', isCorrect: true },
      { questionId: 'M08', isCorrect: false },
    ]
  },
  {
    id: 'RES-107',
    studentId: 'STU-006',
    subject: 'sci',
    examSetId: 'SET-REAL-2567',
    date: '2026-12-01T10:40:00',
    score: 5,
    total: 6,
    percentage: 83.3,
    timeSpentSec: 480,
    details: [
      { questionId: 'S01', isCorrect: true },
      { questionId: 'S02', isCorrect: true },
      { questionId: 'S03', isCorrect: true },
      { questionId: 'S04', isCorrect: true },
      { questionId: 'S05', isCorrect: false },
      { questionId: 'S06', isCorrect: true },
    ]
  },
  {
    id: 'RES-108',
    studentId: 'STU-007',
    subject: 'eng',
    examSetId: 'SET-PRE-1',
    date: '2026-12-02T08:50:00',
    score: 4,
    total: 5,
    percentage: 80.0,
    timeSpentSec: 360,
    details: [
      { questionId: 'E01', isCorrect: true },
      { questionId: 'E02', isCorrect: true },
      { questionId: 'E03', isCorrect: true },
      { questionId: 'E04', isCorrect: true },
      { questionId: 'E05', isCorrect: false },
    ]
  }
];

// ==========================================
// 2. HELPER FUNCTIONS
// ==========================================

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

const formatDateThai = (isoString: string) => {
  const d = new Date(isoString);
  return d.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const getSubjectObj = (id: string) => SUBJECTS.find(s => s.id === id) || SUBJECTS[0];

const getExamCategoryMeta = (category: string) => {
  if (category === 'real_onet') {
    return { label: 'ข้อสอบจริง O-NET', badgeClass: 'bg-rose-100 text-rose-700 border-rose-200' };
  }
  if (category === 'pre_onet') {
    return { label: 'ข้อสอบ Pre O-NET', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' };
  }
  return { label: 'คลังข้อสอบตามตัวชี้วัด', badgeClass: 'bg-indigo-100 text-indigo-700 border-indigo-200' };
};

// ==========================================
// 3. INTERACTIVE QUESTION COMPONENTS
// ==========================================

const DragDropQuestionView = ({
  question,
  userAnswer = {},
  onChange,
}: {
  question: QuestionItem;
  userAnswer?: Record<string, string>;
  onChange: (val: Record<string, string>) => void;
}) => {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [draggedRight, setDraggedRight] = useState<string | null>(null);
  const pairs = question.pairs || [];

  const shuffledRightItems = useMemo(() => {
    const items = pairs.map(p => p.right);
    return [...items].sort((a, b) => (a.length % 3) - (b.length % 3) || a.localeCompare(b));
  }, [pairs]);

  const handleAssign = (leftId: string, rightText: string) => {
    const updated: Record<string, string> = { ...userAnswer };
    Object.keys(updated).forEach(k => {
      if (updated[k] === rightText) delete updated[k];
    });
    updated[leftId] = rightText;
    onChange(updated);
    setSelectedLeft(null);
  };

  const handleRemove = (leftId: string) => {
    const updated: Record<string, string> = { ...userAnswer };
    delete updated[leftId];
    onChange(updated);
  };

  const usedRightValues = Object.values(userAnswer);

  return (
    <div className="space-y-4">
      <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3 text-sm text-indigo-800 flex items-center gap-2">
        <Sparkles className="w-4 h-4 shrink-0 text-indigo-600" />
        <span><strong>วิธีตอบ:</strong> ลากคำตอบจากกล่องด้านล่างไปวางในช่องคู่ที่ตรงกัน หรือ <strong>คลิกเลือกข้อทางซ้ายแล้วคลิกคำตอบทางขวา</strong></span>
      </div>

      <div className="space-y-3">
        {pairs.map((pair, idx) => {
          const matchedValue = userAnswer[pair.id];
          const isSelected = selectedLeft === pair.id;

          return (
            <div
              key={pair.id}
              onClick={() => setSelectedLeft(isSelected ? null : pair.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedRight) {
                  handleAssign(pair.id, draggedRight);
                  setDraggedRight(null);
                }
              }}
              className={`grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3 rounded-xl border-2 transition-all cursor-pointer ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-50/50 shadow-sm'
                  : matchedValue
                  ? 'border-emerald-200 bg-emerald-50/30'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="md:col-span-5 flex items-center gap-2 font-medium text-slate-800">
                <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-xs flex items-center justify-center font-bold shrink-0">
                  {idx + 1}
                </span>
                <span>{pair.left}</span>
              </div>

              <div className="hidden md:flex md:col-span-1 justify-center text-slate-400">
                <ArrowRight className="w-5 h-5" />
              </div>

              <div className="md:col-span-6">
                {matchedValue ? (
                  <div className="flex items-center justify-between gap-2 bg-emerald-600 text-white px-3.5 py-2.5 rounded-lg text-sm font-medium shadow-sm">
                    <span>{matchedValue}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemove(pair.id);
                      }}
                      className="p-1 hover:bg-emerald-700 rounded text-emerald-100 hover:text-white"
                      title="ยกเลิกการจับคู่"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className={`border-2 border-dashed rounded-lg px-3.5 py-2.5 text-sm text-center transition-colors ${
                    isSelected ? 'border-indigo-400 text-indigo-600 bg-white font-medium' : 'border-slate-300 text-slate-400'
                  }`}>
                    {isSelected ? 'คลิกเลือกคำตอบด้านล่างได้เลย' : 'วางคำตอบที่นี่'}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-slate-200">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
          ตัวเลือกคำตอบ (ลากวาง หรือ คลิกเลือก):
        </p>
        <div className="flex flex-wrap gap-2.5">
          {shuffledRightItems.map((itemText, idx) => {
            const isUsed = usedRightValues.includes(itemText);
            return (
              <div
                key={idx}
                draggable={!isUsed}
                onDragStart={() => setDraggedRight(itemText)}
                onDragEnd={() => setDraggedRight(null)}
                onClick={() => {
                  if (isUsed) return;
                  if (selectedLeft) {
                    handleAssign(selectedLeft, itemText);
                  } else {
                    const firstEmpty = pairs.find(p => !userAnswer[p.id]);
                    if (firstEmpty) handleAssign(firstEmpty.id, itemText);
                  }
                }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all select-none ${
                  isUsed
                    ? 'bg-slate-100 text-slate-400 border-slate-200 opacity-50 cursor-not-allowed line-through'
                    : 'bg-white text-slate-800 border-slate-300 shadow-sm hover:border-indigo-500 hover:text-indigo-700 hover:shadow cursor-grab active:cursor-grabbing'
                }`}
              >
                <GripVertical className="w-4 h-4 text-slate-400" />
                <span>{itemText}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const DropdownQuestionView = ({
  question,
  userAnswer = {},
  onChange,
}: {
  question: QuestionItem;
  userAnswer?: Record<string, string>;
  onChange: (val: Record<string, string>) => void;
}) => {
  const parts = (question.template || '').split(/(\[blank\d+\])/g);
  const blanks = question.blanks || [];

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 md:p-6 leading-loose text-base md:text-lg text-slate-800">
      {parts.map((part, idx) => {
        const match = part.match(/^\[(blank\d+)\]$/);
        if (match) {
          const blankId = match[1];
          const blankObj = blanks.find(b => b.id === blankId);
          if (!blankObj) return null;

          const currentVal = userAnswer[blankId] || '';

          return (
            <span key={idx} className="inline-block mx-1.5 my-1 align-middle">
              <select
                value={currentVal}
                onChange={(e) => onChange({ ...userAnswer, [blankId]: e.target.value })}
                className={`px-3 py-1.5 rounded-xl border-2 text-sm md:text-base font-semibold transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  currentVal
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-800'
                    : 'bg-white border-slate-300 text-slate-600 hover:border-indigo-400'
                }`}
              >
                <option value="">-- เลือกคำตอบ --</option>
                {blankObj.options.map((opt, oIdx) => (
                  <option key={oIdx} value={opt}>{opt}</option>
                ))}
              </select>
            </span>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </div>
  );
};

// ==========================================
// 4. MAIN APPLICATION COMPONENT
// ==========================================

const STORAGE_KEYS = {
  EXAM_SETS: 'onet_m3_exam_sets_v2',
  STUDENTS: 'onet_m3_students_v2',
  QUESTIONS: 'onet_m3_questions_v2',
  RESULTS: 'onet_m3_results_v2',
  INITIALIZED: 'onet_m3_initialized_v3',
};

function isLocalDbInitialized(): boolean {
  try {
    return (
      localStorage.getItem(STORAGE_KEYS.INITIALIZED) === '1' ||
      localStorage.getItem(STORAGE_KEYS.EXAM_SETS) !== null ||
      localStorage.getItem(STORAGE_KEYS.STUDENTS) !== null ||
      localStorage.getItem(STORAGE_KEYS.QUESTIONS) !== null ||
      localStorage.getItem(STORAGE_KEYS.RESULTS) !== null
    );
  } catch {
    return false;
  }
}

export function ONETPrepSystem() {
  // Persistent States (LocalStorage — preserves empty [] once initialized or cleared)
  const [examSets, setExamSets] = useState<ExamSetItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EXAM_SETS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return isLocalDbInitialized() ? [] : INITIAL_EXAM_SETS;
    } catch {
      return isLocalDbInitialized() ? [] : INITIAL_EXAM_SETS;
    }
  });

  const [students, setStudents] = useState<StudentItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.STUDENTS);
      if (saved !== null) {
        const parsed: StudentItem[] = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return isLocalDbInitialized() ? [] : INITIAL_STUDENTS;
    } catch {
      return isLocalDbInitialized() ? [] : INITIAL_STUDENTS;
    }
  });

  const [questions, setQuestions] = useState<QuestionItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.QUESTIONS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return isLocalDbInitialized() ? [] : INITIAL_QUESTIONS;
    } catch {
      return isLocalDbInitialized() ? [] : INITIAL_QUESTIONS;
    }
  });

  const [results, setResults] = useState<ExamResult[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.RESULTS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return isLocalDbInitialized() ? [] : INITIAL_RESULTS;
    } catch {
      return isLocalDbInitialized() ? [] : INITIAL_RESULTS;
    }
  });

  // Google Sheets (Apps Script Web App) Cloud Sync States
  const [gasUrl, setGasUrl] = useState<string>(() => getInitialGasWebAppUrl());
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
      localStorage.setItem(STORAGE_KEYS.EXAM_SETS, JSON.stringify(examSets));
    } catch {}
  }, [examSets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
    } catch {}
  }, [students]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
      localStorage.setItem(STORAGE_KEYS.QUESTIONS, JSON.stringify(questions));
    } catch {}
  }, [questions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
      localStorage.setItem(STORAGE_KEYS.RESULTS, JSON.stringify(results));
    } catch {}
  }, [results]);

  // Navigation & Auth States
  const [role, setRole] = useState<'student' | 'admin' | null>(null);
  const [currentStudent, setCurrentStudent] = useState<StudentItem | null>(null);
  const [studentView, setStudentView] = useState('dashboard'); // 'dashboard' | 'setup' | 'exam' | 'result' | 'blueprint'
  const [adminTab, setAdminTab] = useState('overview'); // 'overview' | 'questions' | 'blueprint_analysis' | 'students' | 'recommendations' | 'sheets_sync'

  // Login Modal / Selector States
  const [loginMode, setLoginMode] = useState('student');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [adminPin, setAdminPin] = useState('');
  const [loginError, setLoginError] = useState('');

  // Exam Session States
  const [selectedSubject, setSelectedSubject] = useState('math');
  const [examSourceMode, setExamSourceMode] = useState('all'); // 'all' | 'real_only' | 'pre_only' | 'specific_set'
  const [examFormatMode, setExamFormatMode] = useState<'mixed' | 'mc' | 'dropdown' | 'dnd' | 'onet68_special'>('mixed');
  const [mixDiverseFromSubject, setMixDiverseFromSubject] = useState(true);
  const [selectedExamSetId, setSelectedExamSetId] = useState('SET-REAL-2568');
  const [examQuestionCount, setExamQuestionCount] = useState(20);
  const [examQuestions, setExamQuestions] = useState<QuestionItem[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, any>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<number, boolean>>({});
  const [timeLeftSec, setTimeLeftSec] = useState(0);
  const [totalExamTimeSec, setTotalExamTimeSec] = useState(0);
  const [latestExamResult, setLatestExamResult] = useState<ExamResult | null>(null);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);

  // Admin Question & Exam Set Manager States
  const [adminSubjectFilter, setAdminSubjectFilter] = useState('all');
  const [adminSetFilter, setAdminSetFilter] = useState('all');
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [showExamSetModal, setShowExamSetModal] = useState(false);
  const [showBulkQuestionModal, setShowBulkQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionItem | null>(null);

  const [newSetForm, setNewSetForm] = useState({
    category: 'real_onet',
    year: '2568',
    title: '',
    description: ''
  });

  const [bulkQuestionText, setBulkQuestionText] = useState('');
  const [bulkQuestionSetId, setBulkQuestionSetId] = useState('SET-REAL-2568');
  const [bulkUploadedFileInfo, setBulkUploadedFileInfo] = useState<{
    name: string;
    rawText: string;
    parsed: JsonQuestionParseResult | null;
    error: string | null;
  } | null>(null);
  const [bulkRespectFileExamSet, setBulkRespectFileExamSet] = useState(true);
  const [bulkReplaceTargetSet, setBulkReplaceTargetSet] = useState(false);

  const [qForm, setQForm] = useState<{
    subject: string;
    examSetId: string;
    type: OnetQuestionType | string;
    standard: string;
    difficultyTarget: string;
    itemNumber?: number;
    maxScore?: number;
    question: string;
    options: string[];
    correctAnswer: number;
    pairs: QuestionPair[];
    template: string;
    blanks: QuestionBlank[];
    numericAnswer: string;
    numericTolerance: number;
    trueFalseItems: TrueFalseSubItem[];
    orderItems: string[];
    complexOptions: ComplexMcOption[];
    essayParts: EssayPartSpec[];
    explanation: string;
  }>({
    subject: 'math',
    examSetId: 'SET-REAL-2568',
    type: 'mc',
    standard: 'ค 1.1 ม.3/1 (เลขยกกำลัง)',
    difficultyTarget: 'ปานกลาง',
    maxScore: 1,
    question: '',
    options: ['', '', '', ''],
    correctAnswer: 0,
    pairs: [
      { id: 'p1', left: '', right: '' },
      { id: 'p2', left: '', right: '' },
      { id: 'p3', left: '', right: '' },
      { id: 'p4', left: '', right: '' },
    ],
    template: 'ตัวอย่างประโยค [blank1] และ [blank2]',
    blanks: [
      { id: 'blank1', options: ['', '', ''], correct: '' },
      { id: 'blank2', options: ['', '', ''], correct: '' },
    ],
    numericAnswer: '',
    numericTolerance: 0,
    trueFalseItems: [
      { id: 'tf1', statement: '', correct: true },
      { id: 'tf2', statement: '', correct: false },
    ],
    orderItems: ['', '', '', ''],
    complexOptions: [
      { id: 'c1', text: '', isCorrect: true },
      { id: 'c2', text: '', isCorrect: true },
      { id: 'c3', text: '', isCorrect: false },
      { id: 'c4', text: '', isCorrect: false },
    ],
    essayParts: createDefaultEssayParts(),
    explanation: ''
  });

  // Admin Student Roster Manager States
  const [adminStudentSearch, setAdminStudentSearch] = useState('');
  const [adminClassroomFilter, setAdminClassroomFilter] = useState('all');
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [showBulkStudentModal, setShowBulkStudentModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showA4Preview, setShowA4Preview] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentItem | null>(null);
  const [studentForm, setStudentForm] = useState({
    studentCode: '',
    name: '',
    classroom: 'ม.3/1',
    number: 1
  });
  const [bulkStudentText, setBulkStudentText] = useState('');

  // Admin Blueprint Analysis Filter
  const [blueprintSubjectFilter, setBlueprintSubjectFilter] = useState('math');
  const [blueprintCategoryFilter, setBlueprintCategoryFilter] = useState('all'); // 'all' | 'real_onet' | 'pre_onet'

  // Notification Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Helper to resolve exam set object
  const getExamSetObj = (setId?: string): ExamSetItem => examSets.find(s => s.id === setId) || {
    id: setId || 'SET-BANK',
    category: 'blueprint_bank',
    year: '2568',
    title: 'คลังข้อสอบรวมตามตัวชี้วัด'
  };

  // ==========================================
  // 5. EXAM TIMER & SUBMISSION LOGIC
  // ==========================================

  useEffect(() => {
    if (role !== 'student' || studentView !== 'exam') return;
    if (timeLeftSec <= 0) {
      handleFinishExam();
      return;
    }
    const timer = setInterval(() => {
      setTimeLeftSec(prev => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [role, studentView, timeLeftSec]);

  const activeSelectedSetObj = getExamSetObj(selectedExamSetId);
  const isSpecificRealSet =
    examSourceMode === 'specific_set' && activeSelectedSetObj.category === 'real_onet';
  const isRealExamLockedMode = examSourceMode === 'real_only' || isSpecificRealSet;
  const lockedRealYear = isSpecificRealSet
    ? (['2566', '2567', '2568'].includes(String(activeSelectedSetObj.year).trim())
        ? String(activeSelectedSetObj.year).trim()
        : '2568')
    : '2568';
  const lockedRealSpec = isRealExamLockedMode
    ? getOnetOfficialSpecForYear(lockedRealYear, selectedSubject)
    : null;

  useEffect(() => {
    if (isRealExamLockedMode && lockedRealSpec) {
      setExamQuestionCount(lockedRealSpec.totalQuestions);
    }
  }, [isRealExamLockedMode, lockedRealSpec?.totalQuestions]);

  // กรองคลังข้อสอบตามเงื่อนไขที่นักเรียนเลือก (แหล่งข้อสอบ + รูปแบบข้อสอบ)
  const basePoolBySource = useMemo(() => {
    return questions.filter(q => {
      if (q.subject !== selectedSubject) return false;
      const setObj = getExamSetObj(q.examSetId);
      if (examSourceMode === 'real_only') return setObj.category === 'real_onet';
      if (examSourceMode === 'pre_only') return setObj.category === 'pre_onet';
      if (examSourceMode === 'specific_set') return q.examSetId === selectedExamSetId;
      return true;
    });
  }, [questions, selectedSubject, examSourceMode, selectedExamSetId, examSets]);

  const subjectInteractiveExtras = useMemo(() => {
    const existingIds = new Set(basePoolBySource.map(q => q.id));
    return questions.filter(
      q =>
        q.subject === selectedSubject &&
        (q.type === 'dnd' || q.type === 'dropdown') &&
        !existingIds.has(q.id)
    );
  }, [questions, selectedSubject, basePoolBySource]);

  const effectivePoolForFormat = useMemo(() => {
    let pool = [...basePoolBySource];
    if (
      examFormatMode === 'mixed' &&
      mixDiverseFromSubject &&
      pool.length > 0 &&
      !isRealExamLockedMode &&
      (!pool.some(q => q.type === 'dnd') || !pool.some(q => q.type === 'dropdown'))
    ) {
      pool = [...pool, ...subjectInteractiveExtras];
    } else if (examFormatMode === 'onet68_special') {
      const specialTypes = new Set(['numeric', 'true_false', 'ordering', 'complex_mc', 'subjective_essay']);
      const strictTyped = pool.filter(q => specialTypes.has(q.type));
      if (strictTyped.length > 0) {
        pool = strictTyped;
      } else if (mixDiverseFromSubject && !isRealExamLockedMode) {
        pool = questions.filter(q => q.subject === selectedSubject && specialTypes.has(q.type));
      } else {
        pool = [];
      }
    } else if (examFormatMode !== 'mixed') {
      const strictTyped = pool.filter(q => q.type === examFormatMode);
      if (strictTyped.length > 0) {
        pool = strictTyped;
      } else if (mixDiverseFromSubject && !isRealExamLockedMode) {
        pool = questions.filter(q => q.subject === selectedSubject && q.type === examFormatMode);
      } else {
        pool = [];
      }
    }
    return pool;
  }, [basePoolBySource, examFormatMode, mixDiverseFromSubject, subjectInteractiveExtras, questions, selectedSubject, isRealExamLockedMode]);

  const availablePoolForSetup = effectivePoolForFormat;

  const formatCountsInPool = useMemo(() => {
    return {
      mc: availablePoolForSetup.filter(q => q.type === 'mc').length,
      dropdown: availablePoolForSetup.filter(q => q.type === 'dropdown').length,
      dnd: availablePoolForSetup.filter(q => q.type === 'dnd').length,
      numeric: availablePoolForSetup.filter(q => q.type === 'numeric').length,
      true_false: availablePoolForSetup.filter(q => q.type === 'true_false').length,
      ordering: availablePoolForSetup.filter(q => q.type === 'ordering').length,
      complex_mc: availablePoolForSetup.filter(q => q.type === 'complex_mc').length,
      subjective_essay: availablePoolForSetup.filter(q => q.type === 'subjective_essay').length,
    };
  }, [availablePoolForSetup]);

  const startExamSession = () => {
    if (availablePoolForSetup.length === 0) {
      showToast('ไม่พบข้อสอบในรูปแบบหรือชุดที่เลือก กรุณาเปลี่ยนตัวกรอง');
      return;
    }

    const targetCount =
      isRealExamLockedMode && lockedRealSpec
        ? lockedRealSpec.totalQuestions
        : Math.max(20, examQuestionCount);
    const builtQuestions: QuestionItem[] = [];

    if (examFormatMode === 'mixed' && isRealExamLockedMode) {
      // โหมดข้อสอบจริง: ยึดจำนวนข้อและรูปแบบเฉพาะของปีนั้นอย่างครบถ้วน
      const nonEssayNonMc = availablePoolForSetup.filter(
        (q) => q.type !== 'mc' && q.type !== 'subjective_essay'
      );
      const essayItems = availablePoolForSetup.filter((q) => q.type === 'subjective_essay');
      const mcItems = availablePoolForSetup.filter((q) => q.type === 'mc');

      const specialSlots = nonEssayNonMc.length + essayItems.length;
      const mcNeeded = Math.max(0, targetCount - specialSlots);
      const pickedMc = [...mcItems].sort(() => Math.random() - 0.5).slice(0, mcNeeded);

      const ordered = [
        ...pickedMc,
        ...nonEssayNonMc,
        ...essayItems,
      ].slice(0, targetCount);

      ordered.forEach((item, idx) => {
        builtQuestions.push({
          ...item,
          instanceId: `${item.id}_${idx}`,
        });
      });
    } else if (examFormatMode === 'mixed') {
      const mcPool = availablePoolForSetup.filter(q => q.type === 'mc');
      const specialNonMcTypes: OnetQuestionType[] = [
        'numeric',
        'true_false',
        'ordering',
        'complex_mc',
        'subjective_essay',
        'dropdown',
        'dnd',
      ];
      const activeSpecialBuckets = specialNonMcTypes
        .map((t) => ({ type: t, pool: availablePoolForSetup.filter((q) => q.type === t) }))
        .filter((b) => b.pool.length > 0);

      if (activeSpecialBuckets.length > 0 && mcPool.length > 0) {
        const quotas: Array<{ type: string; pool: QuestionItem[]; count: number }> = [];
        let remaining = targetCount;
        const maxPerSpecial = Math.max(1, Math.min(3, Math.floor((targetCount * 0.4) / activeSpecialBuckets.length)));

        for (const bucket of activeSpecialBuckets) {
          if (remaining <= 0) break;
          const cnt = Math.min(bucket.pool.length, maxPerSpecial, remaining);
          quotas.push({ type: bucket.type, pool: bucket.pool, count: cnt });
          remaining -= cnt;
        }
        if (remaining > 0) {
          quotas.unshift({ type: 'mc', pool: mcPool, count: remaining });
        }

        const rawList: QuestionItem[] = [];
        for (const bucket of quotas) {
          let added = 0;
          while (added < bucket.count) {
            const shuffledBucket = [...bucket.pool].sort(() => Math.random() - 0.5);
            for (const item of shuffledBucket) {
              if (added < bucket.count) {
                rawList.push(item);
                added++;
              }
            }
          }
        }
        const essays = rawList.filter((q) => q.type === 'subjective_essay');
        const others = rawList.filter((q) => q.type !== 'subjective_essay').sort(() => Math.random() - 0.5);
        [...others, ...essays].forEach((item, idx) => {
          builtQuestions.push({
            ...item,
            instanceId: `${item.id}_${idx}`,
          });
        });
      }
    }

    while (builtQuestions.length < targetCount) {
      const shuffled = [...availablePoolForSetup].sort(() => Math.random() - 0.5);
      for (const item of shuffled) {
        if (builtQuestions.length < targetCount) {
          builtQuestions.push({
            ...item,
            instanceId: `${item.id}_${builtQuestions.length}`
          });
        }
      }
    }

    const totalSec = targetCount * 90;
    setExamQuestions(builtQuestions);
    setCurrentQIndex(0);
    setUserAnswers({});
    setFlaggedQuestions({});
    setTotalExamTimeSec(totalSec);
    setTimeLeftSec(totalSec);
    setShowSubmitConfirm(false);
    setStudentView('exam');
  };

  const handleFinishExam = () => {
    if (!currentStudent) return;
    let earnedTotal = 0;
    let maxTotal = 0;
    const details: ExamResultDetail[] = examQuestions.map((q, idx) => {
      const ans = userAnswers[idx];
      const evalRes = evaluateQuestionAnswer(q, ans);
      earnedTotal += evalRes.earnedPoints;
      maxTotal += evalRes.maxPoints;
      return {
        questionId: q.id,
        instanceId: q.instanceId,
        isCorrect: evalRes.isCorrect,
        earnedPoints: evalRes.earnedPoints,
        maxPoints: evalRes.maxPoints,
        userAnswer: ans
      };
    });

    const timeSpent = Math.max(1, totalExamTimeSec - timeLeftSec);
    const totalScoreBase = Math.max(1, maxTotal);
    const percentage = Number(((earnedTotal / totalScoreBase) * 100).toFixed(1));

    const newResult: ExamResult = {
      id: `RES-${Date.now()}`,
      studentId: currentStudent.id,
      subject: selectedSubject,
      examSetId: examSourceMode === 'specific_set' ? selectedExamSetId : examSourceMode,
      date: new Date().toISOString(),
      score: earnedTotal,
      total: totalScoreBase,
      percentage,
      timeSpentSec: timeSpent,
      details,
      examSnapshot: examQuestions
    };

    setResults(prev => [...prev, newResult]);
    setLatestExamResult(newResult);
    setShowSubmitConfirm(false);
    setStudentView('result');
    if (gasUrl) {
      appendResultToGoogleSheets(gasUrl, newResult)
        .then((res) => {
          setLastSyncedAt(res.updatedAt || new Date().toISOString());
          setSyncError(null);
          showToast('บันทึกผลการสอบลง Google Sheets เรียบร้อยแล้ว!');
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : 'ไม่สามารถส่งผลสอบขึ้น Google Sheets ได้';
          setSyncError(msg);
          showToast('บันทึกผลในเครื่องแล้ว แต่ส่งขึ้น Google Sheets ไม่สำเร็จ');
        });
    } else {
      showToast('บันทึกผลการสอบเรียบร้อยแล้ว!');
    }
  };

  // ==========================================
  // 6. ANALYTICS COMPUTATIONS (BLUEPRINT & ITEM)
  // ==========================================

  // วิเคราะห์ความยากง่ายรายข้อ (Item Analysis)
  const itemAnalysisData = useMemo(() => {
    return questions.map(q => {
      let attempts = 0;
      let correctCount = 0;

      results.forEach(res => {
        res.details?.forEach(d => {
          if (d.questionId === q.id) {
            attempts++;
            if (d.isCorrect) correctCount++;
          }
        });
      });

      const pValue = attempts > 0 ? Number((correctCount / attempts).toFixed(2)) : null;
      let statusLabel = 'ยังไม่มีข้อมูลสอบ';
      let statusColor = 'bg-slate-100 text-slate-600';

      if (pValue !== null) {
        if (pValue < 0.20) {
          statusLabel = 'ยากเกินไป (ควรปรับปรุง)';
          statusColor = 'bg-rose-100 text-rose-700 border-rose-200';
        } else if (pValue <= 0.80) {
          statusLabel = 'เหมาะสม (มาตรฐาน O-NET)';
          statusColor = 'bg-emerald-100 text-emerald-700 border-emerald-200';
        } else {
          statusLabel = 'ง่ายเกินไป';
          statusColor = 'bg-amber-100 text-amber-700 border-amber-200';
        }
      }

      return {
        ...q,
        attempts,
        correctCount,
        pValue,
        percentCorrect: pValue !== null ? Math.round(pValue * 100) : 0,
        statusLabel,
        statusColor
      };
    });
  }, [questions, results]);

  // วิเคราะห์เชิงลึกตาม O-NET Test Blueprint (เปรียบเทียบสัดส่วนข้อสอบจริงในคลัง + ผลคะแนนแยก Real vs Pre O-NET)
  const blueprintCoverageAnalysis = useMemo(() => {
    const subjectStandards = BLUEPRINT_STANDARDS_MATRIX.filter(b => b.subject === blueprintSubjectFilter);
    const subjectQuestions = questions.filter(q => {
      if (q.subject !== blueprintSubjectFilter) return false;
      if (blueprintCategoryFilter === 'all') return true;
      return getExamSetObj(q.examSetId).category === blueprintCategoryFilter;
    });
    const totalSubQ = subjectQuestions.length;

    return subjectStandards.map(bp => {
      // จับคู่ข้อสอบที่ตรงกับรหัสมาตรฐาน (เช่น ค 1.1 ม.3/1)
      const stdPrefix = bp.standard.split('(')[0].trim();
      const matchedQs = subjectQuestions.filter(q =>
        q.standard.includes(stdPrefix) || bp.standard.includes(q.standard.split('(')[0].trim())
      );

      const realOnetCount = matchedQs.filter(q => getExamSetObj(q.examSetId).category === 'real_onet').length;
      const preOnetCount = matchedQs.filter(q => getExamSetObj(q.examSetId).category === 'pre_onet').length;

      // คำนวณอัตราการตอบถูกของนักเรียนในมาตรฐานนี้
      let attempts = 0;
      let correct = 0;
      const matchedIds = new Set(matchedQs.map(q => q.id));

      results.forEach(res => {
        if (res.subject !== blueprintSubjectFilter) return;
        res.details?.forEach(d => {
          if (matchedIds.has(d.questionId)) {
            attempts++;
            if (d.isCorrect) correct++;
          }
        });
      });

      const actualWeightPercent = totalSubQ > 0 ? Math.round((matchedQs.length / totalSubQ) * 100) : 0;
      const accuracyPercent = attempts > 0 ? Math.round((correct / attempts) * 100) : null;

      return {
        ...bp,
        totalQuestionsInDb: matchedQs.length,
        realOnetCount,
        preOnetCount,
        actualWeightPercent,
        weightDiff: actualWeightPercent - bp.targetWeightPercent,
        attempts,
        accuracyPercent
      };
    });
  }, [blueprintSubjectFilter, blueprintCategoryFilter, questions, results, examSets]);

  // ข้อเสนอแนะอัตโนมัติสำหรับครูผู้สอน
  const teacherRecommendations = useMemo(() => {
    const standardMap: Record<string, {
      subject: string;
      standard: string;
      total: number;
      correct: number;
      realTotal: number;
      realCorrect: number;
      preTotal: number;
      preCorrect: number;
    }> = {};
    results.forEach(res => {
      res.details?.forEach(d => {
        const q = questions.find(item => item.id === d.questionId);
        if (!q) return;
        const setObj = getExamSetObj(q.examSetId);
        const key = `${q.subject}::${q.standard}`;
        if (!standardMap[key]) {
          standardMap[key] = {
            subject: q.subject,
            standard: q.standard,
            total: 0,
            correct: 0,
            realTotal: 0,
            realCorrect: 0,
            preTotal: 0,
            preCorrect: 0
          };
        }
        standardMap[key].total++;
        if (d.isCorrect) standardMap[key].correct++;

        if (setObj.category === 'real_onet') {
          standardMap[key].realTotal++;
          if (d.isCorrect) standardMap[key].realCorrect++;
        } else if (setObj.category === 'pre_onet') {
          standardMap[key].preTotal++;
          if (d.isCorrect) standardMap[key].preCorrect++;
        }
      });
    });

    return Object.values(standardMap)
      .map(item => ({
        ...item,
        accuracy: Math.round((item.correct / item.total) * 100),
        realAccuracy: item.realTotal > 0 ? Math.round((item.realCorrect / item.realTotal) * 100) : null,
        preAccuracy: item.preTotal > 0 ? Math.round((item.preCorrect / item.preTotal) * 100) : null,
      }))
      .sort((a, b) => a.accuracy - b.accuracy);
  }, [results, questions, examSets]);

  // ==========================================
  // 7. BULK IMPORT & TEMPLATE HANDLERS (ADMIN)
  // ==========================================

  const downloadStudentTemplateCSV = () => {
    const csv = '\uFEFFรหัสนักเรียน,คำนำหน้า-ชื่อ-นามสกุล,ชั้นเรียน,เลขที่\n66401,เด็กชายอนันต์ วงศ์ใหญ่,ม.3/1,1\n66402,เด็กหญิงกมลวรรณ ใจงาม,ม.3/1,2\n66403,เด็กชายธีรภัทร สุขสันต์,ม.3/2,1';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Template_รายชื่อนักเรียน_ม3.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleBulkImportStudents = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkStudentText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    const imported: StudentItem[] = [];
    lines.forEach((line, idx) => {
      // ข้ามบรรทัดหัวตาราง
      if (idx === 0 && (line.includes('รหัสนักเรียน') || line.includes('ชื่อ'))) return;
      const cols = line.split(/[,\t]+/).map(c => c.trim());
      if (cols.length >= 2) {
        imported.push({
          id: `STU-${Date.now()}-${idx}`,
          studentCode: cols[0] || `66${500 + idx}`,
          name: cols[1],
          classroom: cols[2] || 'ม.3/1',
          number: parseInt(cols[3], 10) || (idx + 1)
        });
      }
    });

    if (imported.length === 0) {
      showToast('รูปแบบข้อมูลไม่ถูกต้อง กรุณาตรวจสอบตัวอย่าง');
      return;
    }

    const nextStudents = [...students, ...imported];
    setStudents(nextStudents);
    void pushSnapshotToSheets({ students: nextStudents });
    setBulkStudentText('');
    setShowBulkStudentModal(false);
    showToast(`นำเข้ารายชื่อนักเรียนสำเร็จ ${imported.length} คน`);
  };

  const handleStudentFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      setBulkStudentText(String(evt.target?.result || ''));
    };
    reader.readAsText(file, 'UTF-8');
  };

  const downloadQuestionTemplateCSV = () => {
    const header = 'รหัสวิชา(math/sci/thai/eng),มาตรฐานตัวชี้วัด,คำถาม,ตัวเลือก1,ตัวเลือก2,ตัวเลือก3,ตัวเลือก4,ข้อที่ถูก(1-4),คำอธิบายเฉลย';
    const sample1 = 'math,ค 1.1 ม.3/1 (เลขยกกำลัง),ค่าของ 3² × 3³ ÷ 3⁴ เท่ากับเท่าใด,1,3,9,27,2,3^(2+3-4) = 3^1 = 3';
    const sample2 = 'sci,ว 2.3 ม.3/8 (พลังงานไฟฟ้า),หน่วยของกำลังไฟฟ้าในระบบ SI คือข้อใด,จูล,วัตต์,โวลต์,แอมแปร์,2,กำลังไฟฟ้ามีหน่วยเป็นวัตต์ (Watt)';
    const csv = '\uFEFF' + [header, sample1, sample2].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Template_นำเข้าข้อสอบ_ONET.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadQuestionTemplateJSON = () => {
    const samplePool = [
      questions.find((q) => q.subject === 'thai' && q.type === 'mc'),
      questions.find((q) => q.subject === 'thai' && q.type === 'subjective_essay'),
      questions.find((q) => q.subject === 'math' && q.type === 'mc'),
      questions.find((q) => q.subject === 'math' && q.type === 'numeric'),
      questions.find((q) => q.subject === 'math' && q.type === 'true_false'),
      questions.find((q) => q.subject === 'sci' && q.type === 'ordering'),
      questions.find((q) => q.subject === 'sci' && q.type === 'complex_mc'),
      questions.find((q) => q.subject === 'eng' && q.type === 'ordering'),
    ].filter((q): q is QuestionItem => Boolean(q));

    const jsonText = buildOnet2568JsonTemplate(samplePool as OnetQuestionData[]);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Template_ข้อสอบ_ONET68_ทุกรูปแบบ.json');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadQuestionsAsJSON = (targetSetId: string) => {
    const targetQuestions =
      targetSetId === 'all'
        ? questions
        : questions.filter((q) => q.examSetId === targetSetId);
    const payload = {
      exportedAt: new Date().toISOString(),
      totalQuestions: targetQuestions.length,
      examSets:
        targetSetId === 'all'
          ? examSets
          : examSets.filter((s) => s.id === targetSetId),
      questions: targetQuestions,
    };
    const jsonText = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `ONET_Questions_${targetSetId}_${new Date().toISOString().slice(0, 10)}.json`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`ส่งออกข้อสอบ ${targetQuestions.length} ข้อ เป็นไฟล์ .JSON เรียบร้อยแล้ว`);
  };

  const handleBulkImportQuestions = (e: React.FormEvent) => {
    e.preventDefault();
    const sourceText = (bulkUploadedFileInfo?.rawText || bulkQuestionText).trim();
    if (!sourceText) {
      showToast('กรุณาเลือกไฟล์ .JSON / .CSV หรือวางข้อมูลข้อสอบก่อนยืนยัน');
      return;
    }

    const cleanedStart = sourceText.replace(/^\uFEFF/, '').trim();
    const looksLikeJson =
      cleanedStart.startsWith('[') ||
      cleanedStart.startsWith('{') ||
      cleanedStart.startsWith('```') ||
      Boolean(bulkUploadedFileInfo?.name.toLowerCase().endsWith('.json'));

    if (looksLikeJson) {
      try {
        const parsedResult = parseJsonQuestionsImport(sourceText, {
          defaultExamSetId: bulkQuestionSetId,
          respectItemExamSetId: bulkRespectFileExamSet,
          existingExamSets: examSets,
        });

        if (parsedResult.questions.length === 0) {
          showToast('ไม่พบรายการข้อสอบในไฟล์ JSON นี้ กรุณาตรวจสอบโครงสร้างไฟล์');
          return;
        }

        let nextExamSets = examSets;
        if (parsedResult.examSets.length > 0) {
          const existingSetIds = new Set(examSets.map((s) => s.id));
          const newSets = parsedResult.examSets.filter((s) => !existingSetIds.has(s.id));
          if (newSets.length > 0) {
            nextExamSets = [...examSets, ...newSets];
            setExamSets(nextExamSets);
          }
        }

        const importedItems = parsedResult.questions as QuestionItem[];
        const importedSetIds = new Set(importedItems.map((q) => q.examSetId));
        const baseQuestions = bulkReplaceTargetSet
          ? questions.filter((q) => !importedSetIds.has(q.examSetId))
          : questions;
        const nextQuestions = [...baseQuestions, ...importedItems];

        setQuestions(nextQuestions);
        void pushSnapshotToSheets({ examSets: nextExamSets, questions: nextQuestions });
        setBulkQuestionText('');
        setBulkUploadedFileInfo(null);
        setShowBulkQuestionModal(false);

        const skipNote =
          parsedResult.skippedCount > 0
            ? ` (ข้ามรายการที่ไม่มีโจทย์ ${parsedResult.skippedCount} รายการ)`
            : '';
        showToast(
          `นำเข้าข้อสอบ JSON ครบทั้งหมด ${importedItems.length} ข้อแล้ว${skipNote}`
        );
        return;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายปีกกาและลูกน้ำ';
        showToast(msg);
        return;
      }
    }

    // ประมวลผล CSV
    const lines = sourceText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const imported: QuestionItem[] = [];
    lines.forEach((line, idx) => {
      if (idx === 0 && (line.includes('รหัสวิชา') || line.includes('คำถาม'))) return;
      const cols = line.split(',').map(c => c.trim());
      if (cols.length >= 8) {
        const subId = ['math', 'sci', 'thai', 'eng'].includes(cols[0].toLowerCase()) ? cols[0].toLowerCase() : 'math';
        const correctIdx = Math.max(0, Math.min(3, (parseInt(cols[7], 10) || 1) - 1));
        imported.push({
          id: `Q-CSV-${Date.now()}-${idx}`,
          subject: subId,
          examSetId: bulkQuestionSetId,
          type: 'mc',
          standard: cols[1] || 'มาตรฐาน O-NET ม.3',
          difficultyTarget: 'ปานกลาง',
          question: cols[2],
          options: [cols[3], cols[4], cols[5], cols[6]],
          correctAnswer: correctIdx,
          explanation: cols[8] || 'ตรวจสอบคำตอบตามมาตรฐานตัวชี้วัด'
        });
      }
    });

    if (imported.length === 0) {
      showToast('ไม่สามารถอ่านข้อมูลข้อสอบได้ กรุณาใช้รูปแบบตามไฟล์แม่แบบ CSV หรือ JSON');
      return;
    }

    const baseQuestions = bulkReplaceTargetSet
      ? questions.filter((q) => q.examSetId !== bulkQuestionSetId)
      : questions;
    const nextQuestions = [...baseQuestions, ...imported];
    setQuestions(nextQuestions);
    void pushSnapshotToSheets({ questions: nextQuestions });
    setBulkQuestionText('');
    setBulkUploadedFileInfo(null);
    setShowBulkQuestionModal(false);
    showToast(`อัปโหลดข้อสอบเข้าฐานข้อมูลสำเร็จ ${imported.length} ข้อ`);
  };

  const handleQuestionFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const inputEl = e.target;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const rawText = String(evt.target?.result || '');
      const isJsonFile =
        file.name.toLowerCase().endsWith('.json') ||
        rawText.replace(/^\uFEFF/, '').trim().startsWith('[') ||
        rawText.replace(/^\uFEFF/, '').trim().startsWith('{');

      if (isJsonFile) {
        try {
          const parsed = parseJsonQuestionsImport(rawText, {
            defaultExamSetId: bulkQuestionSetId,
            respectItemExamSetId: bulkRespectFileExamSet,
            existingExamSets: examSets,
          });
          setBulkUploadedFileInfo({
            name: file.name,
            rawText,
            parsed,
            error: null,
          });
          // Avoid freezing the textarea when uploading large JSON banks (> 25KB)
          setBulkQuestionText(rawText.length <= 25000 ? rawText : '');
        } catch (err) {
          const errMsg =
            err instanceof Error ? err.message : 'ไม่สามารถอ่านโครงสร้าง JSON ในไฟล์นี้ได้';
          setBulkUploadedFileInfo({
            name: file.name,
            rawText,
            parsed: null,
            error: errMsg,
          });
          setBulkQuestionText(rawText.length <= 25000 ? rawText : '');
        }
      } else {
        setBulkUploadedFileInfo(null);
        setBulkQuestionText(rawText);
      }
      inputEl.value = '';
    };
    reader.readAsText(file, 'UTF-8');
  };

  const pullFromGoogleSheets = async (
    targetUrl: string = gasUrl,
    options?: { silent?: boolean }
  ) => {
    if (!targetUrl) return;
    setIsSyncingSheets(true);
    setSyncError(null);
    try {
      const data = await loadFromGoogleSheets(targetUrl);
      if (data.initialized) {
        localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
        setExamSets(data.examSets as ExamSetItem[]);
        setStudents(data.students as StudentItem[]);
        setQuestions(data.questions as QuestionItem[]);
        setResults(data.results as ExamResult[]);
        if (!options?.silent) {
          showToast('ดึงข้อมูลล่าสุดจาก Google Sheets เรียบร้อยแล้ว');
        }
      } else if (!options?.silent) {
        showToast('เชื่อมต่อ Google Sheets สำเร็จ (ชีตยังว่าง — กด "ส่งข้อมูลในเครื่องขึ้น Sheets" เพื่อเริ่มต้น)');
      }
      setLastSyncedAt(data.updatedAt || new Date().toISOString());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจาก Google Sheets ได้';
      setSyncError(msg);
      if (!options?.silent) {
        showToast(msg);
      }
    } finally {
      setIsSyncingSheets(false);
    }
  };

  const pushSnapshotToSheets = async (
    override?: Partial<SyncDatabasePayload>,
    targetUrl: string = gasUrl,
    notifySuccess?: string
  ) => {
    if (!targetUrl) return;
    setIsSyncingSheets(true);
    setSyncError(null);
    try {
      const payload: SyncDatabasePayload = {
        examSets: override?.examSets ?? examSets,
        students: override?.students ?? students,
        questions: override?.questions ?? questions,
        results: override?.results ?? results,
      };
      const res = await saveAllToGoogleSheets(targetUrl, payload);
      setLastSyncedAt(res.updatedAt || new Date().toISOString());
      if (notifySuccess) showToast(notifySuccess);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลขึ้น Google Sheets ได้';
      setSyncError(msg);
      showToast(`ซิงก์ Google Sheets ไม่สำเร็จ: ${msg}`);
    } finally {
      setIsSyncingSheets(false);
    }
  };

  useEffect(() => {
    if (gasUrl) {
      void pullFromGoogleSheets(gasUrl, { silent: true });
    }
  }, []);

  const handleClearAllEmpty = async () => {
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
    const emptyPayload: SyncDatabasePayload = {
      examSets: [],
      students: [],
      questions: [],
      results: [],
    };
    setExamSets([]);
    setStudents([]);
    setQuestions([]);
    setResults([]);
    setShowResetModal(false);
    if (gasUrl) {
      await pushSnapshotToSheets(
        emptyPayload,
        gasUrl,
        'ล้างข้อมูลทั้งระบบและ Google Sheets เป็น 0 รายการเรียบร้อยแล้ว (จะไม่คืนค่าตัวอย่างกลับมาอีก)'
      );
    } else {
      showToast('ล้างข้อมูลทั้งหมดเป็น 0 รายการเรียบร้อยแล้ว (จะไม่คืนค่าตัวอย่างกลับมาอีก)');
    }
  };

  const handleResetExamsOnly = async () => {
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
    setExamSets(INITIAL_EXAM_SETS);
    setQuestions(INITIAL_QUESTIONS);
    setShowResetModal(false);
    if (gasUrl) {
      await pushSnapshotToSheets(
        { examSets: INITIAL_EXAM_SETS, questions: INITIAL_QUESTIONS },
        gasUrl,
        'รีเซ็ตคลังข้อสอบเป็นค่าเริ่มต้นและซิงก์ขึ้น Google Sheets เรียบร้อยแล้ว'
      );
    } else {
      showToast('รีเซ็ตคลังข้อสอบและชุดข้อสอบเป็นค่าเริ่มต้นเรียบร้อยแล้ว');
    }
  };

  const handleResetAllData = async () => {
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
    setExamSets(INITIAL_EXAM_SETS);
    setStudents(INITIAL_STUDENTS);
    setQuestions(INITIAL_QUESTIONS);
    setResults(INITIAL_RESULTS);
    setShowResetModal(false);
    if (gasUrl) {
      await pushSnapshotToSheets(
        {
          examSets: INITIAL_EXAM_SETS,
          students: INITIAL_STUDENTS,
          questions: INITIAL_QUESTIONS,
          results: INITIAL_RESULTS,
        },
        gasUrl,
        'รีเซ็ตข้อมูลทั้งระบบกลับเป็นชุดตัวอย่างและซิงก์ขึ้น Google Sheets เรียบร้อยแล้ว'
      );
    } else {
      showToast('รีเซ็ตข้อมูลทั้งระบบกลับเป็นค่าเริ่มต้นเรียบร้อยแล้ว');
    }
  };

  const handleImportPdfQuestions = (
    examSetId: string,
    pdfQuestions: ParsedPdfQuestion[]
  ) => {
    if (pdfQuestions.length === 0) return;
    const formatted: QuestionItem[] = pdfQuestions.map((item, idx) => ({
      id: `Q-PDF-${Date.now()}-${idx}`,
      subject: item.subject,
      examSetId,
      type: 'mc',
      standard: item.standard,
      difficultyTarget: item.difficultyTarget || 'ปานกลาง',
      question: item.question,
      options: item.options,
      correctAnswer: item.correctAnswer,
      explanation: item.explanation,
    }));
    const nextQuestions = [...formatted, ...questions];
    setQuestions(nextQuestions);
    void pushSnapshotToSheets({ questions: nextQuestions });
    showToast(`นำเข้าข้อสอบจากไฟล์ PDF สำเร็จ ${formatted.length} ข้อ`);
  };

  const handleImportStudioQuestions = (
    examSetId: string,
    items: StudioQuestionItem[]
  ) => {
    if (items.length === 0) return;
    const formatted: QuestionItem[] = items.map((item, idx) => ({
      id: `Q-AI-${Date.now()}-${idx}`,
      subject: item.subject,
      examSetId,
      type: item.type,
      standard: item.standard,
      difficultyTarget: item.difficultyTarget || 'ปานกลาง',
      itemNumber: item.itemNumber,
      maxScore: item.maxScore,
      question: item.question,
      options: item.options,
      correctAnswer: item.correctAnswer,
      pairs: item.pairs,
      template: item.template,
      blanks: item.blanks,
      numericAnswer: item.numericAnswer,
      numericTolerance: item.numericTolerance,
      trueFalseItems: item.trueFalseItems,
      orderItems: item.orderItems,
      complexOptions: item.complexOptions,
      essayParts: item.essayParts,
      explanation: item.explanation,
    }));
    const nextQuestions = [...formatted, ...questions];
    setQuestions(nextQuestions);
    void pushSnapshotToSheets({ questions: nextQuestions });
    showToast(`นำเข้าข้อสอบเข้าคลังสำเร็จ ${formatted.length} ข้อ`);
  };

  // ==========================================
  // 8. LOGIN & ROLE SELECTION SCREEN
  // ==========================================

  const filteredStudents = students.filter(s =>
    s.name.includes(studentSearch) ||
    s.studentCode.includes(studentSearch) ||
    s.classroom.includes(studentSearch)
  );

  const selectedStudentPreview = students.find(s => s.id === selectedStudentId);

  if (!role) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex flex-col justify-center items-center p-4 sm:p-6">
        {toastMsg && (
          <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2 animate-bounce">
            <CheckCircle2 className="w-5 h-5" />
            <span className="font-medium text-sm">{toastMsg}</span>
          </div>
        )}

        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl shadow-2xl overflow-hidden">
          {/* Left Branding Panel */}
          <div className="lg:col-span-5 bg-gradient-to-br from-indigo-600 to-blue-700 p-8 text-white flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide mb-6">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>O-NET & PRE O-NET M.3</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight mb-3">
                ระบบเตรียมสอบ O-NET ชั้นมัธยมศึกษาปีที่ 3
              </h1>
              <p className="text-indigo-100 text-sm leading-relaxed mb-6">
                คลังข้อสอบจริง O-NET และ Pre O-NET ที่บริหารจัดการโดยครูผู้สอน พร้อมระบบวิเคราะห์ตามมาตรฐาน O-NET Test Blueprint
              </p>

              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3 bg-white/10 p-3 rounded-xl">
                  <Database className="w-5 h-5 text-amber-300 shrink-0" />
                  <span>เลือกฝึกทำข้อสอบจริง O-NET รายปี หรือ Pre O-NET จากฐานข้อมูล</span>
                </div>
                <div className="flex items-center gap-3 bg-white/10 p-3 rounded-xl">
                  <BarChart3 className="w-5 h-5 text-emerald-300 shrink-0" />
                  <span>วิเคราะห์ความครอบคลุมและค่าความยากง่ายตาม Test Blueprint</span>
                </div>
              </div>
            </div>

            <div className="pt-8 mt-8 border-t border-white/15 flex items-center justify-between gap-2 text-xs text-indigo-200">
              <span>ฐานข้อมูล: ข้อสอบ {questions.length} ข้อ | นักเรียน {students.length} คน</span>
              {gasUrl ? (
                <button
                  type="button"
                  onClick={() => void pullFromGoogleSheets(gasUrl)}
                  disabled={isSyncingSheets}
                  className="inline-flex items-center gap-1 text-emerald-200 hover:text-white font-semibold"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`} />
                  <span>ซิงก์ Google Sheets</span>
                </button>
              ) : (
                <span className="text-indigo-200/80">บันทึกในเครื่อง (เข้าเมนูแอดมินเพื่อเชื่อม Google Sheets)</span>
              )}
            </div>
          </div>

          {/* Right Login Form Panel */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-2xl mb-6">
              <button
                onClick={() => { setLoginMode('student'); setLoginError(''); }}
                className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${
                  loginMode === 'student'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-5 h-5" />
                <span>สำหรับนักเรียน</span>
              </button>
              <button
                onClick={() => { setLoginMode('admin'); setLoginError(''); }}
                className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${
                  loginMode === 'admin'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-5 h-5" />
                <span>สำหรับครู / แอดมิน</span>
              </button>
            </div>

            {loginMode === 'student' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-700">
                    เลือกรายชื่อนักเรียนจากฐานข้อมูลโรงเรียน
                  </label>
                  <span className="text-xs text-slate-500">ทั้งหมด {students.length} คน</span>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    placeholder="ค้นหาชื่อ, เลขประจำตัว หรือห้องเรียน (เช่น ม.3/1)..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <div className="p-4 text-center text-sm text-slate-400">
                      ไม่พบรายชื่อนักเรียน (แอดมินสามารถอัปโหลดรายชื่อเพิ่มได้ในระบบหลังบ้าน)
                    </div>
                  ) : (
                    filteredStudents.map(st => {
                      const active = selectedStudentId === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setSelectedStudentId(st.id)}
                          className={`w-full px-4 py-3 text-left flex items-center justify-between transition-colors ${
                            active ? 'bg-indigo-50 text-indigo-900' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div>
                            <div className="font-semibold text-sm">{st.name}</div>
                            <div className="text-xs text-slate-500">
                              ชั้น {st.classroom} • เลขที่ {st.number || '-'} • รหัสประจำตัว {st.studentCode}
                            </div>
                          </div>
                          {active && <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>

                {selectedStudentPreview ? (
                  <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200 rounded-2xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-base">
                        {selectedStudentPreview.name.replace('เด็กชาย', '').replace('เด็กหญิง', '').charAt(0)}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{selectedStudentPreview.name}</div>
                        <div className="text-xs text-indigo-700 font-medium mt-0.5">
                          ชั้นเรียน: <strong>{selectedStudentPreview.classroom}</strong> | เลขที่: <strong>{selectedStudentPreview.number || '-'}</strong> | รหัส: <strong>{selectedStudentPreview.studentCode}</strong>
                        </div>
                      </div>
                    </div>
                    <span className="text-xs bg-white text-indigo-700 font-bold px-2.5 py-1 rounded-lg border border-indigo-100">
                      ยืนยันตัวตนแล้ว
                    </span>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-3.5 text-center text-xs text-slate-500">
                    คลิกเลือกรายชื่อของคุณด้านบนเพื่อแสดงข้อมูลชั้นเรียนและเลขประจำตัว
                  </div>
                )}

                <button
                  type="button"
                  disabled={!selectedStudentPreview}
                  onClick={() => {
                    if (!selectedStudentPreview) return;
                    setCurrentStudent(selectedStudentPreview);
                    setRole('student');
                    setStudentView('dashboard');
                  }}
                  className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-sm shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                >
                  <span>เข้าสู่ระบบทำข้อสอบ</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900">
                  <div className="font-bold flex items-center gap-2 mb-1">
                    <ShieldCheck className="w-4 h-4 text-amber-600" />
                    <span>ระบบจัดการฐานข้อมูลข้อสอบและรายชื่อนักเรียน (Admin)</span>
                  </div>
                  <p className="text-xs text-amber-800">
                    อัปโหลดข้อสอบจริง O-NET / Pre O-NET, นำเข้ารายชื่อนักเรียน CSV และวิเคราะห์ผลตาม O-NET Test Blueprint (รหัสผ่านทดสอบ: <strong>1234</strong>)
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1.5">
                    รหัสผ่านผู้ดูแลระบบ (PIN)
                  </label>
                  <input
                    type="password"
                    placeholder="กรอกรหัสผ่าน 1234"
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (adminPin === '1234' || adminPin === '') {
                          setRole('admin');
                        } else {
                          setLoginError('รหัสผ่านไม่ถูกต้อง (ใช้ 1234)');
                        }
                      }
                    }}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {loginError && <p className="text-xs text-rose-600 mt-1.5 font-medium">{loginError}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (adminPin === '1234') {
                        setRole('admin');
                        setLoginError('');
                      } else {
                        setLoginError('รหัสผ่านไม่ถูกต้อง (กรุณากรอก 1234 หรือกดปุ่มเข้าทดลองใช้ทันที)');
                      }
                    }}
                    className="py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-all"
                  >
                    เข้าสู่ระบบด้วยรหัสผ่าน
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRole('admin');
                      setLoginError('');
                    }}
                    className="py-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-sm border border-indigo-200 transition-all"
                  >
                    เข้าทดลองใช้ทันที (Demo)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 9. STUDENT PORTAL VIEW
  // ==========================================

  if (role === 'student' && currentStudent) {
    const myResults = results.filter(r => r.studentId === currentStudent.id);

    const subjectStats = SUBJECTS.map(sub => {
      const subRes = myResults.filter(r => r.subject === sub.id);
      const avg = subRes.length > 0
        ? Math.round(subRes.reduce((acc, cur) => acc + cur.percentage, 0) / subRes.length)
        : 0;
      return {
        ...sub,
        attempts: subRes.length,
        avgScore: avg
      };
    });

    const progressChartData = myResults.map((r, idx) => ({
      name: `ครั้งที่ ${idx + 1} (${getSubjectObj(r.subject).name})`,
      คะแนนร้อยละ: r.percentage,
    }));

    const myGamification = computeStudentGamification(currentStudent, results);
    const allSortedProfiles = students
      .map((st) => computeStudentGamification(st, results))
      .sort((a, b) => (b.xp !== a.xp ? b.xp - a.xp : b.avgPercentage - a.avgPercentage));
    const myGlobalRank = allSortedProfiles.findIndex((p) => p.student.id === currentStudent.id) + 1;
    const overallAdvice = buildOverallStudentAdvice(myResults, questions);

    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 pb-12 print:bg-white print:pb-0">
        {toastMsg && (
          <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2 print:hidden">
            <CheckCircle2 className="w-5 h-5" />
            <span className="font-medium text-sm">{toastMsg}</span>
          </div>
        )}

        {/* Top Navbar */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30 print:hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-sm">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <span className="font-extrabold text-slate-900 text-base sm:text-lg block leading-none">
                  O-NET M.3 Prep
                </span>
                <span className="text-xs text-slate-500">คลังข้อสอบจริง & Pre O-NET</span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              {studentView !== 'exam' && (
                <nav className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    onClick={() => setStudentView('dashboard')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      studentView === 'dashboard' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    หน้าหลักและเลือกวิชาสอบ
                  </button>
                  <button
                    onClick={() => setStudentView('leaderboard')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                      studentView === 'leaderboard' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-500" />
                    <span>Leaderboard</span>
                  </button>
                  <button
                    onClick={() => setStudentView('blueprint')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      studentView === 'blueprint' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    สรุปสูตร & Test Blueprint
                  </button>
                </nav>
              )}

              <div className="flex items-center gap-2.5 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-xl">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-bold text-slate-900">{currentStudent.name}</div>
                  <div className="text-[11px] text-indigo-700 font-medium">
                    {currentStudent.classroom} • Lv.{myGamification.level} ({myGamification.xp} XP)
                  </div>
                </div>
                <button
                  onClick={() => {
                    setRole(null);
                    setCurrentStudent(null);
                  }}
                  className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-white rounded-lg transition-colors"
                  title="ออกจากระบบ / เปลี่ยนชื่อนักเรียน"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 print:p-0 print:max-w-none">
          {/* ---------------- VIEW 1: STUDENT DASHBOARD ---------------- */}
          {studentView === 'dashboard' && (
            <>
              <div className="space-y-6 print:hidden">
                <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div>
                    <div className="inline-flex items-center gap-2 bg-white/15 px-3 py-1 rounded-full text-xs font-semibold mb-3">
                      <Flame className="w-3.5 h-3.5 text-amber-300" />
                      <span>Lv.{myGamification.level} {myGamification.levelTitle} • {myGamification.xp} XP (อันดับ #{myGlobalRank}/{students.length})</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold mb-1">
                      สวัสดี, {currentStudent.name}
                    </h2>
                    <p className="text-indigo-100 text-sm">
                      ชั้น {currentStudent.classroom} | เลขที่ {currentStudent.number || '-'} | เลขประจำตัว {currentStudent.studentCode}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-4">
                      <button
                        type="button"
                        onClick={() => setStudentView('leaderboard')}
                        className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-extrabold flex items-center gap-1.5"
                      >
                        <Trophy className="w-4 h-4" />
                        <span>ดูอันดับ Leaderboard (3/1 vs 3/2)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowA4Preview((v) => !v)}
                        className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <FileText className="w-4 h-4" />
                        <span>{showA4Preview ? 'ซ่อนตัวอย่าง A4' : 'ดูตัวอย่างรายงาน A4'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-3.5 py-2 rounded-xl bg-white text-indigo-800 hover:bg-indigo-50 text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
                      >
                        <Printer className="w-4 h-4" />
                        <span>พิมพ์รายงานภาพรวม (A4 แนวตั้ง)</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 w-full md:w-auto">
                    <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-3.5 text-center">
                      <div className="text-2xl font-extrabold">{myResults.length}</div>
                      <div className="text-xs text-indigo-100">ครั้งที่สอบ</div>
                    </div>
                    <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-3.5 text-center">
                      <div className="text-2xl font-extrabold">
                        {myResults.length > 0
                          ? `${Math.round(myResults.reduce((a, b) => a + b.percentage, 0) / myResults.length)}%`
                          : '-'}
                      </div>
                      <div className="text-xs text-indigo-100">คะแนนเฉลี่ย</div>
                    </div>
                    <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-3.5 text-center">
                      <div className="text-2xl font-extrabold">
                        {myResults.length > 0
                          ? `${Math.max(...myResults.map(r => r.percentage))}%`
                          : '-'}
                      </div>
                      <div className="text-xs text-indigo-100">สูงสุด</div>
                    </div>
                  </div>
                </div>

                {/* Dashboard A4 Report Preview when toggled */}
                {showA4Preview && (
                  <A4ScoreReportSheet
                    previewMode
                    student={currentStudent}
                    overallAdvice={overallAdvice}
                    subjectStats={subjectStats}
                    gamification={myGamification}
                    globalRank={myGlobalRank}
                    totalStudents={students.length}
                    formatDateThai={formatDateThai}
                    formatTime={formatTime}
                  />
                )}

                {/* Overall Personalized Recommendation Card */}
                <div className="bg-white rounded-2xl border border-emerald-200 p-5 sm:p-6 shadow-sm space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                      <Lightbulb className="w-5 h-5 text-amber-500" />
                      <span>คำแนะนำภาพรวมสำหรับนักเรียน</span>
                    </div>
                    <span className="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                      {overallAdvice.readinessLabel}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{overallAdvice.overallHeadline}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {overallAdvice.studyPlanSteps.map((step, i) => (
                      <div key={i} className="flex items-start gap-2 bg-slate-50 border border-slate-100 p-3 rounded-xl text-xs text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{step}</span>
                      </div>
                    ))}
                  </div>
                </div>

              {/* Subject Selection Cards */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-indigo-600" />
                    <span>เลือกรายวิชาเพื่อทำข้อสอบจากคลังฐานข้อมูล</span>
                  </h3>
                  <span className="text-xs text-slate-500">เลือกทำได้ทั้งข้อสอบจริง O-NET รายปี, Pre O-NET หรือสุ่มรวม</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {subjectStats.map(sub => {
                    const subQs = questions.filter(q => q.subject === sub.id);
                    const realCount = subQs.filter(q => getExamSetObj(q.examSetId).category === 'real_onet').length;
                    const preCount = subQs.filter(q => getExamSetObj(q.examSetId).category === 'pre_onet').length;

                    return (
                      <div
                        key={sub.id}
                        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <span className="text-3xl">{sub.icon}</span>
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${sub.lightBg} ${sub.textClass}`}>
                              {sub.code}
                            </span>
                          </div>
                          <h4 className="text-lg font-extrabold text-slate-900 mb-1">{sub.name}</h4>
                          <div className="text-xs text-slate-500 space-y-1 mb-4">
                            <div>คลังทั้งหมด: <strong>{subQs.length}</strong> ข้อ</div>
                            <div className="flex gap-2">
                              <span className="text-rose-600 font-semibold">ข้อสอบจริง {realCount}</span>
                              <span>•</span>
                              <span className="text-amber-700 font-semibold">Pre O-NET {preCount}</span>
                            </div>
                          </div>

                          <div className="space-y-1.5 mb-5">
                            <div className="flex justify-between text-xs font-semibold">
                              <span className="text-slate-500">คะแนนเฉลี่ยสะสม</span>
                              <span className="text-slate-900">{sub.avgScore}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${sub.bgClass}`}
                                style={{ width: `${sub.avgScore}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setSelectedSubject(sub.id);
                            setExamSourceMode('all');
                            setExamQuestionCount(20);
                            setStudentView('setup');
                          }}
                          className={`w-full py-2.5 rounded-xl text-white font-bold text-sm transition-all flex items-center justify-center gap-1.5 ${sub.bgClass} hover:opacity-90`}
                        >
                          <span>เลือกชุดข้อสอบวิชานี้</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Charts & Exam History */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                  <h3 className="text-base font-extrabold text-slate-900 mb-1 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-indigo-600" />
                    <span>กราฟเปรียบเทียบพัฒนาการคะแนนสอบแต่ละครั้ง</span>
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">แสดงแนวโน้มคะแนนร้อยละจากการทดสอบที่ผ่านมา</p>

                  {progressChartData.length === 0 ? (
                    <div className="h-64 flex flex-col items-center justify-center text-slate-400 text-sm bg-slate-50 rounded-xl">
                      <BarChart3 className="w-10 h-10 mb-2 opacity-40" />
                      <p>ยังไม่มีประวัติการทำข้อสอบ ลองเลือกวิชาด้านบนเพื่อเริ่มสอบครั้งแรก!</p>
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={progressChartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="คะแนนร้อยละ"
                            stroke="#4f46e5"
                            strokeWidth={3}
                            dot={{ r: 5, fill: '#4f46e5' }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col">
                  <h3 className="text-base font-extrabold text-slate-900 mb-1 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-indigo-600" />
                    <span>ประวัติการทำข้อสอบล่าสุด</span>
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">คลิกเพื่อดูเฉลยและวิเคราะห์ผลรายตัวชี้วัด</p>

                  <div className="space-y-2.5 overflow-y-auto max-h-72 pr-1">
                    {myResults.length === 0 ? (
                      <div className="text-center py-10 text-sm text-slate-400">ยังไม่มีประวัติการสอบ</div>
                    ) : (
                      [...myResults].reverse().map(res => {
                        const sub = getSubjectObj(res.subject);
                        const attemptAdvice = buildSingleExamAdvice(res, questions);
                        return (
                          <div
                            key={res.id}
                            className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/20 transition-all space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-3">
                                <span className="text-2xl">{sub.icon}</span>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-sm text-slate-900">{sub.name}</span>
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                        attemptAdvice.badgeTone === 'emerald'
                                          ? 'bg-emerald-100 text-emerald-700'
                                          : attemptAdvice.badgeTone === 'indigo'
                                          ? 'bg-indigo-100 text-indigo-700'
                                          : 'bg-rose-100 text-rose-700'
                                      }`}
                                    >
                                      {attemptAdvice.qualityLevel}
                                    </span>
                                  </div>
                                  <div className="text-xs text-slate-500">{formatDateThai(res.date)} • เวลา {formatTime(res.timeSpentSec)} นาที</div>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-extrabold text-sm text-indigo-700">
                                  {res.score}/{res.total} ({res.percentage}%)
                                </div>
                              </div>
                            </div>

                            <div className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100 line-clamp-2">
                              <strong className="text-indigo-700">ข้อเสนอแนะครั้งนี้:</strong> {attemptAdvice.actionSteps[0]}
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setLatestExamResult(res);
                                  setShowA4Preview(false);
                                  setStudentView('result');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold"
                              >
                                ดูเฉลย & คำแนะนำ
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setLatestExamResult(res);
                                  setShowA4Preview(true);
                                  setStudentView('result');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                              >
                                <Printer className="w-3 h-3" />
                                <span>ใบรายงาน A4</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
              </div>

              <A4ScoreReportSheet
                student={currentStudent}
                overallAdvice={overallAdvice}
                subjectStats={subjectStats}
                gamification={myGamification}
                globalRank={myGlobalRank}
                totalStudents={students.length}
                formatDateThai={formatDateThai}
                formatTime={formatTime}
              />
            </>
          )}

          {/* ---------------- VIEW 2: EXAM SETUP (เลือกชุดข้อสอบจากฐานข้อมูลแอดมิน) ---------------- */}
          {studentView === 'setup' && (
            <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8">
              <button
                onClick={() => setStudentView('dashboard')}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 mb-6"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>กลับหน้าหลัก</span>
              </button>

              <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-100">
                <div className="text-4xl">{getSubjectObj(selectedSubject).icon}</div>
                <div>
                  <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">เลือกแหล่งข้อสอบจากฐานข้อมูล</span>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    วิชา{getSubjectObj(selectedSubject).name} ({getSubjectObj(selectedSubject).code})
                  </h2>
                </div>
              </div>

              <div className="space-y-6">
                {/* 1. เลือกประเภทแหล่งข้อสอบ */}
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-3">
                    1. เลือกชุดข้อสอบที่ต้องการฝึกทำ (อัปโหลดโดยแอดมิน)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { id: 'all', title: 'สุ่มจากคลังข้อสอบทั้งหมด', desc: 'รวมข้อสอบจริง O-NET, Pre O-NET และคลังตัวชี้วัด' },
                      { id: 'real_only', title: 'เฉพาะข้อสอบจริง O-NET (ทุกปี)', desc: 'คัดเฉพาะข้อสอบจริง สทศ. ในฐานข้อมูล' },
                      { id: 'pre_only', title: 'เฉพาะข้อสอบ Pre O-NET', desc: 'คัดเฉพาะชุดข้อสอบจำลองสนามสอบ Pre O-NET' },
                      { id: 'specific_set', title: 'เลือกเจาะจงรายชุดข้อสอบ', desc: 'เลือกทำตามปีการศึกษา หรือชื่อชุดที่ครูอัปโหลด' },
                    ].map(mode => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setExamSourceMode(mode.id)}
                        className={`p-4 rounded-2xl border-2 text-left transition-all ${
                          examSourceMode === mode.id
                            ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="font-extrabold text-sm text-slate-900">{mode.title}</div>
                        <div className="text-xs text-slate-500 mt-1">{mode.desc}</div>
                      </button>
                    ))}
                  </div>

                  {/* Dropdown เลือกชุดข้อสอบเจาะจง */}
                  {examSourceMode === 'specific_set' && (
                    <div className="mt-3 p-4 bg-indigo-50/60 border border-indigo-200 rounded-2xl">
                      <label className="block text-xs font-bold text-indigo-900 mb-1.5">
                        เลือกชุดข้อสอบในฐานข้อมูล:
                      </label>
                      <select
                        value={selectedExamSetId}
                        onChange={(e) => {
                          const nextSetId = e.target.value;
                          setSelectedExamSetId(nextSetId);
                          const chosenSet = examSets.find((s) => s.id === nextSetId);
                          const spec = getOnet2568Spec(selectedSubject);
                          if (spec && isRealOnet2568ExamSet(chosenSet)) {
                            setExamQuestionCount(spec.totalQuestions);
                          }
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-indigo-300 bg-white text-sm font-bold text-slate-800"
                      >
                        {examSets.map(set => {
                          const countInSub = questions.filter(q => q.subject === selectedSubject && q.examSetId === set.id).length;
                          return (
                            <option key={set.id} value={set.id}>
                              {set.title} (มี {countInSub} ข้อในวิชานี้)
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600 bg-slate-100 px-3.5 py-2.5 rounded-xl">
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>
                        พบข้อสอบที่ตรงเงื่อนไข: <strong className="text-indigo-700">{availablePoolForSetup.length} ข้อ</strong>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                        Multiple Choice: {formatCountsInPool.mc}
                      </span>
                      {formatCountsInPool.numeric > 0 && (
                        <span className="px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-700">
                          ระบายตัวเลข: {formatCountsInPool.numeric}
                        </span>
                      )}
                      {formatCountsInPool.true_false > 0 && (
                        <span className="px-2 py-0.5 rounded bg-white border border-cyan-200 text-cyan-800">
                          ถูก-ผิด: {formatCountsInPool.true_false}
                        </span>
                      )}
                      {formatCountsInPool.ordering > 0 && (
                        <span className="px-2 py-0.5 rounded bg-white border border-violet-200 text-violet-700">
                          เรียงลำดับ: {formatCountsInPool.ordering}
                        </span>
                      )}
                      {formatCountsInPool.complex_mc > 0 && (
                        <span className="px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-700">
                          เลือกตอบเชิงซ้อน: {formatCountsInPool.complex_mc}
                        </span>
                      )}
                      {formatCountsInPool.subjective_essay > 0 && (
                        <span className="px-2 py-0.5 rounded bg-white border border-amber-200 text-amber-800">
                          อัตนัย (30.1+30.2): {formatCountsInPool.subjective_essay}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-amber-700">
                        Dropdown: {formatCountsInPool.dropdown}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-emerald-700">
                        Drag &amp; Drop: {formatCountsInPool.dnd}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. เลือกรูปแบบข้อสอบที่หลากหลาย */}
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-3">
                    2. เลือกรูปแบบข้อสอบ (Multiple Choice / Dropdown / Drag &amp; Drop / รูปแบบ O-NET 68)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        id: 'mixed' as const,
                        title: 'ผสมผสานทุกรูปแบบ (แนะนำ)',
                        desc: 'สุ่มรวม Multiple Choice + Dropdown + Drag & Drop และรูปแบบเฉพาะ O-NET 68',
                      },
                      {
                        id: 'mc' as const,
                        title: 'ปรนัย 4 ตัวเลือก (Multiple Choice)',
                        desc: 'เน้นฝึกข้อสอบปรนัย 4 ตัวเลือกมาตรฐาน สทศ.',
                      },
                      {
                        id: 'dropdown' as const,
                        title: 'เลือกเติมคำในช่องว่าง (Dropdown)',
                        desc: 'ฝึกวิเคราะห์บริบทและเลือกคำตอบเติมในประโยค/สมการ',
                      },
                      {
                        id: 'dnd' as const,
                        title: 'ลากวางจับคู่สัมพันธ์ (Drag & Drop)',
                        desc: 'ฝึกลากวางจับคู่สูตร คำศัพท์ และหลักการให้สัมพันธ์กัน',
                      },
                      {
                        id: 'onet68_special' as const,
                        title: 'เฉพาะรูปแบบเฉพาะ O-NET 68',
                        desc: 'ระบายตัวเลข • ถูก-ผิด • เรียงลำดับ • เชิงซ้อน • อัตนัย 30.1/30.2',
                      },
                    ].map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setExamFormatMode(fmt.id)}
                        className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                          examFormatMode === fmt.id
                            ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="font-extrabold text-sm text-slate-900">{fmt.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{fmt.desc}</div>
                      </button>
                    ))}
                  </div>

                  <label className="mt-3 flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={mixDiverseFromSubject}
                      onChange={(e) => setMixDiverseFromSubject(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>
                      หากชุดที่เลือกยังไม่มีข้อสอบ Dropdown หรือ Drag &amp; Drop ให้ดึงจากคลังวิชาเดียวกันมาผสมให้ครบทุกรูปแบบอัตโนมัติ
                    </span>
                  </label>
                </div>

                {/* 3. เลือกจำนวนข้อสอบ */}
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-3">
                    {isRealExamLockedMode && lockedRealSpec
                      ? `3. จำนวนข้อสอบ (ล็อกตามข้อสอบจริง O-NET ปี ${lockedRealYear} เท่านั้น)`
                      : '3. เลือกจำนวนข้อสอบที่ต้องการทำ'}
                  </label>
                  {isRealExamLockedMode && lockedRealSpec ? (
                    <div className="p-4 rounded-2xl border-2 border-indigo-600 bg-indigo-50/70 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-base font-extrabold text-indigo-900">
                          {lockedRealSpec.totalQuestions} ข้อ (เวลา {Math.round(lockedRealSpec.totalQuestions * 1.5)} นาที)
                        </div>
                        <div className="text-xs font-semibold text-indigo-700 mt-0.5">
                          ยึดตามจำนวนข้อและรูปแบบจริงของข้อสอบ O-NET ปี {lockedRealYear}: {lockedRealSpec.summaryText}
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-extrabold shrink-0">
                        โหมดข้อสอบจริง (ล็อกจำนวนข้อ)
                      </span>
                    </div>
                  ) : (() => {
                    const spec68 = getOnet2568Spec(selectedSubject);
                    const countChoices = Array.from(
                      new Set([20, 25, 30, ...(spec68 ? [spec68.totalQuestions] : [])])
                    ).sort((a, b) => a - b);
                    return (
                      <div className={`grid gap-3 ${countChoices.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                        {countChoices.map((num) => {
                          const isSpec68 = spec68?.totalQuestions === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setExamQuestionCount(num)}
                              className={`py-4 px-2 rounded-2xl border-2 font-extrabold text-base transition-all ${
                                examQuestionCount === num
                                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm'
                                  : 'border-slate-200 text-slate-600 hover:border-slate-300'
                              }`}
                            >
                              {num} ข้อ
                              <span className="block text-[11px] font-semibold text-indigo-600 mt-0.5">
                                {isSpec68 ? 'ตรงจำนวนข้อจริง' : `เวลา ${Math.round(num * 1.5)} นาที`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                <button
                  onClick={startExamSession}
                  disabled={availablePoolForSetup.length === 0}
                  className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-extrabold text-base shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                >
                  <Clock className="w-5 h-5" />
                  <span>เริ่มจับเวลาและทำข้อสอบ ({examQuestionCount} ข้อ)</span>
                </button>
              </div>
            </div>
          )}

          {/* ---------------- VIEW 3: ACTIVE EXAM INTERFACE ---------------- */}
          {studentView === 'exam' && examQuestions.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{getSubjectObj(selectedSubject).icon}</span>
                    <div>
                      <div className="font-extrabold text-slate-900 text-sm">
                        วิชา{getSubjectObj(selectedSubject).name}
                      </div>
                      <div className="text-xs text-slate-500">
                        ข้อที่ {currentQIndex + 1} จาก {examQuestions.length} ข้อ
                      </div>
                    </div>
                  </div>

                  <div className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono font-extrabold text-base ${
                    timeLeftSec < 120 ? 'bg-rose-100 text-rose-700 animate-pulse' : 'bg-indigo-50 text-indigo-700'
                  }`}>
                    <Clock className="w-5 h-5" />
                    <span>{formatTime(timeLeftSec)}</span>
                  </div>
                </div>

                {(() => {
                  const currentQ = examQuestions[currentQIndex];
                  const currentAns = userAnswers[currentQIndex];
                  const isFlagged = !!flaggedQuestions[currentQIndex];
                  const setObj = getExamSetObj(currentQ.examSetId);
                  const catMeta = getExamCategoryMeta(setObj.category);

                  return (
                    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="bg-indigo-600 text-white text-xs font-extrabold px-3 py-1 rounded-lg">
                            ข้อที่ {currentQIndex + 1}
                          </span>
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${catMeta.badgeClass}`}>
                            {setObj.title}
                          </span>
                          <span className="bg-slate-100 text-slate-700 text-xs font-semibold px-2.5 py-1 rounded-lg">
                            {getQuestionTypeLabel(currentQ.type, true)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setFlaggedQuestions(prev => ({ ...prev, [currentQIndex]: !isFlagged }))}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                            isFlagged
                              ? 'bg-amber-100 border-amber-300 text-amber-800'
                              : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                          }`}
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>{isFlagged ? 'ปักธงทบทวนแล้ว' : 'ปักธงไว้ทบทวน'}</span>
                        </button>
                      </div>

                      <div className="text-base sm:text-lg font-bold text-slate-900 whitespace-pre-line leading-relaxed">
                        {currentQ.question}
                      </div>

                      {currentQ.type === 'mc' && (
                        <div className="space-y-3">
                          {(currentQ.options || []).map((opt, oIdx) => {
                            const thaiLabels = ['ก', 'ข', 'ค', 'ง'];
                            const selected = currentAns === oIdx;
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => setUserAnswers(prev => ({ ...prev, [currentQIndex]: oIdx }))}
                                className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-center gap-3.5 ${
                                  selected
                                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 shadow-sm'
                                    : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50 text-slate-700'
                                }`}
                              >
                                <span className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${
                                  selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  {thaiLabels[oIdx]}
                                </span>
                                <span className="font-medium text-sm sm:text-base">{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {currentQ.type === 'dnd' && (
                        <DragDropQuestionView
                          question={currentQ}
                          userAnswer={currentAns || {}}
                          onChange={(val) => setUserAnswers(prev => ({ ...prev, [currentQIndex]: val }))}
                        />
                      )}

                      {currentQ.type === 'dropdown' && (
                        <DropdownQuestionView
                          question={currentQ}
                          userAnswer={currentAns || {}}
                          onChange={(val) => setUserAnswers(prev => ({ ...prev, [currentQIndex]: val }))}
                        />
                      )}

                      {currentQ.type === 'numeric' && (
                        <NumericQuestionView
                          value={typeof currentAns === 'string' ? currentAns : ''}
                          onChange={(val) => setUserAnswers(prev => ({ ...prev, [currentQIndex]: val }))}
                        />
                      )}

                      {currentQ.type === 'true_false' && (
                        <TrueFalseQuestionView
                          question={currentQ}
                          userAnswer={typeof currentAns === 'object' && currentAns !== null ? currentAns : {}}
                          onChange={(val) => setUserAnswers(prev => ({ ...prev, [currentQIndex]: val }))}
                        />
                      )}

                      {currentQ.type === 'ordering' && (
                        <OrderingQuestionView
                          question={currentQ}
                          userAnswer={Array.isArray(currentAns) ? currentAns : undefined}
                          onChange={(val) => setUserAnswers(prev => ({ ...prev, [currentQIndex]: val }))}
                        />
                      )}

                      {currentQ.type === 'complex_mc' && (
                        <ComplexMcQuestionView
                          question={currentQ}
                          userAnswer={Array.isArray(currentAns) ? currentAns : []}
                          onChange={(val) => setUserAnswers(prev => ({ ...prev, [currentQIndex]: val }))}
                        />
                      )}

                      {currentQ.type === 'subjective_essay' && (
                        <SubjectiveEssayQuestionView
                          question={currentQ}
                          userAnswer={typeof currentAns === 'object' && currentAns !== null ? currentAns : {}}
                          onChange={(val) => setUserAnswers(prev => ({ ...prev, [currentQIndex]: val }))}
                        />
                      )}

                      <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
                        <button
                          type="button"
                          disabled={currentQIndex === 0}
                          onClick={() => setCurrentQIndex(prev => prev - 1)}
                          className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>ข้อก่อนหน้า</span>
                        </button>

                        {currentQIndex < examQuestions.length - 1 ? (
                          <button
                            type="button"
                            onClick={() => setCurrentQIndex(prev => prev + 1)}
                            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-1 shadow-sm"
                          >
                            <span>ข้อถัดไป</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowSubmitConfirm(true)}
                            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-1.5 shadow-sm"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>ส่งกระดาษคำตอบ</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="lg:col-span-4">
                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm sticky top-20 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-slate-900 text-sm">แผนผังข้อสอบ (Navigator)</h3>
                    <span className="text-xs font-semibold text-slate-500">
                      ทำแล้ว {examQuestions.filter((q, idx) => hasStudentAnsweredQuestion(q, userAnswers[idx])).length}/{examQuestions.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto p-1">
                    {examQuestions.map((qItem, idx) => {
                      const isCurrent = idx === currentQIndex;
                      const ans = userAnswers[idx];
                      const hasAnswer = hasStudentAnsweredQuestion(qItem, ans);
                      const isFlag = !!flaggedQuestions[idx];

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setCurrentQIndex(idx)}
                          className={`relative h-10 rounded-xl font-bold text-xs transition-all border ${
                            isCurrent
                              ? 'ring-2 ring-indigo-600 border-indigo-600 bg-indigo-50 text-indigo-800'
                              : hasAnswer
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {idx + 1}
                          {isFlag && (
                            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border-2 border-white" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSubmitConfirm(true)}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-md transition-all"
                  >
                    ส่งข้อสอบและดูผลคะแนน
                  </button>
                </div>
              </div>

              {showSubmitConfirm && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
                    <h3 className="text-xl font-extrabold text-slate-900">ยืนยันการส่งข้อสอบ?</h3>
                    <p className="text-sm text-slate-600">
                      คุณทำข้อสอบไปแล้ว <strong>{Object.keys(userAnswers).length}</strong> จากทั้งหมด <strong>{examQuestions.length}</strong> ข้อ
                    </p>
                    <div className="flex justify-end gap-3 pt-3">
                      <button
                        type="button"
                        onClick={() => setShowSubmitConfirm(false)}
                        className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100"
                      >
                        กลับไปทำต่อ
                      </button>
                      <button
                        type="button"
                        onClick={handleFinishExam}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        ยืนยันส่งคำตอบ
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------------- VIEW 4: EXAM RESULT ---------------- */}
          {studentView === 'result' && latestExamResult && (() => {
            const sub = getSubjectObj(latestExamResult.subject);
            const setObj = getExamSetObj(latestExamResult.examSetId);
            const reviewQuestions = latestExamResult.examSnapshot ||
              latestExamResult.details
                .map(d => questions.find(q => q.id === d.questionId))
                .filter((q): q is QuestionItem => Boolean(q));
            const singleAdvice = buildSingleExamAdvice(latestExamResult, questions);
            const earnedXp = computeExamXp(latestExamResult);

            return (
              <>
                <div className="space-y-6 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        setShowA4Preview(false);
                        setStudentView('dashboard');
                      }}
                      className="text-sm font-bold text-slate-600 hover:text-indigo-700 flex items-center gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>กลับสู่หน้าแดชบอร์ดนักเรียน</span>
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowA4Preview((v) => !v)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 flex items-center gap-1.5"
                      >
                        <FileText className="w-4 h-4" />
                        <span>{showA4Preview ? 'ซ่อนตัวอย่าง A4' : 'ดูตัวอย่างใบรายงานผล A4'}</span>
                      </button>
                      <button
                        onClick={() => window.print()}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white flex items-center gap-1.5 shadow-sm"
                      >
                        <Printer className="w-4 h-4" />
                        <span>พิมพ์ใบรายงานผล (A4 แนวตั้ง)</span>
                      </button>
                    </div>
                  </div>

                  {showA4Preview && (
                    <A4ScoreReportSheet
                      previewMode
                      student={currentStudent}
                      latestResult={latestExamResult}
                      subjectName={sub.name}
                      examSetTitle={setObj.title}
                      singleAdvice={singleAdvice}
                      overallAdvice={overallAdvice}
                      subjectStats={subjectStats}
                      gamification={myGamification}
                      globalRank={myGlobalRank}
                      totalStudents={students.length}
                      formatDateThai={formatDateThai}
                      formatTime={formatTime}
                    />
                  )}

                  <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-7 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                          <span>สรุปผลการทดสอบ • วิชา{sub.name}</span>
                        </div>
                        <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                          <Flame className="w-3.5 h-3.5" />
                          <span>ได้รับ +{earnedXp} XP</span>
                        </div>
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                        คะแนนของคุณ: {latestExamResult.score} / {latestExamResult.total} ({latestExamResult.percentage}%)
                      </h2>
                      <p className="text-sm text-slate-500">
                        ผู้เข้าสอบ: <strong>{currentStudent.name}</strong> ({currentStudent.classroom}) • วันที่สอบ: {formatDateThai(latestExamResult.date)}
                      </p>
                    </div>

                    <div className="lg:col-span-5 grid grid-cols-3 gap-3">
                      <div className="bg-indigo-600 text-white rounded-2xl p-4 text-center">
                        <div className="text-xs text-indigo-100 mb-1">คะแนนที่ได้</div>
                        <div className="text-2xl font-extrabold">{latestExamResult.score}/{latestExamResult.total}</div>
                      </div>
                      <div className="bg-slate-900 text-white rounded-2xl p-4 text-center">
                        <div className="text-xs text-slate-300 mb-1">ร้อยละ</div>
                        <div className="text-2xl font-extrabold">{latestExamResult.percentage}%</div>
                      </div>
                      <div className="bg-slate-100 text-slate-800 rounded-2xl p-4 text-center">
                        <div className="text-xs text-slate-500 mb-1">เวลาที่ใช้</div>
                        <div className="text-xl font-extrabold">{formatTime(latestExamResult.timeSpentSec)}</div>
                      </div>
                    </div>
                  </div>

                  {/* Per-exam & Overall Advice Cards */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="bg-white rounded-3xl border border-indigo-200 p-6 shadow-sm space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                          <Target className="w-5 h-5 text-indigo-600" />
                          <span>คำแนะนำจากการสอบครั้งนี้</span>
                        </h3>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                            singleAdvice.badgeTone === 'emerald'
                              ? 'bg-emerald-100 text-emerald-700'
                              : singleAdvice.badgeTone === 'indigo'
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {singleAdvice.qualityLevel}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{singleAdvice.headline}</p>

                      {singleAdvice.formatBreakdown.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {singleAdvice.formatBreakdown.map((fmt) => (
                            <div
                              key={fmt.type}
                              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between gap-2"
                            >
                              <span className="font-bold text-slate-600">{fmt.label}</span>
                              <span className="font-extrabold text-indigo-700 shrink-0">
                                {fmt.correct}/{fmt.total} ข้อ ({fmt.accuracy}%)
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {singleAdvice.allStandards.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[11px] font-extrabold text-slate-500 uppercase">
                            จุดแข็ง / จุดที่ควรทบทวนตามตัวชี้วัด (ครั้งนี้):
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {singleAdvice.allStandards.map((st, sIdx) => (
                              <span
                                key={sIdx}
                                className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                                  st.accuracy >= 70
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                {st.standard.split('(')[0].trim()} • {st.accuracy}%
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {singleAdvice.actionSteps.map((step, i) => (
                          <li key={i} className="flex items-start gap-2 bg-indigo-50/60 p-2.5 rounded-xl">
                            <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-white rounded-3xl border border-emerald-200 p-6 shadow-sm space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                          <Lightbulb className="w-5 h-5 text-amber-500" />
                          <span>คำแนะนำภาพรวมของนักเรียน (ทุกวิชา)</span>
                        </h3>
                        <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-emerald-100 text-emerald-800">
                          {overallAdvice.readinessLabel}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{overallAdvice.overallHeadline}</p>
                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {overallAdvice.studyPlanSteps.map((step, i) => (
                          <li key={i} className="flex items-start gap-2 bg-emerald-50/60 p-2.5 rounded-xl">
                            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
                    <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <FileText className="w-5 h-5 text-indigo-600" />
                      <span>เฉลยละเอียดรายข้อและมาตรฐานตัวชี้วัด (O-NET Test Blueprint)</span>
                    </h3>

                  <div className="space-y-4">
                    {latestExamResult.details.map((detail, idx) => {
                      const q = reviewQuestions[idx];
                      if (!q) return null;
                      const setObj = getExamSetObj(q.examSetId);

                      return (
                        <div
                          key={idx}
                          className={`p-5 rounded-2xl border-2 ${
                            detail.isCorrect ? 'border-emerald-200 bg-emerald-50/20' : 'border-rose-200 bg-rose-50/20'
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2 mb-3">
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold text-white ${
                              detail.isCorrect ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}>
                              ข้อที่ {idx + 1} •{' '}
                              {q.type === 'subjective_essay'
                                ? `ได้ ${detail.earnedPoints ?? 0}/${detail.maxPoints ?? 30} คะแนน`
                                : detail.isCorrect
                                ? 'ถูกต้อง'
                                : 'ตอบผิด'}
                            </span>
                            <span className="text-xs font-bold bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg text-slate-700">
                              {getQuestionTypeLabel(q.type, true)}
                            </span>
                            <span className="text-xs font-bold bg-white border border-slate-200 px-2.5 py-1 rounded-lg text-slate-700">
                              แหล่งข้อสอบ: {setObj.title}
                            </span>
                            <span className="text-xs font-bold bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg text-indigo-700">
                              ตัวชี้วัด: {q.standard}
                            </span>
                          </div>

                          <p className="font-bold text-slate-900 text-sm sm:text-base mb-3 whitespace-pre-line">
                            {q.question}
                          </p>

                          <div className="bg-white rounded-xl p-3.5 border border-slate-200 text-xs sm:text-sm space-y-1.5 mb-3">
                            {q.type === 'mc' && (
                              <>
                                <div className="text-slate-600">
                                  คำตอบของคุณ: <strong className={detail.isCorrect ? 'text-emerald-700' : 'text-rose-600'}>
                                    {typeof detail.userAnswer === 'number' && q.options ? q.options[detail.userAnswer] : 'ไม่ได้ตอบ'}
                                  </strong>
                                </div>
                                <div className="text-emerald-700 font-bold">
                                  เฉลยที่ถูกต้อง: {q.options ? q.options[q.correctAnswer ?? 0] : ''}
                                </div>
                              </>
                            )}
                            {q.type === 'dnd' && (
                              <div className="space-y-1.5">
                                <div className="font-bold text-slate-700">เปรียบเทียบคำตอบของคุณกับเฉลย (Drag &amp; Drop):</div>
                                {(q.pairs || []).map(p => {
                                  const studentMap = typeof detail.userAnswer === 'object' && detail.userAnswer !== null ? detail.userAnswer : {};
                                  const studentChoice = studentMap[p.id] || 'ไม่ได้จับคู่';
                                  const pairOk = studentChoice === p.right;
                                  return (
                                    <div key={p.id} className="text-slate-700 flex flex-wrap items-center gap-1.5">
                                      <span>• {p.left} ➔</span>
                                      <span className={`font-bold ${pairOk ? 'text-emerald-700' : 'text-rose-600'}`}>
                                        คุณตอบ: {studentChoice}
                                      </span>
                                      {!pairOk && (
                                        <span className="font-bold text-emerald-700">(เฉลย: {p.right})</span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            {q.type === 'dropdown' && (
                              <div className="space-y-1.5">
                                <div className="font-bold text-slate-700">เปรียบเทียบคำตอบของคุณกับเฉลย (Dropdown):</div>
                                {(q.blanks || []).map((b, bIdx) => {
                                  const studentMap = typeof detail.userAnswer === 'object' && detail.userAnswer !== null ? detail.userAnswer : {};
                                  const studentChoice = studentMap[b.id] || 'ไม่ได้เลือก';
                                  const blankOk = studentChoice === b.correct;
                                  return (
                                    <div key={b.id} className="text-slate-700 flex flex-wrap items-center gap-1.5">
                                      <span>• ช่องที่ {bIdx + 1}:</span>
                                      <span className={`font-bold ${blankOk ? 'text-emerald-700' : 'text-rose-600'}`}>
                                        คุณเลือก: {studentChoice}
                                      </span>
                                      {!blankOk && (
                                        <span className="font-bold text-emerald-700">(เฉลย: {b.correct})</span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            <OnetQuestionReviewDiff
                              question={q}
                              userAnswer={detail.userAnswer}
                              isCorrect={detail.isCorrect}
                            />
                          </div>

                          <div className="text-xs sm:text-sm text-slate-700 bg-indigo-50/70 p-3.5 rounded-xl border border-indigo-100">
                            <strong className="text-indigo-800">คำอธิบายเพิ่มเติม:</strong> {q.explanation}
                          </div>
                        </div>
                      );
                    })}
                    </div>
                  </div>
                </div>

                <A4ScoreReportSheet
                  student={currentStudent}
                  latestResult={latestExamResult}
                  subjectName={sub.name}
                  examSetTitle={setObj.title}
                  singleAdvice={singleAdvice}
                  overallAdvice={overallAdvice}
                  subjectStats={subjectStats}
                  gamification={myGamification}
                  globalRank={myGlobalRank}
                  totalStudents={students.length}
                  formatDateThai={formatDateThai}
                  formatTime={formatTime}
                />
              </>
            );
          })()}

          {/* ---------------- VIEW 5: LEADERBOARD & GAMIFICATION ---------------- */}
          {studentView === 'leaderboard' && (
            <div className="print:hidden">
              <LeaderboardPanel
                students={students}
                results={results}
                currentStudentId={currentStudent.id}
              />
            </div>
          )}

          {/* ---------------- VIEW 6: QUICK REVISION & BLUEPRINT GUIDE ---------------- */}
          {studentView === 'blueprint' && (
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm print:hidden">
              <h2 className="text-xl font-extrabold text-slate-900 mb-2">
                คู่มือสรุปสาระสำคัญและโครงสร้างข้อสอบ (O-NET M.3 Test Blueprint)
              </h2>
              <p className="text-sm text-slate-500 mb-6">
                ทบทวนมาตรฐานการเรียนรู้ ตัวชี้วัดที่ออกสอบบ่อย และสูตรลัดสำคัญทั้ง 4 วิชาหลักก่อนลงสนามสอบ
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {SUBJECTS.map(sub => {
                  const guide = BLUEPRINT_GUIDES[sub.id];
                  return (
                    <div key={sub.id} className="border border-slate-200 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                        <span className="text-3xl">{sub.icon}</span>
                        <div>
                          <h3 className="font-extrabold text-slate-900">{guide.title}</h3>
                          <span className="text-xs text-slate-500">รหัสวิชา {sub.code}</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase text-indigo-600 mb-2">ตัวชี้วัดสำคัญที่ออกสอบ:</div>
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {guide.standards.map((st, i) => (
                            <li key={i} className="bg-slate-50 p-2 rounded-lg">
                              <strong className="text-slate-900">{st.code}:</strong> {st.desc}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase text-emerald-600 mb-2">สูตรและหลักจำสำคัญ:</div>
                        <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside bg-emerald-50/50 p-3 rounded-xl">
                          {guide.formulas.map((f, i) => (
                            <li key={i}>{f}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // ==========================================
  // 10. TEACHER / ADMIN DASHBOARD VIEW
  // ==========================================

  const filteredAdminQuestions = questions.filter(q => {
    if (adminSubjectFilter !== 'all' && q.subject !== adminSubjectFilter) return false;
    if (adminSetFilter !== 'all' && q.examSetId !== adminSetFilter) return false;
    return true;
  });

  const handleCreateExamSet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSetForm.title.trim()) return;
    const created: ExamSetItem = {
      id: `SET-${Date.now()}`,
      category: newSetForm.category,
      year: newSetForm.year.trim() || '2568',
      title: newSetForm.title.trim(),
      description: newSetForm.description.trim()
    };
    const nextExamSets = [created, ...examSets];
    setExamSets(nextExamSets);
    void pushSnapshotToSheets({ examSets: nextExamSets });
    setNewSetForm({ category: 'real_onet', year: '2568', title: '', description: '' });
    setShowExamSetModal(false);
    showToast(`สร้างชุดข้อสอบ "${created.title}" เรียบร้อยแล้ว`);
  };

  const openCreateQuestionPreset = (
    presetSetId: string,
    presetSubject: string,
    presetType: OnetQuestionType
  ) => {
    setEditingQuestion(null);
    const defaultStd =
      BLUEPRINT_STANDARDS_MATRIX.find((b) => b.subject === presetSubject)?.standard ||
      'ค 1.1 ม.3/1 (เลขยกกำลัง)';
    setQForm({
      subject: presetSubject,
      examSetId: presetSetId,
      type: presetType,
      standard: defaultStd,
      difficultyTarget: 'ปานกลาง',
      maxScore: presetType === 'subjective_essay' ? 30 : 1,
      itemNumber: presetType === 'subjective_essay' ? 30 : undefined,
      question:
        presetType === 'subjective_essay'
          ? 'ข้อ 30 (อัตนัย รวม 30 คะแนน) อ่านบทความที่กำหนดให้ แล้วตอบคำถาม 2 ข้อย่อย (30.1 เขียนย่อความ 10 คะแนน และ 30.2 แสดงความคิดเห็น 20 คะแนน)'
          : '',
      options: ['', '', '', ''],
      correctAnswer: 0,
      pairs: [
        { id: 'p1', left: '', right: '' },
        { id: 'p2', left: '', right: '' },
        { id: 'p3', left: '', right: '' },
        { id: 'p4', left: '', right: '' },
      ],
      template: 'ข้อความส่วนหน้า [blank1] และข้อความส่วนหลัง [blank2]',
      blanks: [
        { id: 'blank1', options: ['', '', ''], correct: '' },
        { id: 'blank2', options: ['', '', ''], correct: '' },
      ],
      numericAnswer: '',
      numericTolerance: 0,
      trueFalseItems: [
        { id: 'tf1', statement: '', correct: true },
        { id: 'tf2', statement: '', correct: false },
      ],
      orderItems: ['', '', '', ''],
      complexOptions: [
        { id: 'c1', text: '', isCorrect: true },
        { id: 'c2', text: '', isCorrect: true },
        { id: 'c3', text: '', isCorrect: false },
        { id: 'c4', text: '', isCorrect: false },
      ],
      essayParts: createDefaultEssayParts(),
      explanation: ''
    });
    setShowQuestionModal(true);
  };

  const openCreateQuestionModal = () => {
    const defaultSetId =
      adminSetFilter !== 'all'
        ? adminSetFilter
        : examSets.find((s) => isRealOnet2568ExamSet(s))?.id || examSets[0]?.id || 'SET-REAL-2568';
    const defaultSub =
      adminSubjectFilter !== 'all' ? adminSubjectFilter : 'math';
    openCreateQuestionPreset(defaultSetId, defaultSub, 'mc');
  };

  const openEditQuestionModal = (q: QuestionItem) => {
    setEditingQuestion(q);
    setQForm({
      subject: q.subject,
      examSetId: q.examSetId || 'SET-REAL-2568',
      type: q.type,
      standard: q.standard,
      difficultyTarget: q.difficultyTarget || 'ปานกลาง',
      itemNumber: q.itemNumber,
      maxScore: q.maxScore ?? (q.type === 'subjective_essay' ? 30 : 1),
      question: q.question,
      options: q.options ? [...q.options] : ['', '', '', ''],
      correctAnswer: q.correctAnswer ?? 0,
      pairs: q.pairs ? q.pairs.map(p => ({ ...p })) : [
        { id: 'p1', left: '', right: '' },
        { id: 'p2', left: '', right: '' },
        { id: 'p3', left: '', right: '' },
        { id: 'p4', left: '', right: '' },
      ],
      template: q.template || 'ข้อความ [blank1] และ [blank2]',
      blanks: q.blanks ? q.blanks.map(b => ({ ...b, options: [...b.options] })) : [
        { id: 'blank1', options: ['', '', ''], correct: '' },
        { id: 'blank2', options: ['', '', ''], correct: '' },
      ],
      numericAnswer: q.numericAnswer || '',
      numericTolerance: q.numericTolerance ?? 0,
      trueFalseItems: q.trueFalseItems
        ? q.trueFalseItems.map((tf) => ({ ...tf }))
        : [
            { id: 'tf1', statement: '', correct: true },
            { id: 'tf2', statement: '', correct: false },
          ],
      orderItems: q.orderItems ? [...q.orderItems] : ['', '', '', ''],
      complexOptions: q.complexOptions
        ? q.complexOptions.map((c) => ({ ...c }))
        : [
            { id: 'c1', text: '', isCorrect: true },
            { id: 'c2', text: '', isCorrect: true },
            { id: 'c3', text: '', isCorrect: false },
            { id: 'c4', text: '', isCorrect: false },
          ],
      essayParts: q.essayParts
        ? q.essayParts.map((ep) => ({ ...ep, rubricKeywords: [...(ep.rubricKeywords || [])] }))
        : createDefaultEssayParts(),
      explanation: q.explanation || ''
    });
    setShowQuestionModal(true);
  };

  const handleFillOnet2568Quota = (
    targetSetId: string,
    targetSubjects: Array<'thai' | 'math' | 'sci' | 'eng'>
  ) => {
    const targetSet = getExamSetObj(targetSetId);
    const targetYear = ['2566', '2567', '2568'].includes(String(targetSet.year).trim())
      ? String(targetSet.year).trim()
      : '2568';
    const added = buildMissingOnetQuestionsForYear(
      questions,
      targetSetId,
      targetYear,
      targetSubjects
    );
    if (added.length === 0) {
      showToast(`ชุดข้อสอบปี ${targetYear} มีจำนวนและรูปแบบครบตามเอกสารจริง สทศ. แล้ว`);
      return;
    }
    const nextQuestions = [...questions, ...added];
    setQuestions(nextQuestions);
    void pushSnapshotToSheets({ questions: nextQuestions });
    showToast(`เติมข้อสอบจริง O-NET ปี ${targetYear} เพิ่มอีก ${added.length} ข้อเรียบร้อยแล้ว`);
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const baseObj: QuestionItem = {
      id: editingQuestion ? editingQuestion.id : `Q-${Date.now()}`,
      subject: qForm.subject,
      examSetId: qForm.examSetId,
      type: qForm.type,
      standard: qForm.standard,
      difficultyTarget: qForm.difficultyTarget,
      itemNumber: qForm.itemNumber,
      maxScore:
        qForm.type === 'subjective_essay'
          ? qForm.essayParts.reduce((a, p) => a + (Number(p.maxScore) || 0), 0) || 30
          : 1,
      question: qForm.question,
      explanation: qForm.explanation
    };

    if (qForm.type === 'mc') {
      baseObj.options = qForm.options;
      baseObj.correctAnswer = Number(qForm.correctAnswer);
    } else if (qForm.type === 'dnd') {
      baseObj.pairs = qForm.pairs.filter(p => p.left.trim() && p.right.trim());
    } else if (qForm.type === 'dropdown') {
      baseObj.template = qForm.template;
      baseObj.blanks = qForm.blanks.map(b => ({
        ...b,
        correct: b.correct || b.options[0]
      }));
    } else if (qForm.type === 'numeric') {
      baseObj.numericAnswer = qForm.numericAnswer.trim();
      baseObj.numericTolerance = Number(qForm.numericTolerance) || 0;
    } else if (qForm.type === 'true_false') {
      baseObj.trueFalseItems = qForm.trueFalseItems.filter((tf) => tf.statement.trim());
    } else if (qForm.type === 'ordering') {
      baseObj.orderItems = qForm.orderItems.map((s) => s.trim()).filter(Boolean);
    } else if (qForm.type === 'complex_mc') {
      baseObj.complexOptions = qForm.complexOptions.filter((c) => c.text.trim());
    } else if (qForm.type === 'subjective_essay') {
      baseObj.essayParts = qForm.essayParts.map((ep) => ({
        ...ep,
        maxScore: Number(ep.maxScore) || 10,
      }));
    }

    if (editingQuestion) {
      const nextQuestions = questions.map(item => item.id === editingQuestion.id ? baseObj : item);
      setQuestions(nextQuestions);
      void pushSnapshotToSheets({ questions: nextQuestions });
      showToast('แก้ไขข้อสอบเรียบร้อยแล้ว');
    } else {
      const nextQuestions = [baseObj, ...questions];
      setQuestions(nextQuestions);
      void pushSnapshotToSheets({ questions: nextQuestions });
      showToast('เพิ่มข้อสอบใหม่เข้าฐานข้อมูลเรียบร้อยแล้ว');
    }
    setShowQuestionModal(false);
  };

  const handleDeleteQuestion = (id: string) => {
    const nextQuestions = questions.filter(q => q.id !== id);
    setQuestions(nextQuestions);
    void pushSnapshotToSheets({ questions: nextQuestions });
    showToast('ลบข้อสอบออกจากฐานข้อมูลแล้ว');
  };

  // Student Roster CRUD handlers
  const openCreateStudentModal = () => {
    setEditingStudent(null);
    setStudentForm({ studentCode: '', name: '', classroom: 'ม.3/1', number: students.length + 1 });
    setShowStudentModal(true);
  };

  const openEditStudentModal = (st: StudentItem) => {
    setEditingStudent(st);
    setStudentForm({
      studentCode: st.studentCode,
      name: st.name,
      classroom: st.classroom,
      number: st.number || 1
    });
    setShowStudentModal(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name.trim() || !studentForm.studentCode.trim()) return;
    if (editingStudent) {
      const nextStudents = students.map(s => s.id === editingStudent.id ? {
        ...s,
        studentCode: studentForm.studentCode.trim(),
        name: studentForm.name.trim(),
        classroom: studentForm.classroom.trim(),
        number: Number(studentForm.number) || 1
      } : s);
      setStudents(nextStudents);
      void pushSnapshotToSheets({ students: nextStudents });
      showToast('แก้ไขข้อมูลนักเรียนเรียบร้อยแล้ว');
    } else {
      const nextStudents = [...students, {
        id: `STU-${Date.now()}`,
        studentCode: studentForm.studentCode.trim(),
        name: studentForm.name.trim(),
        classroom: studentForm.classroom.trim(),
        number: Number(studentForm.number) || 1
      }];
      setStudents(nextStudents);
      void pushSnapshotToSheets({ students: nextStudents });
      showToast('เพิ่มรายชื่อนักเรียนเรียบร้อยแล้ว');
    }
    setShowStudentModal(false);
  };

  const handleDeleteStudent = (id: string) => {
    const nextStudents = students.filter(s => s.id !== id);
    setStudents(nextStudents);
    void pushSnapshotToSheets({ students: nextStudents });
    showToast('ลบรายชื่อนักเรียนออกจากระบบแล้ว');
  };

  const exportCSVReport = () => {
    const headers = ['รหัสนักเรียน,ชื่อ-นามสกุล,ห้องเรียน,วิชา,คะแนนที่ได้,คะแนนเต็ม,ร้อยละ,วันที่สอบ'];
    const rows = results.map(r => {
      const st = students.find(s => s.id === r.studentId) || { studentCode: '-', name: 'ไม่ระบุ', classroom: '-' };
      const sub = getSubjectObj(r.subject);
      return `${st.studentCode},"${st.name}",${st.classroom},${sub.name},${r.score},${r.total},${r.percentage}%,${r.date}`;
    });
    const csvContent = '\uFEFF' + [headers, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ONET_M3_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('ดาวน์โหลดรายงาน CSV เรียบร้อยแล้ว');
  };

  const subjectOverviewChart = SUBJECTS.map(sub => {
    const subResults = results.filter(r => r.subject === sub.id);
    const avg = subResults.length > 0
      ? Number((subResults.reduce((a, b) => a + b.percentage, 0) / subResults.length).toFixed(1))
      : 0;
    return {
      subject: sub.name,
      คะแนนเฉลี่ยร้อยละ: avg,
    };
  });

  const classroomsList = Array.from(new Set(students.map(s => s.classroom))).sort();
  const filteredAdminStudents = students.filter(st => {
    if (adminClassroomFilter !== 'all' && st.classroom !== adminClassroomFilter) return false;
    if (adminStudentSearch && !st.name.includes(adminStudentSearch) && !st.studentCode.includes(adminStudentSearch)) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5" />
          <span className="font-medium text-sm">{toastMsg}</span>
        </div>
      )}

      {/* Admin Header */}
      <header className="bg-slate-900 text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center font-bold">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <span className="font-extrabold text-base sm:text-lg block leading-none">
                O-NET Admin & Database
              </span>
              <span className="text-xs text-slate-400">จัดการฐานข้อมูลข้อสอบจริง / Pre O-NET และวิเคราะห์ Test Blueprint</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {gasUrl && (
              <button
                type="button"
                onClick={() => void pullFromGoogleSheets(gasUrl)}
                disabled={isSyncingSheets}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-bold text-white"
                title="ดึงข้อมูลล่าสุดจาก Google Sheets"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncingSheets ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">ซิงก์ Sheets</span>
              </button>
            )}
            <button
              onClick={() => setAdminTab('ai_studio')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden sm:inline">ค้นหา &amp; สร้างข้อสอบ (66–68)</span>
            </button>
            <button
              onClick={exportCSVReport}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700"
            >
              <Download className="w-4 h-4" />
              <span>Export รายงานผล</span>
            </button>
            <button
              onClick={() => setShowResetModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ล้าง / รีเซ็ตข้อมูล</span>
            </button>
            <button
              onClick={() => setRole(null)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white"
            >
              <LogOut className="w-4 h-4" />
              <span>สลับบทบาท</span>
            </button>
          </div>
        </div>

        {/* Admin Navigation Tabs */}
        <div className="bg-slate-800 border-t border-slate-700 overflow-x-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1">
            {[
              { id: 'overview', label: 'ภาพรวมคะแนน', icon: LayoutDashboard },
              { id: 'leaderboard', label: 'Leaderboard (3/1 vs 3/2)', icon: Trophy },
              { id: 'ai_studio', label: 'ค้นหา & สร้างข้อสอบจริง (ปี 66–68)', icon: Sparkles },
              { id: 'questions', label: 'ฐานข้อมูลข้อสอบ (O-NET 66–68)', icon: Database },
              { id: 'blueprint_analysis', label: 'วิเคราะห์ตัวชี้วัด O-NET (66–68)', icon: Target },
              { id: 'students', label: 'จัดการรายชื่อนักเรียน', icon: Users },
              { id: 'recommendations', label: 'ข้อเสนอแนะสำหรับครู', icon: Lightbulb },
              { id: 'sheets_sync', label: gasUrl ? 'Google Sheets (เชื่อมต่อแล้ว)' : 'เชื่อม Google Sheets / Backup', icon: Cloud },
            ].map(tab => {
              const Icon = tab.icon;
              const active = adminTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setAdminTab(tab.id);
                    if (gasUrl && (tab.id === 'overview' || tab.id === 'leaderboard')) {
                      void pullFromGoogleSheets(gasUrl, { silent: true });
                    }
                  }}
                  className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-all ${
                    active
                      ? 'border-indigo-400 text-white bg-slate-900/50'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* ---------------- TAB 1: OVERVIEW ---------------- */}
        {adminTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="text-xs font-bold text-slate-500 mb-1">นักเรียนในฐานข้อมูล</div>
                <div className="text-3xl font-extrabold text-slate-900">{students.length} <span className="text-sm font-normal text-slate-500">คน</span></div>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="text-xs font-bold text-slate-500 mb-1">ข้อสอบจริง O-NET ในคลัง</div>
                <div className="text-3xl font-extrabold text-rose-600">
                  {questions.filter(q => getExamSetObj(q.examSetId).category === 'real_onet').length}{' '}
                  <span className="text-sm font-normal text-slate-500">ข้อ</span>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="text-xs font-bold text-slate-500 mb-1">ข้อสอบ Pre O-NET ในคลัง</div>
                <div className="text-3xl font-extrabold text-amber-600">
                  {questions.filter(q => getExamSetObj(q.examSetId).category === 'pre_onet').length}{' '}
                  <span className="text-sm font-normal text-slate-500">ข้อ</span>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="text-xs font-bold text-slate-500 mb-1">คะแนนเฉลี่ยรวมทุกวิชา</div>
                <div className="text-3xl font-extrabold text-indigo-600">
                  {results.length > 0
                    ? `${(results.reduce((a, b) => a + b.percentage, 0) / results.length).toFixed(1)}%`
                    : '0%'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <h3 className="font-extrabold text-slate-900 text-base mb-1">คะแนนเฉลี่ยร้อยละแยกตามรายวิชา</h3>
                <p className="text-xs text-slate-500 mb-4">เปรียบเทียบผลสัมฤทธิ์ทางการเรียนทั้ง 4 กลุ่มสาระ</p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subjectOverviewChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="คะแนนเฉลี่ยร้อยละ" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <h3 className="font-extrabold text-slate-900 text-base mb-1">ชุดข้อสอบที่มีในฐานข้อมูล ({examSets.length} ชุด)</h3>
                <p className="text-xs text-slate-500 mb-4">รายการชุดข้อสอบที่เปิดให้นักเรียนเลือกทำ</p>
                <div className="space-y-2.5 max-h-72 overflow-y-auto">
                  {examSets.map(set => {
                    const meta = getExamCategoryMeta(set.category);
                    const count = questions.filter(q => q.examSetId === set.id).length;
                    return (
                      <div key={set.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                          <div className="font-bold text-sm text-slate-900 mt-1">{set.title}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-extrabold text-indigo-700 shrink-0">
                          {count} ข้อ
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- TAB 2: EXAM DATABASE & BULK UPLOAD ---------------- */}
        {adminTab === 'questions' && (
          <div className="space-y-5">
            {/* Exam Sets Management Banner */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <FolderOpen className="w-5 h-5 text-indigo-600" />
                    <span>จัดการชุดข้อสอบ (ข้อสอบจริง O-NET / ข้อสอบ Pre O-NET)</span>
                  </h2>
                  <p className="text-xs text-slate-500">สร้างชุดข้อสอบแยกปีการศึกษาหรือรอบสอบ เพื่อให้นักเรียนเลือกฝึกทำได้ตรงตามเป้าหมาย</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setShowExamSetModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>สร้างชุดข้อสอบใหม่</span>
                  </button>
                  <button
                    onClick={() => setAdminTab('ai_studio')}
                    className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>ค้นหา / สร้างข้อสอบจริง (66–68)</span>
                  </button>
                  <button
                    onClick={() => setShowPdfModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" />
                    <span>นำเข้าข้อสอบจาก PDF</span>
                  </button>
                  <button
                    onClick={() => setShowBulkQuestionModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Upload className="w-4 h-4" />
                    <span>อัปโหลดข้อสอบจำนวนมาก (CSV / JSON)</span>
                  </button>
                  <button
                    onClick={openCreateQuestionModal}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>เพิ่มข้อสอบทีละข้อ</span>
                  </button>
                  <button
                    onClick={() => setShowResetModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>รีเซ็ตคลังข้อสอบ</span>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                <span className="text-xs font-bold text-slate-500 mr-1">กรองรายวิชา:</span>
                <button
                  onClick={() => setAdminSubjectFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    adminSubjectFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  ทุกวิชา ({questions.length})
                </button>
                {SUBJECTS.map(sub => (
                  <button
                    key={sub.id}
                    onClick={() => setAdminSubjectFilter(sub.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      adminSubjectFilter === sub.id ? `${sub.bgClass} text-white` : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {sub.icon} {sub.name}
                  </button>
                ))}

                <div className="ml-auto flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">ชุดข้อสอบ:</span>
                  <select
                    value={adminSetFilter}
                    onChange={(e) => setAdminSetFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700"
                  >
                    <option value="all">ทุกชุดข้อสอบ</option>
                    {examSets.map(s => (
                      <option key={s.id} value={s.id}>{s.title}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* O-NET 2568 Official Blueprint Quota Card */}
            <Onet2568BlueprintQuotaCard
              examSets={examSets}
              questions={questions}
              selectedSetFilter={adminSetFilter}
              onSelectTargetSet={(setId) => setAdminSetFilter(setId)}
              onQuickAddFormat={(setId, sub, qType) => openCreateQuestionPreset(setId, sub, qType)}
              onFillSubjectQuota={(setId, sub) => handleFillOnet2568Quota(setId, [sub])}
              onFillAllSubjectsQuota={(setId) =>
                handleFillOnet2568Quota(setId, ['thai', 'math', 'sci', 'eng'])
              }
            />

            {/* Questions List */}
            <div className="space-y-3">
              {filteredAdminQuestions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400">
                  ไม่พบข้อสอบตามตัวกรองที่เลือก
                </div>
              ) : (
                filteredAdminQuestions.map((q, idx) => {
                  const sub = getSubjectObj(q.subject);
                  const setObj = getExamSetObj(q.examSetId);
                  const catMeta = getExamCategoryMeta(setObj.category);

                  return (
                    <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${sub.lightBg} ${sub.textClass}`}>
                            {sub.name}
                          </span>
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${catMeta.badgeClass}`}>
                            {setObj.title}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                            Blueprint: {q.standard}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700">
                            {getQuestionTypeLabel(q.type, true)}
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 text-sm sm:text-base whitespace-pre-line">{idx + 1}. {q.question}</p>
                        <p className="text-xs text-slate-500">เฉลย/คำอธิบาย: {q.explanation}</p>
                      </div>

                      <div className="flex sm:flex-col justify-end gap-2 shrink-0">
                        <button
                          onClick={() => openEditQuestionModal(q)}
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-bold flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>แก้ไข</span>
                        </button>
                        <button
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 text-xs font-bold flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบ</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ---------------- TAB 3: DEEP O-NET TEST BLUEPRINT ANALYSIS ---------------- */}
        {adminTab === 'blueprint_analysis' && (
          <div className="space-y-6">
            {/* Blueprint Matrix Comparison */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    การวิเคราะห์โครงสร้างข้อสอบและผลสัมฤทธิ์ตาม O-NET Test Blueprint
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    เปรียบเทียบสัดส่วนโครงสร้างข้อสอบมาตรฐาน สทศ. กับจำนวนข้อสอบในฐานข้อมูล (แยกข้อสอบจริง / Pre O-NET) และอัตราการตอบถูกของนักเรียน
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    value={blueprintSubjectFilter}
                    onChange={(e) => setBlueprintSubjectFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                  >
                    {SUBJECTS.map(s => <option key={s.id} value={s.id}>วิชา{s.name}</option>)}
                  </select>
                  <select
                    value={blueprintCategoryFilter}
                    onChange={(e) => setBlueprintCategoryFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                  >
                    <option value="all">ทุกประเภทชุดข้อสอบ</option>
                    <option value="real_onet">เฉพาะข้อสอบจริง O-NET</option>
                    <option value="pre_onet">เฉพาะข้อสอบ Pre O-NET</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-extrabold text-slate-500 uppercase bg-slate-50">
                      <th className="p-3.5">สาระการเรียนรู้</th>
                      <th className="p-3.5">มาตรฐานและตัวชี้วัด (O-NET Blueprint)</th>
                      <th className="p-3.5 text-center">สัดส่วนมาตรฐาน</th>
                      <th className="p-3.5 text-center">ข้อสอบในคลัง (จริง / Pre)</th>
                      <th className="p-3.5 text-center">สัดส่วนที่มีจริง</th>
                      <th className="p-3.5 text-center">อัตราตอบถูกของนักเรียน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {blueprintCoverageAnalysis.map(row => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="p-3.5 text-xs font-semibold text-slate-600">{row.strand}</td>
                        <td className="p-3.5 text-xs font-bold text-indigo-800">{row.standard}</td>
                        <td className="p-3.5 text-center font-bold text-slate-700">{row.targetWeightPercent}%</td>
                        <td className="p-3.5 text-center">
                          <span className="font-extrabold text-slate-900">{row.totalQuestionsInDb} ข้อ</span>
                          <span className="block text-[11px] text-slate-500">
                            (จริง {row.realOnetCount} / Pre {row.preOnetCount})
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                            row.totalQuestionsInDb === 0
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-indigo-50 text-indigo-700'
                          }`}>
                            {row.actualWeightPercent}%
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          {row.accuracyPercent !== null ? (
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                              row.accuracyPercent >= 60 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                            }`}>
                              {row.accuracyPercent}% ({row.attempts} ครั้ง)
                            </span>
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

            {/* Item Analysis Difficulty Index Table */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  ตารางวิเคราะห์ค่าความยากง่ายรายข้อ (Item Difficulty Index: p)
                </h3>
                <p className="text-xs text-slate-500">
                  ค่า p ที่เหมาะสมตามมาตรฐานการวัดผลคือ 0.20 - 0.80 (ต่ำกว่า 0.20 = ยากเกินไป, สูงกว่า 0.80 = ง่ายเกินไป)
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-extrabold text-slate-500 uppercase bg-slate-50">
                      <th className="p-3">รหัส / วิชา</th>
                      <th className="p-3">ชุดข้อสอบ</th>
                      <th className="p-3">ตัวชี้วัด Blueprint</th>
                      <th className="p-3">คำถาม</th>
                      <th className="p-3 text-center">ค่าความยาก (p)</th>
                      <th className="p-3">คุณภาพข้อสอบ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {itemAnalysisData
                      .filter(i => i.subject === blueprintSubjectFilter)
                      .map(item => {
                        const sub = getSubjectObj(item.subject);
                        const setObj = getExamSetObj(item.examSetId);
                        return (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="p-3 whitespace-nowrap">
                              <span className="font-bold text-slate-900 block">{item.id}</span>
                              <span className={`text-xs font-semibold ${sub.textClass}`}>{sub.name}</span>
                            </td>
                            <td className="p-3 text-xs font-semibold text-slate-600">{setObj.title}</td>
                            <td className="p-3 text-xs font-bold text-indigo-700">{item.standard}</td>
                            <td className="p-3 text-xs text-slate-700 max-w-xs"><div className="line-clamp-2">{item.question}</div></td>
                            <td className="p-3 text-center font-mono font-extrabold text-slate-900">
                              {item.pValue !== null ? item.pValue.toFixed(2) : '-'}
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${item.statusColor}`}>
                                {item.statusLabel}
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
        )}

        {/* ---------------- TAB 4: STUDENT ROSTER MANAGEMENT & INDIVIDUAL SCORES ---------------- */}
        {adminTab === 'students' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    จัดการฐานข้อมูลรายชื่อนักเรียน
                  </h2>
                  <p className="text-xs text-slate-500">
                    เพิ่มหรืออัปโหลดรายชื่อนักเรียนตามรูปแบบมาตรฐาน (รหัสนักเรียน, ชื่อ-สกุล, ชั้นเรียน, เลขที่) เพื่อใช้ยืนยันตัวตนก่อนเข้าสอบ
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setShowBulkStudentModal(true)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>นำเข้ารายชื่อตามรูปแบบ (CSV)</span>
                  </button>
                  <button
                    onClick={openCreateStudentModal}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>เพิ่มนักเรียนรายคน</span>
                  </button>
                </div>
              </div>

              {/* Search & Classroom Filter */}
              <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="ค้นหาชื่อ หรือ รหัสนักเรียน..."
                    value={adminStudentSearch}
                    onChange={(e) => setAdminStudentSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <select
                  value={adminClassroomFilter}
                  onChange={(e) => setAdminClassroomFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
                >
                  <option value="all">ทุกห้องเรียน ({students.length} คน)</option>
                  {classroomsList.map(c => (
                    <option key={c} value={c}>ชั้น {c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Students & Scores Table */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-extrabold text-slate-500 bg-slate-50">
                    <th className="p-3.5">เลขประจำตัว</th>
                    <th className="p-3.5">ชื่อ-นามสกุล</th>
                    <th className="p-3.5">ชั้นเรียน / เลขที่</th>
                    <th className="p-3.5 text-center">คณิตฯ</th>
                    <th className="p-3.5 text-center">วิทย์ฯ</th>
                    <th className="p-3.5 text-center">ภาษาไทย</th>
                    <th className="p-3.5 text-center">อังกฤษ</th>
                    <th className="p-3.5 text-center">เฉลี่ยรวม</th>
                    <th className="p-3.5 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredAdminStudents.map(st => {
                    const stRes = results.filter(r => r.studentId === st.id);
                    const getSubAvg = (subId: string) => {
                      const arr = stRes.filter(r => r.subject === subId);
                      if (arr.length === 0) return '-';
                      return `${Math.round(arr.reduce((a, b) => a + b.percentage, 0) / arr.length)}%`;
                    };
                    const totalAvg = stRes.length > 0
                      ? `${Math.round(stRes.reduce((a, b) => a + b.percentage, 0) / stRes.length)}%`
                      : 'ยังไม่สอบ';

                    return (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="p-3.5 font-mono text-xs font-bold text-slate-600">{st.studentCode}</td>
                        <td className="p-3.5 font-bold text-slate-900">{st.name}</td>
                        <td className="p-3.5 text-xs text-slate-600">
                          {st.classroom} (เลขที่ {st.number || '-'})
                        </td>
                        <td className="p-3.5 text-center font-semibold text-blue-700">{getSubAvg('math')}</td>
                        <td className="p-3.5 text-center font-semibold text-emerald-700">{getSubAvg('sci')}</td>
                        <td className="p-3.5 text-center font-semibold text-amber-700">{getSubAvg('thai')}</td>
                        <td className="p-3.5 text-center font-semibold text-purple-700">{getSubAvg('eng')}</td>
                        <td className="p-3.5 text-center">
                          <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold">
                            {totalAvg}
                          </span>
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap space-x-1">
                          <button
                            onClick={() => openEditStudentModal(st)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            title="แก้ไขข้อมูล"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteStudent(st.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            title="ลบรายชื่อ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ---------------- TAB 5: TEACHING RECOMMENDATIONS ---------------- */}
        {adminTab === 'recommendations' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-amber-500 to-orange-600 rounded-3xl p-6 text-white shadow-md">
              <div className="flex items-center gap-3 mb-2">
                <Lightbulb className="w-7 h-7 text-amber-200" />
                <h2 className="text-xl font-extrabold">ข้อเสนอแนะเพื่อพัฒนาการเรียนการสอนสำหรับครู (แยกตามตัวชี้วัด)</h2>
              </div>
              <p className="text-sm text-amber-50">
                วิเคราะห์เปรียบเทียบผลคะแนนจากชุดข้อสอบจริง O-NET และ Pre O-NET เพื่อชี้เป้าตัวชี้วัดที่ควรจัดกิจกรรมสอนซ่อมเสริมเร่งด่วน
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {teacherRecommendations.map((rec, idx) => {
                const sub = getSubjectObj(rec.subject);
                const isWeak = rec.accuracy < 60;
                return (
                  <div
                    key={idx}
                    className={`bg-white rounded-2xl border-2 p-5 shadow-sm space-y-3 ${
                      isWeak ? 'border-rose-200' : 'border-emerald-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${sub.lightBg} ${sub.textClass}`}>
                        {sub.icon} วิชา{sub.name}
                      </span>
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                        isWeak ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        ภาพรวมตอบถูก {rec.accuracy}%
                      </span>
                    </div>

                    <h3 className="font-extrabold text-slate-900 text-sm">
                      ตัวชี้วัด: {rec.standard}
                    </h3>

                    <div className="flex gap-3 text-xs">
                      <span className="bg-rose-50 text-rose-700 px-2.5 py-1 rounded-lg font-semibold">
                        ข้อสอบจริง O-NET: {rec.realAccuracy !== null ? `${rec.realAccuracy}%` : 'ไม่มีข้อมูล'}
                      </span>
                      <span className="bg-amber-50 text-amber-800 px-2.5 py-1 rounded-lg font-semibold">
                        Pre O-NET: {rec.preAccuracy !== null ? `${rec.preAccuracy}%` : 'ไม่มีข้อมูล'}
                      </span>
                    </div>

                    <div className={`p-3.5 rounded-xl text-xs leading-relaxed ${
                      isWeak ? 'bg-rose-50/70 text-rose-900' : 'bg-emerald-50/70 text-emerald-900'
                    }`}>
                      <strong>ข้อเสนอแนะสำหรับครูผู้สอน:</strong>{' '}
                      {isWeak
                        ? `อัตราการตอบถูกต่ำกว่าเกณฑ์มาตรฐาน (60%) ครูควรนำข้อสอบจริง O-NET ในตัวชี้วัดนี้มาวิเคราะห์ตัวลวงร่วมกับนักเรียน จัดคลินิกซ่อมเสริม และให้ฝึกทำโจทย์ประยุกต์เพิ่มเติม`
                        : `นักเรียนทำคะแนนได้ตามเกณฑ์เป้าหมาย ควรเสริมโจทย์วิเคราะห์ขั้นสูงจากชุดข้อสอบจริงปีล่าสุดเพื่อเพิ่มคะแนนเฉลี่ยของโรงเรียน`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ---------------- TAB 6: AI EXAM SEARCH (2566-2569) & BLUEPRINT 2569 GENERATOR ---------------- */}
        {adminTab === 'ai_studio' && (
          <ExamSearchAndGeneratorTab
            examSets={examSets}
            blueprintStandards={BLUEPRINT_STANDARDS_MATRIX}
            onImportQuestions={handleImportStudioQuestions}
          />
        )}

        {/* ---------------- TAB 7: LEADERBOARD & GAMIFICATION (3/1 vs 3/2) ---------------- */}
        {adminTab === 'leaderboard' && (
          <LeaderboardPanel students={students} results={results} />
        )}

        {/* ---------------- TAB 8: GOOGLE SHEETS CLOUD SYNC & BACKUP ---------------- */}
        {adminTab === 'sheets_sync' && (
          <GoogleSheetsSyncTab
            gasUrl={gasUrl}
            isSyncing={isSyncingSheets}
            lastSyncedAt={lastSyncedAt}
            syncError={syncError}
            currentData={{ examSets, students, questions, results }}
            onConnectAndPull={async (url) => {
              saveGasWebAppUrl(url);
              setGasUrl(url);
              await pullFromGoogleSheets(url);
            }}
            onPullFromSheets={async () => {
              await pullFromGoogleSheets(gasUrl);
            }}
            onPushToSheets={async () => {
              await pushSnapshotToSheets(undefined, gasUrl, 'ส่งข้อมูลทั้งหมดขึ้น Google Sheets เรียบร้อยแล้ว');
            }}
            onDisconnect={() => {
              saveGasWebAppUrl('');
              setGasUrl('');
              setSyncError(null);
              showToast('ตัดการเชื่อมต่อ Google Sheets แล้ว (เปลี่ยนเป็นบันทึกเฉพาะในเครื่อง)');
            }}
            onRestoreBackup={async (backup) => {
              localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
              setExamSets(backup.examSets as ExamSetItem[]);
              setStudents(backup.students as StudentItem[]);
              setQuestions(backup.questions as QuestionItem[]);
              setResults(backup.results as ExamResult[]);
              if (gasUrl) {
                await pushSnapshotToSheets(backup, gasUrl, 'กู้คืนไฟล์ Backup และซิงก์ขึ้น Google Sheets เรียบร้อยแล้ว');
              } else {
                showToast('กู้คืนข้อมูลจากไฟล์ Backup JSON เรียบร้อยแล้ว');
              }
            }}
            onNotify={(msg) => showToast(msg)}
          />
        )}
      </main>

      {/* ==================== MODALS FOR ADMIN ==================== */}

      {/* 0. Admin Reset / Clear Data Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-amber-600" />
                <span>จัดการล้าง / รีเซ็ตข้อมูลระบบ</span>
              </h3>
              <button type="button" onClick={() => setShowResetModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              เลือกรูปแบบที่ต้องการ {gasUrl ? '(จะซิงก์ไปยัง Google Sheets ให้อัตโนมัติ)' : ''}:
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void handleClearAllEmpty()}
                className="w-full p-3.5 rounded-2xl border-2 border-slate-800 bg-slate-900 hover:bg-slate-800 text-left transition-colors"
              >
                <div className="font-extrabold text-sm text-white">1. ล้างข้อมูลทั้งหมดให้ว่างเปล่า (0 รายการ)</div>
                <div className="text-xs text-slate-300 mt-0.5">
                  ลบชุดข้อสอบ ข้อสอบ รายชื่อนักเรียน และผลสอบทั้งหมดออกถาวร (ไม่คืนค่าตัวอย่างกลับมาเมื่อรีเฟรช)
                </div>
              </button>

              <button
                type="button"
                onClick={() => void handleResetExamsOnly()}
                className="w-full p-3.5 rounded-2xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-left transition-colors"
              >
                <div className="font-extrabold text-sm text-amber-900">2. คืนค่าเฉพาะคลังข้อสอบและชุดข้อสอบตัวอย่าง</div>
                <div className="text-xs text-amber-800 mt-0.5">
                  นำข้อสอบและชุดข้อสอบตัวอย่างกลับมา (เก็บรายชื่อนักเรียนและผลสอบเดิมไว้)
                </div>
              </button>

              <button
                type="button"
                onClick={() => void handleResetAllData()}
                className="w-full p-3.5 rounded-2xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-left transition-colors"
              >
                <div className="font-extrabold text-sm text-rose-900">3. รีเซ็ตทั้งระบบกลับเป็นข้อมูลตัวอย่างเริ่มต้น</div>
                <div className="text-xs text-rose-800 mt-0.5">
                  คืนค่าข้อสอบ ชุดข้อสอบ รายชื่อนักเรียนตัวอย่าง (ม.3/1 และ ม.3/2) และผลสอบตัวอย่างทั้งหมด
                </div>
              </button>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Create Exam Set Modal */}
      {showExamSetModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateExamSet} className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-extrabold text-lg text-slate-900">สร้างชุดข้อสอบใหม่ในฐานข้อมูล</h3>
              <button type="button" onClick={() => setShowExamSetModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ประเภทชุดข้อสอบ *</label>
              <select
                value={newSetForm.category}
                onChange={e => setNewSetForm({ ...newSetForm, category: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white font-semibold"
              >
                <option value="real_onet">ข้อสอบจริง O-NET (Real O-NET)</option>
                <option value="pre_onet">ข้อสอบ Pre O-NET</option>
                <option value="blueprint_bank">คลังข้อสอบเสริมตามตัวชี้วัด</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ปีการศึกษา</label>
                <input
                  type="text"
                  required
                  placeholder="2568"
                  value={newSetForm.year}
                  onChange={e => setNewSetForm({ ...newSetForm, year: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อชุดข้อสอบ *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น ข้อสอบจริง O-NET ปี 2568"
                  value={newSetForm.title}
                  onChange={e => setNewSetForm({ ...newSetForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">คำอธิบายชุดข้อสอบ</label>
              <input
                type="text"
                placeholder="รายละเอียดเพิ่มเติมสำหรับครูและนักเรียน"
                value={newSetForm.description}
                onChange={e => setNewSetForm({ ...newSetForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowExamSetModal(false)} className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100">
                ยกเลิก
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700">
                สร้างชุดข้อสอบ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. Bulk Upload Questions Modal */}
      {showBulkQuestionModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleBulkImportQuestions} className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-extrabold text-lg text-slate-900">อัปโหลดข้อสอบจำนวนมากเข้าฐานข้อมูล (JSON / CSV)</h3>
              <button
                type="button"
                onClick={() => {
                  setShowBulkQuestionModal(false);
                  setBulkUploadedFileInfo(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ชุดข้อสอบเริ่มต้น (หากในไฟล์ไม่ได้ระบุ) *</label>
                <select
                  value={bulkQuestionSetId}
                  onChange={e => {
                    const nextSet = e.target.value;
                    setBulkQuestionSetId(nextSet);
                    if (bulkUploadedFileInfo?.rawText) {
                      try {
                        const reparsed = parseJsonQuestionsImport(bulkUploadedFileInfo.rawText, {
                          defaultExamSetId: nextSet,
                          respectItemExamSetId: bulkRespectFileExamSet,
                          existingExamSets: examSets,
                        });
                        setBulkUploadedFileInfo({
                          ...bulkUploadedFileInfo,
                          parsed: reparsed,
                          error: null,
                        });
                      } catch {
                        // keep existing error state
                      }
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white font-semibold"
                >
                  {examSets.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs">
                  <Upload className="w-4 h-4" />
                  <span>เลือกไฟล์ .JSON / .CSV</span>
                  <input type="file" accept=".json,application/json,.csv,.txt" onChange={handleQuestionFileUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={downloadQuestionTemplateJSON}
                  className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>แม่แบบ JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadQuestionsAsJSON(bulkQuestionSetId)}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>ส่งออกชุดนี้ .JSON</span>
                </button>
                <button
                  type="button"
                  onClick={downloadQuestionTemplateCSV}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>แม่แบบ CSV</span>
                </button>
              </div>
            </div>

            {bulkUploadedFileInfo && (
              <div
                className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                  bulkUploadedFileInfo.error
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold">
                    ไฟล์ที่เลือก: {bulkUploadedFileInfo.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkUploadedFileInfo(null);
                      setBulkQuestionText('');
                    }}
                    className="text-[11px] font-bold underline hover:opacity-80"
                  >
                    ล้างไฟล์
                  </button>
                </div>
                {bulkUploadedFileInfo.error ? (
                  <div>{bulkUploadedFileInfo.error}</div>
                ) : bulkUploadedFileInfo.parsed ? (
                  <div className="space-y-1">
                    <div className="font-bold">
                      ตรวจพบข้อสอบพร้อมนำเข้าครบทั้งหมด{' '}
                      <span className="text-base font-extrabold text-emerald-700">
                        {bulkUploadedFileInfo.parsed.questions.length}
                      </span>{' '}
                      ข้อ
                      {bulkUploadedFileInfo.parsed.skippedCount > 0 && (
                        <span className="text-amber-700 ml-1">
                          (ข้ามรายการที่ไม่มีโจทย์ {bulkUploadedFileInfo.parsed.skippedCount} ข้อ)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-emerald-800">
                      {formatImportSummaryText(bulkUploadedFileInfo.parsed)}
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bulkRespectFileExamSet}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setBulkRespectFileExamSet(checked);
                    if (bulkUploadedFileInfo?.rawText) {
                      try {
                        const reparsed = parseJsonQuestionsImport(bulkUploadedFileInfo.rawText, {
                          defaultExamSetId: bulkQuestionSetId,
                          respectItemExamSetId: checked,
                          existingExamSets: examSets,
                        });
                        setBulkUploadedFileInfo({
                          ...bulkUploadedFileInfo,
                          parsed: reparsed,
                          error: null,
                        });
                      } catch {
                        // ignore
                      }
                    }
                  }}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span className="font-semibold text-slate-700">
                  ใช้รหัสชุดข้อสอบ (<code>examSetId</code>) ตามในไฟล์ JSON
                </span>
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bulkReplaceTargetSet}
                  onChange={(e) => setBulkReplaceTargetSet(e.target.checked)}
                  className="rounded border-slate-300 text-rose-600"
                />
                <span className="font-semibold text-slate-700">
                  แทนที่ข้อสอบเดิมในชุดเป้าหมาย (แทนการเพิ่มต่อท้าย)
                </span>
              </label>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
              <div>
                <strong>รูปแบบ JSON:</strong> รองรับทั้ง Array <code>[...]</code>, Object <code>{'{ "questions": [...] }'}</code> หรือแยกตามรายวิชา <code>{'{ "thai": [...], "math": [...] }'}</code> และครบทั้ง 8 รูปแบบ O-NET 68 (<code>mc</code>, <code>numeric</code>, <code>true_false</code>, <code>ordering</code>, <code>complex_mc</code>, <code>subjective_essay</code>, <code>dnd</code>, <code>dropdown</code>) ไม่จำกัดจำนวนข้อ
              </div>
              <div>
                <strong>รูปแบบ CSV (สำหรับปรนัย):</strong> รหัสวิชา(math/sci/thai/eng), มาตรฐานตัวชี้วัด, คำถาม, ตัวเลือก1, ตัวเลือก2, ตัวเลือก3, ตัวเลือก4, ข้อที่ถูก(1-4), คำอธิบายเฉลย
              </div>
            </div>

            <textarea
              rows={6}
              required={!bulkUploadedFileInfo}
              placeholder={
                bulkUploadedFileInfo && !bulkQuestionText
                  ? `ไฟล์ ${bulkUploadedFileInfo.name} ขนาดใหญ่ถูกโหลดเข้าหน่วยความจำครบทุกข้อแล้ว กดยืนยันนำเข้าด้านล่างได้เลย`
                  : 'วางโค้ด JSON (เช่น [{...}] หรือ {"questions":[...]}) หรือ CSV ที่นี่ หรือกดปุ่ม "เลือกไฟล์ .JSON / .CSV" ด้านบน'
              }
              value={bulkQuestionText}
              onChange={e => {
                setBulkUploadedFileInfo(null);
                setBulkQuestionText(e.target.value);
              }}
              className="w-full p-3.5 border border-slate-300 rounded-2xl text-xs font-mono"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowBulkQuestionModal(false);
                  setBulkUploadedFileInfo(null);
                }}
                className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100"
              >
                ยกเลิก
              </button>
              <button type="submit" className="px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700">
                ยืนยันนำเข้าข้อสอบทั้งหมด{bulkUploadedFileInfo?.parsed ? ` (${bulkUploadedFileInfo.parsed.questions.length} ข้อ)` : ''}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. Single Question Add/Edit Modal */}
      {showQuestionModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSaveQuestion} className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-extrabold text-lg text-slate-900">
                {editingQuestion ? 'แก้ไขข้อสอบ' : 'เพิ่มข้อสอบใหม่เข้าฐานข้อมูล'}
              </h3>
              <button type="button" onClick={() => setShowQuestionModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ชุดข้อสอบ (ข้อสอบจริง / Pre O-NET) *</label>
                <select
                  value={qForm.examSetId}
                  onChange={e => setQForm({ ...qForm, examSetId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white font-semibold"
                >
                  {examSets.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">รายวิชา *</label>
                <select
                  value={qForm.subject}
                  onChange={e => {
                    const nextSub = e.target.value;
                    const firstStd =
                      BLUEPRINT_STANDARDS_MATRIX.find((b) => b.subject === nextSub)?.standard || qForm.standard;
                    setQForm({ ...qForm, subject: nextSub, standard: firstStd });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  {SUBJECTS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>

            {/* Live O-NET 2568 Quota Guidance inside Add/Edit Modal */}
            {(() => {
              const targetSetObj = examSets.find((s) => s.id === qForm.examSetId);
              const subKey = qForm.subject as 'thai' | 'math' | 'sci' | 'eng';
              const spec68 = getOnet2568Spec(subKey);
              if (!spec68 || !targetSetObj || !isRealOnet2568ExamSet(targetSetObj)) return null;
              const quota = computeOnet2568QuotaStatus(questions, targetSetObj.id, subKey);
              return (
                <div className="p-3.5 rounded-2xl bg-indigo-50/80 border border-indigo-200 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-indigo-900">
                      เกณฑ์โครงสร้างข้อสอบจริง O-NET ปี 68 ({spec68.subjectName}: {quota.currentTotal}/{quota.targetTotal} ข้อ)
                    </span>
                    <span className="text-[11px] font-bold text-indigo-700">
                      คลิกรูปแบบด้านล่างเพื่อเลือกสร้างให้ตรงผัง
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {quota.formats.map((f) => (
                      <button
                        key={f.type}
                        type="button"
                        onClick={() =>
                          setQForm((prev) => ({
                            ...prev,
                            type: f.type,
                            maxScore: f.type === 'subjective_essay' ? 30 : 1,
                            essayParts:
                              f.type === 'subjective_essay' && (!prev.essayParts || prev.essayParts.length === 0)
                                ? createDefaultEssayParts()
                                : prev.essayParts,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                          qForm.type === f.type
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : f.isComplete
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-white text-slate-800 border-indigo-200 hover:bg-indigo-100'
                        }`}
                      >
                        {f.shortLabel}: {f.current}/{f.count} {f.isComplete ? '✓' : `(ขาด ${f.remaining})`}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">รูปแบบข้อสอบ *</label>
                <select
                  value={qForm.type}
                  onChange={e => setQForm({ ...qForm, type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white font-semibold"
                >
                  <option value="mc">ปรนัย 4 ตัวเลือก 1 คำตอบ (Multiple Choice)</option>
                  <option value="numeric">ระบายคำตอบที่เป็นตัวเลข (คณิตศาสตร์)</option>
                  <option value="true_false">ถูก-ผิด (คณิตศาสตร์)</option>
                  <option value="ordering">เรียงลำดับ (วิทยาศาสตร์ / ภาษาอังกฤษ)</option>
                  <option value="complex_mc">ปรนัยเลือกตอบเชิงซ้อน (วิทยาศาสตร์)</option>
                  <option value="subjective_essay">อัตนัย 2 ข้อย่อย: 30.1 ย่อความ + 30.2 ความคิดเห็น (ไทย)</option>
                  <option value="dnd">ลากวางจับคู่ (Drag &amp; Drop)</option>
                  <option value="dropdown">เลือกเติมคำ (Dropdown)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ตัวชี้วัดและเนื้อหา O-NET ปี 66–68 *</label>
                <input
                  type="text"
                  required
                  list="blueprint-standards-list"
                  placeholder="เช่น ค 1.1 ม.3/1 (เลขยกกำลัง)"
                  value={qForm.standard}
                  onChange={e => setQForm({ ...qForm, standard: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <datalist id="blueprint-standards-list">
                  {(ONET_66_68_OFFICIAL_CONTENT[qForm.subject as 'thai' | 'math' | 'sci' | 'eng'] || []).map(b => (
                    <option key={b.standard} value={b.standard}>{b.topic} (ปี {b.years})</option>
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">คำถาม / คำชี้แจง / บทความ *</label>
              <textarea
                rows={qForm.type === 'subjective_essay' ? 4 : 2}
                required
                value={qForm.question}
                onChange={e => setQForm({ ...qForm, question: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            {qForm.type === 'mc' && (
              <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <label className="block text-xs font-bold text-slate-700">ตัวเลือก ก - ง (คลิกเลือกข้อที่ถูก):</label>
                {qForm.options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correctOpt"
                      checked={Number(qForm.correctAnswer) === idx}
                      onChange={() => setQForm({ ...qForm, correctAnswer: idx })}
                    />
                    <input
                      type="text"
                      required
                      placeholder={`ตัวเลือกที่ ${idx + 1}`}
                      value={opt}
                      onChange={e => {
                        const next = [...qForm.options];
                        next[idx] = e.target.value;
                        setQForm({ ...qForm, options: next });
                      }}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                ))}
              </div>
            )}

            {qForm.type === 'numeric' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-blue-50/70 p-4 rounded-2xl border border-blue-200">
                <div>
                  <label className="block text-xs font-bold text-blue-900 mb-1">คำตอบที่เป็นตัวเลขที่ถูกต้อง *</label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น 24 หรือ 12.5"
                    value={qForm.numericAnswer}
                    onChange={(e) => setQForm({ ...qForm, numericAnswer: e.target.value })}
                    className="w-full px-3 py-2 border border-blue-300 rounded-xl text-sm font-mono font-bold bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-blue-900 mb-1">ค่าคลาดเคลื่อนทศนิยมที่ยอมรับได้</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={qForm.numericTolerance}
                    onChange={(e) => setQForm({ ...qForm, numericTolerance: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-blue-300 rounded-xl text-sm bg-white"
                  />
                </div>
              </div>
            )}

            {qForm.type === 'true_false' && (
              <div className="space-y-2.5 bg-cyan-50/70 p-4 rounded-2xl border border-cyan-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-cyan-900">รายการข้อความ ถูก-ผิด:</label>
                  <button
                    type="button"
                    onClick={() =>
                      setQForm({
                        ...qForm,
                        trueFalseItems: [
                          ...qForm.trueFalseItems,
                          { id: `tf${Date.now()}`, statement: '', correct: true },
                        ],
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-cyan-700 text-white text-xs font-bold"
                  >
                    + เพิ่มข้อความย่อย
                  </button>
                </div>
                {qForm.trueFalseItems.map((tf, idx) => (
                  <div key={tf.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <input
                      type="text"
                      required
                      placeholder={`ข้อความที่ ${idx + 1}`}
                      value={tf.statement}
                      onChange={(e) => {
                        const next = [...qForm.trueFalseItems];
                        next[idx] = { ...next[idx], statement: e.target.value };
                        setQForm({ ...qForm, trueFalseItems: next });
                      }}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                    <select
                      value={tf.correct ? 'true' : 'false'}
                      onChange={(e) => {
                        const next = [...qForm.trueFalseItems];
                        next[idx] = { ...next[idx], correct: e.target.value === 'true' };
                        setQForm({ ...qForm, trueFalseItems: next });
                      }}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-bold bg-white"
                    >
                      <option value="true">เฉลย: ถูก</option>
                      <option value="false">เฉลย: ผิด</option>
                    </select>
                    {qForm.trueFalseItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQForm({
                            ...qForm,
                            trueFalseItems: qForm.trueFalseItems.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {qForm.type === 'ordering' && (
              <div className="space-y-2 bg-violet-50/70 p-4 rounded-2xl border border-violet-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-violet-900">
                    ลำดับที่ถูกต้องจาก 1 ➔ {qForm.orderItems.length} (ระบบจะสลับลำดับให้อัตโนมัติตอนนักเรียนสอบ):
                  </label>
                  <button
                    type="button"
                    onClick={() => setQForm({ ...qForm, orderItems: [...qForm.orderItems, ''] })}
                    className="px-2.5 py-1 rounded-lg bg-violet-700 text-white text-xs font-bold"
                  >
                    + เพิ่มลำดับ
                  </button>
                </div>
                {qForm.orderItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-violet-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      required
                      placeholder={`ขั้นตอน / ประโยคลำดับที่ ${idx + 1}`}
                      value={item}
                      onChange={(e) => {
                        const next = [...qForm.orderItems];
                        next[idx] = e.target.value;
                        setQForm({ ...qForm, orderItems: next });
                      }}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                    {qForm.orderItems.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQForm({
                            ...qForm,
                            orderItems: qForm.orderItems.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {qForm.type === 'complex_mc' && (
              <div className="space-y-2 bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-emerald-900">
                    ตัวเลือกปรนัยเชิงซ้อน (ติ๊กถูกทุกข้อที่เป็นคำตอบที่ถูกต้อง):
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setQForm({
                        ...qForm,
                        complexOptions: [
                          ...qForm.complexOptions,
                          { id: `c${Date.now()}`, text: '', isCorrect: false },
                        ],
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-bold"
                  >
                    + เพิ่มตัวเลือก
                  </button>
                </div>
                {qForm.complexOptions.map((opt, idx) => (
                  <div key={opt.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={opt.isCorrect}
                      onChange={(e) => {
                        const next = [...qForm.complexOptions];
                        next[idx] = { ...next[idx], isCorrect: e.target.checked };
                        setQForm({ ...qForm, complexOptions: next });
                      }}
                      className="w-4 h-4 rounded text-emerald-600"
                    />
                    <input
                      type="text"
                      required
                      placeholder={`ตัวเลือกที่ ${idx + 1}`}
                      value={opt.text}
                      onChange={(e) => {
                        const next = [...qForm.complexOptions];
                        next[idx] = { ...next[idx], text: e.target.value };
                        setQForm({ ...qForm, complexOptions: next });
                      }}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                ))}
              </div>
            )}

            {qForm.type === 'subjective_essay' && (
              <div className="space-y-3 bg-amber-50/70 p-4 rounded-2xl border border-amber-200">
                <div className="text-xs font-extrabold text-amber-900">
                  รายละเอียดข้อสอบอัตนัย (แบ่ง 2 ข้อย่อยตามโครงสร้าง O-NET ภาษาไทย ข้อ 30):
                </div>
                {qForm.essayParts.map((part, pIdx) => (
                  <div key={part.id} className="p-3 bg-white rounded-xl border border-amber-200 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="block text-[11px] font-bold text-slate-600 mb-0.5">ชื่อข้อย่อย *</label>
                        <input
                          type="text"
                          required
                          value={part.label}
                          onChange={(e) => {
                            const next = [...qForm.essayParts];
                            next[pIdx] = { ...next[pIdx], label: e.target.value };
                            setQForm({ ...qForm, essayParts: next });
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-0.5">คะแนนเต็ม *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={part.maxScore}
                          onChange={(e) => {
                            const next = [...qForm.essayParts];
                            next[pIdx] = { ...next[pIdx], maxScore: Number(e.target.value) || 10 };
                            setQForm({ ...qForm, essayParts: next });
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-bold"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-0.5">คำสั่งข้อย่อย *</label>
                      <textarea
                        rows={2}
                        required
                        value={part.prompt}
                        onChange={(e) => {
                          const next = [...qForm.essayParts];
                          next[pIdx] = { ...next[pIdx], prompt: e.target.value };
                          setQForm({ ...qForm, essayParts: next });
                        }}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-0.5">แนวทางการตรวจให้คะแนน</label>
                      <input
                        type="text"
                        value={part.sampleGuideline}
                        onChange={(e) => {
                          const next = [...qForm.essayParts];
                          next[pIdx] = { ...next[pIdx], sampleGuideline: e.target.value };
                          setQForm({ ...qForm, essayParts: next });
                        }}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {qForm.type === 'dnd' && (
              <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <label className="block text-xs font-bold text-slate-700">คู่คำตอบที่ถูกต้อง (ซ้าย ➔ ขวา):</label>
                {qForm.pairs.map((p, idx) => (
                  <div key={p.id} className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder={`หัวข้อซ้าย ${idx + 1}`}
                      value={p.left}
                      onChange={e => {
                        const next = [...qForm.pairs];
                        next[idx].left = e.target.value;
                        setQForm({ ...qForm, pairs: next });
                      }}
                      className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                    <input
                      type="text"
                      required
                      placeholder={`คำตอบคู่กัน ${idx + 1}`}
                      value={p.right}
                      onChange={e => {
                        const next = [...qForm.pairs];
                        next[idx].right = e.target.value;
                        setQForm({ ...qForm, pairs: next });
                      }}
                      className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                ))}
              </div>
            )}

            {qForm.type === 'dropdown' && (
              <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ข้อความโจทย์ (ใช้ [blank1] และ [blank2] แทนช่องว่าง):
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={qForm.template}
                    onChange={e => setQForm({ ...qForm, template: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  />
                </div>
                {qForm.blanks.map((b, bIdx) => (
                  <div key={b.id} className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                    <div className="text-xs font-bold text-indigo-700">ตั้งค่าตัวเลือกสำหรับ [{b.id}]</div>
                    <div className="grid grid-cols-3 gap-2">
                      {b.options.map((opt, oIdx) => (
                        <input
                          key={oIdx}
                          type="text"
                          required
                          placeholder={`ตัวเลือก ${oIdx + 1}`}
                          value={opt}
                          onChange={e => {
                            const nextBlanks = [...qForm.blanks];
                            nextBlanks[bIdx].options[oIdx] = e.target.value;
                            setQForm({ ...qForm, blanks: nextBlanks });
                          }}
                          className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-slate-600">คำตอบที่ถูก:</span>
                      <select
                        value={b.correct}
                        onChange={e => {
                          const nextBlanks = [...qForm.blanks];
                          nextBlanks[bIdx].correct = e.target.value;
                          setQForm({ ...qForm, blanks: nextBlanks });
                        }}
                        className="px-2.5 py-1 border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="">-- เลือกคำตอบที่ถูก --</option>
                        {b.options.map((o, i) => o && <option key={i} value={o}>{o}</option>)}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">คำอธิบายเฉลยละเอียด</label>
              <textarea
                rows={2}
                required
                value={qForm.explanation}
                onChange={e => setQForm({ ...qForm, explanation: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowQuestionModal(false)} className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100">
                ยกเลิก
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700">
                บันทึกข้อสอบ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. Single Student Add/Edit Modal */}
      {showStudentModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveStudent} className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-extrabold text-lg text-slate-900">
                {editingStudent ? 'แก้ไขข้อมูลนักเรียน' : 'เพิ่มรายชื่อนักเรียนใหม่'}
              </h3>
              <button type="button" onClick={() => setShowStudentModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">รหัสนักเรียน *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น 66401"
                  value={studentForm.studentCode}
                  onChange={e => setStudentForm({ ...studentForm, studentCode: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">เลขที่ *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={studentForm.number}
                  onChange={e => setStudentForm({ ...studentForm, number: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">คำนำหน้า-ชื่อ-นามสกุล *</label>
              <input
                type="text"
                required
                placeholder="เช่น เด็กหญิงณัฐณิชา ใจดี"
                value={studentForm.name}
                onChange={e => setStudentForm({ ...studentForm, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ชั้นเรียน *</label>
              <input
                type="text"
                required
                placeholder="เช่น ม.3/1"
                value={studentForm.classroom}
                onChange={e => setStudentForm({ ...studentForm, classroom: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowStudentModal(false)} className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100">
                ยกเลิก
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700">
                บันทึกข้อมูลนักเรียน
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 5. Bulk Student Import Modal */}
      {showBulkStudentModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleBulkImportStudents} className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-extrabold text-lg text-slate-900">นำเข้ารายชื่อนักเรียนตามรูปแบบที่กำหนด</h3>
              <button type="button" onClick={() => setShowBulkStudentModal(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-700">
                <strong>รูปแบบมาตรฐาน:</strong> <code>รหัสนักเรียน, คำนำหน้า-ชื่อ-นามสกุล, ชั้นเรียน, เลขที่</code>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={downloadStudentTemplateCSV}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>โหลดแม่แบบ CSV</span>
                </button>
                <label className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>เลือกไฟล์ CSV</span>
                  <input type="file" accept=".csv,.txt" onChange={handleStudentFileUpload} className="hidden" />
                </label>
              </div>
            </div>

            <textarea
              rows={6}
              required
              placeholder={'66401,เด็กชายอนันต์ วงศ์ใหญ่,ม.3/1,1\n66402,เด็กหญิงกมลวรรณ ใจงาม,ม.3/1,2\n66403,เด็กชายธีรภัทร สุขสันต์,ม.3/2,1'}
              value={bulkStudentText}
              onChange={e => setBulkStudentText(e.target.value)}
              className="w-full p-3.5 border border-slate-300 rounded-2xl text-xs font-mono"
            />

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowBulkStudentModal(false)} className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100">
                ยกเลิก
              </button>
              <button type="submit" className="px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700">
                นำเข้ารายชื่อนักเรียน
              </button>
            </div>
          </form>
        </div>
      )}
      {/* 6. PDF Upload & AI Analysis Modal */}
      <PdfAnalyzeModal
        isOpen={showPdfModal}
        examSets={examSets}
        onClose={() => setShowPdfModal(false)}
        onImportQuestions={handleImportPdfQuestions}
      />
    </div>
  );
}

export default ONETPrepSystem;