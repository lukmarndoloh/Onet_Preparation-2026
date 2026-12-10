import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen, Users, Clock, CheckCircle2, XCircle,
  BarChart3, Trash2, Edit3, Search, ChevronRight,
  ChevronLeft, Flag, RotateCcw, Download, Printer, Sparkles,
  GraduationCap, ShieldCheck, ArrowRight,
  FileText, TrendingUp, UserPlus, LogOut, LayoutDashboard,
  Lightbulb, Target, GripVertical, Upload, Database,
  FileSpreadsheet, Trophy, Flame,
  Cloud, RefreshCw
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, LineChart, Line
} from 'recharts';
import type { StudioQuestionItem } from './ExamSearchAndGeneratorTab';
import {
  CustomExamBuilderTab,
  type SaveCustomExamPayload,
} from './CustomExamBuilderTab';
import { BlueprintGeneratorPanel } from './BlueprintGeneratorPanel';
import { ExamStructureAnalysisTab } from './ExamStructureAnalysisTab';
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
  buildMissingOnetQuestionsForYear,
  buildStarterTeacherPracticeQuestions,
  formatOnetScoreDisplay,
  getOnet2568EngPartForItem,
  getOnetOfficialSpecForYear,
  getQuestionTypeLabel,
  getSubjectOfficialQuestionCount,
  isOnet2568EngScoringRule,
  MAX_CUSTOM_EXAM_QUESTIONS,
  ONET_2568_BLUEPRINT_SPEC,
  ONET_2568_ENG_DURATION_MINUTES,
  ONET_2568_ENG_PARTS_SPEC,
  ONET_2568_ENG_POINTS_PER_ITEM,
  ONET_2568_ENG_TOTAL_SCORE,
  ONET_EXAM_DURATION_MINUTES,
  ONET_EXAM_DURATION_SECONDS,
  PRACTICE_EXAM_DURATION_MINUTES,
  PRACTICE_EXAM_DURATION_SECONDS,
  PRACTICE_EXAM_QUESTION_COUNT,
  PRE_ONET_2569_SPEC,
  type OnetQuestionData,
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
import {
  ENGLISH_2568_CUSTOM_QUESTIONS,
  ENGLISH_2568_REAL_SET_ID,
} from '../data/english2568CustomExam';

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
  subject?: string;
  title: string;
  description?: string;
  hiddenFromStudent?: boolean;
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
  onet2568Standards: { code: string; desc: string }[];
  preOnet2569Standards: { code: string; desc: string }[];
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

const BLUEPRINT_GUIDES: Record<'math' | 'sci' | 'thai' | 'eng', BlueprintGuide> = {
  math: {
    title: 'กลุ่มสาระการเรียนรู้คณิตศาสตร์ ม.3',
    onet2568Standards: [
      { code: 'ค 1.1–1.2 ม.3', desc: 'เลขยกกำลัง การแยกตัวประกอบพหุนาม และกราฟฟังก์ชันกำลังสอง (พาราโบลา)' },
      { code: 'ค 1.3 ม.3/1-3', desc: 'อสมการเชิงเส้นตัวแปรเดียว สมการกำลังสอง และระบบสมการเชิงเส้นสองตัวแปร (ออกทั้งปรนัยและระบายตัวเลข)' },
      { code: 'ค 2.1–2.2 ม.3', desc: 'พื้นที่ผิวและปริมาตร (พีระมิด กรวย ทรงกลม) ความคล้าย อัตราส่วนตรีโกณมิติ และทฤษฎีบทวงกลม' },
      { code: 'ค 3.1–3.2 ม.3', desc: 'การแปลความหมายแผนภาพกล่อง (Box Plot) และความน่าจะเป็น (รวมข้อสอบถูก-ผิด 1 ข้อ)' },
    ],
    preOnet2569Standards: [
      { code: 'ค 1.1–1.3 ม.3', desc: 'โจทย์ประยุกต์เลขยกกำลัง ระบบสมการ อสมการ และฟังก์ชันกำลังสองในสถานการณ์จริง' },
      { code: 'ค 2.1–2.2 ม.3', desc: 'ประยุกต์พื้นที่ผิว-ปริมาตร ตรีโกณมิติ และสมบัติวงกลมผ่านรูปแบบเติมคำและจับคู่สัมพันธ์' },
      { code: 'ค 3.1–3.2 ม.3', desc: 'วิเคราะห์ข้อมูลเชิงสถิติ แผนภาพกล่อง และความน่าจะเป็นเชิงซ้อนสำหรับเตรียมความพร้อมสนามสอบ 2569' },
    ],
    formulas: [
      'ปริมาตรพีระมิด/กรวย = (1/3) × พื้นที่ฐาน × สูง',
      'ปริมาตรทรงกลม = (4/3)πr³ | พื้นที่ผิวทรงกลม = 4πr²',
      'ตรีโกณมิติ: sin = ข้าม/ฉาก, cos = ชิด/ฉาก, tan = ข้าม/ชิด',
      'สูตรสมการกำลังสอง ax² + bx + c = 0 : x = [-b ± √(b² - 4ac)] / 2a',
    ],
  },
  sci: {
    title: 'กลุ่มสาระการเรียนรู้วิทยาศาสตร์และเทคโนโลยี ม.3',
    onet2568Standards: [
      { code: 'ว 1.1–1.3 ม.3', desc: 'ระบบนิเวศ โซ่อาหาร กฎ 10% พันธุศาสตร์เมนเดล และการแบ่งเซลล์ไมโทซิส/ไมโอซิส' },
      { code: 'ว 2.1–2.3 ม.3', desc: 'วัสดุพอลิเมอร์-เซรามิก ปฏิกิริยาเคมี แรง คลื่น แสง เลนส์ วงจรไฟฟ้า และกำลังไฟฟ้า' },
      { code: 'ว 3.1–3.2 ม.3', desc: 'ระบบสุริยะ ฤดูกาล ข้างขึ้นข้างแรม น้ำขึ้นน้ำลง และเทคโนโลยีอวกาศ' },
      { code: 'ว 4.2 ม.3/1', desc: 'วิทยาการคำนวณ อัลกอริทึม และเหตุผลเชิงตรรกะ (มีข้อสอบเรียงลำดับและเลือกตอบเชิงซ้อนในข้อสอบปี 68)' },
    ],
    preOnet2569Standards: [
      { code: 'ว 1.1–1.3 ม.3', desc: 'วิเคราะห์ความสัมพันธ์ในระบบนิเวศและโจทย์ถ่ายทอดลักษณะทางพันธุกรรมเชิงซ้อน' },
      { code: 'ว 2.1–2.3 ม.3', desc: 'ทดลองเสมือนเรื่องไฟฟ้าในบ้าน พลังงานไฟฟ้า กฎของโอห์ม และการหักเหของแสงผ่านเลนส์' },
      { code: 'ว 3.1 & ว 4.2 ม.3', desc: 'ปรากฏการณ์ทางดาราศาสตร์ น้ำขึ้น-น้ำลง และการออกแบบขั้นตอนวิธี (Algorithm) เชิงตรรกะ' },
    ],
    formulas: [
      'กฎของโอห์ม: V = IR | กำลังไฟฟ้า: P = VI = I²R',
      'พลังงานไฟฟ้า (หน่วย/ยูนิต) = [กำลังไฟฟ้า (วัตต์) × ชั่วโมง] / 1000',
      'อัตราเร็วคลื่น: v = fλ (ความถี่ × ความยาวคลื่น)',
      'การถ่ายทอดพลังงานในโซ่อาหาร: กฎ 10% (ส่งต่อพลังงานไปลำดับถัดไปเพียง 10%)',
    ],
  },
  thai: {
    title: 'กลุ่มสาระการเรียนรู้ภาษาไทย ม.3',
    onet2568Standards: [
      { code: 'ท 1.1 ม.3/3,5', desc: 'การอ่านจับใจความ แยกข้อเท็จจริง-ข้อคิดเห็น และตีความเจตนาผู้เขียน (ข้อ 1–29)' },
      { code: 'ท 2.1 ม.3/4,7', desc: 'อัตนัย 30 คะแนน: ข้อ 30.1 เขียนย่อความ (10 คะแนน) และข้อ 30.2 แสดงความคิดเห็น (20 คะแนน)' },
      { code: 'ท 4.1 ม.3/1-5', desc: 'คำยืมภาษาต่างประเทศ คำสมาส-สนธิ ประโยคซับซ้อน และการใช้ระดับภาษาให้ถูกต้อง' },
      { code: 'ท 5.1 ม.3/1-4', desc: 'โวหารภาพพจน์ รสวรรณคดี และการวิเคราะห์คุณค่าวรรณคดีและวรรณกรรม' },
    ],
    preOnet2569Standards: [
      { code: 'ท 1.1 & ท 3.1 ม.3', desc: 'การอ่านวิเคราะห์สื่อหลากหลายรูปแบบ จับใจความสำคัญ และการประเมินความน่าเชื่อถือสาร' },
      { code: 'ท 2.1 ม.3/4,7', desc: 'ฝึกเขียนย่อความและแสดงความคิดเห็นเชิงเหตุผลตามเกณฑ์การให้คะแนน สทศ. (ข้อ 30.1 + 30.2)' },
      { code: 'ท 4.1 & ท 5.1 ม.3', desc: 'จำแนกคำสมาส-สนธิ คำยืม ระดับภาษา และวิเคราะห์ภาพพจน์ผ่านรูปแบบลากวางจับคู่และเติมคำ' },
    ],
    formulas: [
      'คำสมาส: บาลี+สันสกฤต ชนกัน ไม่แทรกสระ อ่านออกเสียงพยางค์ท้ายคำหน้า',
      'คำสนธิ: การกลมกลืนเสียง (สระสนธิ, พยัญชนะสนธิ, นิคหิตสนธิ)',
      'โวหารภาพพจน์: อุปมา (เหมือน/ดุจ), อุปลักษณ์ (เป็น/คือ), บุคลาธิษฐาน (สิ่งไม่มีชีวิตทำกิริยาคน), อติพจน์ (กล่าวเกินจริง)',
    ],
  },
  eng: {
    title: 'กลุ่มสาระการเรียนรู้ภาษาต่างประเทศ (ภาษาอังกฤษ) ม.3',
    onet2568Standards: [
      {
        code: 'โครงสร้างคะแนนหลัก (ปี 2568)',
        desc: '32 ข้อ • เวลา 90 นาที • คะแนนเต็ม 100.00 (ข้อละ 3.125 คะแนนเท่ากันทุกข้อ ไม่มีติดลบ • รายงานผลทศนิยม 2 ตำแหน่ง)',
      },
      {
        code: 'Part 1: Listening & Speaking (ต 1.2 ม.3/1)',
        desc: 'ข้อที่ 1–9 (9 ข้อ = 28.125 คะแนน): Situational Dialogues และการเลือกใช้สำนวนในบริบท',
      },
      {
        code: 'Part 2: Reading (ต 1.1 ม.3/3-4)',
        desc: 'ข้อที่ 10–23 (14 ข้อ = 43.75 คะแนน): ข้อ 10 เลือกเติมคำ (Dropdown 6 ข้อย่อย 10.1–10.6) เรื่อง How to Make Beef Burger (3.125 คะแนนเต็มเมื่อเลือก D-A-B-C-F-E ถูกครบทุกข้อย่อย ผิดแม้แต่ข้อย่อยเดียวได้ 0), ข้อ 11 บรรยายภาพ และข้อ 12–23 บทความข่าว/สารคดี',
      },
      {
        code: 'Part 3: Writing (ต 1.3 & ต 2.2 ม.3)',
        desc: 'ข้อที่ 24–32 (9 ข้อ = 28.125 คะแนน): Cloze Test จากแผนภูมิ (Charts), Tenses, Relative Clauses และ Connectors',
      },
      {
        code: 'สัดส่วนตาม Test Blueprint (ปี 2568)',
        desc: 'ปรนัย 4 ตัวเลือก 31 ข้อ × 3.125 = 96.875 คะแนน • เลือกเติมคำ Dropdown (6 ข้อย่อย) 1 ข้อ × 3.125 = 3.125 คะแนน',
      },
    ],
    preOnet2569Standards: [
      { code: 'ต 1.1–1.2 ม.3', desc: 'Situational Dialogues, Signs & Notices, และการตีความแผนภูมิ/บทความข่าวสารในชีวิตประจำวัน' },
      { code: 'ต 1.3 & ต 2.1-2.2', desc: 'Grammar & Writing (If-Clause, Passive Voice, Tenses, Ordering) เพื่อเตรียมสอบ O-NET ปี 2569' },
    ],
    formulas: [
      'สูตรคำนวณคะแนน O-NET อังกฤษ 2568 = จำนวนข้อที่ทำถูกทั้งหมด × 3.125 (เต็ม 100.00 คะแนน รายงานทศนิยม 2 ตำแหน่ง)',
      'เงื่อนไขพิเศษข้อ 10 (Dropdown 6 ข้อย่อย): ต้องเลือก D - A - B - C - F - E ถูกครบทั้ง 6 ข้อย่อย = 3.125 คะแนน (ผิดข้อย่อยเดียว = 0 คะแนน)',
      'If-Clause Type 1 (เป็นไปได้): If + Present Simple, S + will + V.inf | Type 2: If + Past Simple (were), S + would + V.inf',
      'Passive Voice (ถูกกระทำ): S + Verb to be + V.3 | Present Perfect: S + has/have + V.3 (since / for)',
    ],
  },
};

// ชุดข้อสอบ (Exam Sets) เริ่มต้นในฐานข้อมูล: ชุดฝึกฝน (ครูสร้าง), ข้อสอบจริง O-NET ปี 2566–2568 และ Pre O-NET ปี 2569
const INITIAL_EXAM_SETS: ExamSetItem[] = [
  {
    id: 'SET-TEACHER-PRACTICE',
    category: 'practice',
    year: '2566-2569',
    title: 'ชุดฝึกฝนทำข้อสอบ (ครูสร้างจากฐานข้อมูล)',
    description: 'ระบบกำหนดชุดละ 20 ข้อ • จับเวลา 40 นาที (ใช้ข้อสอบที่ครูสร้างอ้างอิงมาตรฐาน O-NET 66–68 & Pre 69)',
  },
  {
    id: 'SET-REAL-2568',
    category: 'real_onet',
    year: '2568',
    title: 'ข้อสอบจริง O-NET ปีการศึกษา 2568 (สทศ.)',
    description: 'โครงสร้างจริง สทศ. ปี 2568: ไทย 30 ข้อ (60 นาที) • คณิต 20 ข้อ (60 นาที) • วิทย์ 35 ข้อ (60 นาที) • อังกฤษ 32 ข้อ (90 นาที • เต็ม 100 คะแนน • ข้อละ 3.125 คะแนน)',
  },
  {
    id: 'SET-REAL-2567',
    category: 'real_onet',
    year: '2567',
    title: 'ข้อสอบจริง O-NET ปีการศึกษา 2567 (สทศ.)',
    description: 'โครงสร้างจริง สทศ. ปี 2567: ไทย 30 ข้อ • คณิต 20 ข้อ • วิทย์ 35 ข้อ • อังกฤษ 32 ข้อ (จับเวลาวิชาละ 1 ชั่วโมง)',
  },
  {
    id: 'SET-REAL-2566',
    category: 'real_onet',
    year: '2566',
    title: 'ข้อสอบจริง O-NET ปีการศึกษา 2566 (สทศ.)',
    description: 'โครงสร้างจริง สทศ. ปี 2566: ไทย 30 ข้อ • คณิต 20 ข้อ • วิทย์ 35 ข้อ • อังกฤษ 32 ข้อ (จับเวลาวิชาละ 1 ชั่วโมง)',
  },
  {
    id: 'SET-PRE-2569',
    category: 'pre_onet',
    year: '2569',
    title: 'ข้อสอบ Pre O-NET ปีการศึกษา 2569 (อ้างอิงมาตรฐาน O-NET 66–68)',
    description: 'ข้อสอบฝึกทำ Pre O-NET ปี 2569 ครบทุกรูปแบบ (ปรนัย, Dropdown, Drag & Drop และรูปแบบเฉพาะ สทศ.) จำนวนข้อเท่าข้อสอบจริง (เวลาวิชาละ 1 ชั่วโมง)',
  },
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
    id: 'M04', subject: 'math', examSetId: 'SET-PRE-2569', type: 'dropdown',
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
    id: 'M05', subject: 'math', examSetId: 'SET-PRE-2569', type: 'mc',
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
    id: 'M07', subject: 'math', examSetId: 'SET-PRE-2569', type: 'mc',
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
    id: 'S03', subject: 'sci', examSetId: 'SET-PRE-2569', type: 'dnd',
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
    id: 'S05', subject: 'sci', examSetId: 'SET-PRE-2569', type: 'mc',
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
    id: 'T03', subject: 'thai', examSetId: 'SET-PRE-2569', type: 'dnd',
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
    id: 'T05', subject: 'thai', examSetId: 'SET-PRE-2569', type: 'mc',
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
    id: 'E03', subject: 'eng', examSetId: 'SET-PRE-2569', type: 'dnd',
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
    id: 'E05', subject: 'eng', examSetId: 'SET-PRE-2569', type: 'mc',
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
  // เพิ่มข้อสอบรูปแบบ Drag & Drop และ Dropdown ในคลังเนื้อหา O-NET ปี 66–68 ครบทุกวิชา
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
    id: 'M10', subject: 'math', examSetId: 'SET-PRE-2569', type: 'dropdown',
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
    explanation: 'ความสัมพันธ์พื้นฐานทางไฟฟ้าและคลื่นในข้อสอบ O-NET วิทยาศาสตร์ ม.3 ปี 66–68'
  },
  {
    id: 'S08', subject: 'sci', examSetId: 'SET-PRE-2569', type: 'dropdown',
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
    id: 'T07', subject: 'thai', examSetId: 'SET-PRE-2569', type: 'dropdown',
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
    id: 'E07', subject: 'eng', examSetId: 'SET-PRE-2569', type: 'dropdown',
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

// เติมชุดข้อสอบจริง O-NET ปี 2568 (รวมอังกฤษ 32 ข้อจาก JSON), 2567, 2566 และ Pre O-NET ปี 2569 ให้ครบตามจำนวนข้อจริง
const BASE_WITH_REAL_JSON: QuestionItem[] = [
  ...BASE_INITIAL_QUESTIONS,
  ...ENGLISH_2568_CUSTOM_QUESTIONS,
];

const QUESTIONS_WITH_2568: QuestionItem[] = [
  ...BASE_WITH_REAL_JSON,
  ...buildMissingOnetQuestionsForYear(BASE_WITH_REAL_JSON, 'SET-REAL-2568', '2568'),
];

const QUESTIONS_WITH_2567: QuestionItem[] = [
  ...QUESTIONS_WITH_2568,
  ...buildMissingOnetQuestionsForYear(QUESTIONS_WITH_2568, 'SET-REAL-2567', '2567'),
];

const QUESTIONS_WITH_2566: QuestionItem[] = [
  ...QUESTIONS_WITH_2567,
  ...buildMissingOnetQuestionsForYear(QUESTIONS_WITH_2567, 'SET-REAL-2566', '2566'),
];

const QUESTIONS_WITH_2569: QuestionItem[] = [
  ...QUESTIONS_WITH_2566,
  ...buildMissingOnetQuestionsForYear(QUESTIONS_WITH_2566, 'SET-PRE-2569', '2569'),
];

const INITIAL_QUESTIONS: QuestionItem[] = [
  ...QUESTIONS_WITH_2569,
  ...buildStarterTeacherPracticeQuestions(QUESTIONS_WITH_2569, 'SET-TEACHER-PRACTICE'),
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
    examSetId: 'SET-PRE-2569',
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
    examSetId: 'SET-PRE-2569',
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
    examSetId: 'SET-PRE-2569',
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
  if (category === 'practice') {
    return { label: 'ชุดฝึกฝน (ครูสร้าง)', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  }
  if (category === 'custom') {
    return { label: 'ครูสร้างเอง (JSON/รูปภาพ)', badgeClass: 'bg-violet-100 text-violet-800 border-violet-200' };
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
  const pairs = useMemo(
    () =>
      (Array.isArray(question.pairs) ? question.pairs : [])
        .filter((p) => p && (p.left !== undefined || p.right !== undefined))
        .map((p, idx) => ({
          id: String(p.id || `pair_${idx}`),
          left: String(p.left ?? ''),
          right: String(p.right ?? ''),
        })),
    [question.pairs]
  );

  const shuffledRightItems = useMemo(() => {
    const items = pairs.map((p) => p.right);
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
  const isEng68MultiSubItem = blanks.length === 6 && Number(question.maxScore) === 3.125;

  return (
    <div className="space-y-3">
      {isEng68MultiSubItem && (
        <div className="text-xs font-bold text-orange-900 bg-orange-50 border border-orange-200 px-3.5 py-2.5 rounded-xl">
          เลือกตัวอักษร A–F จากช่อง Dropdown ให้ตรงกับรูปภาพทั้ง 6 ข้อย่อย (10.1–10.6) — ต้องเลือกถูกต้องครบทั้ง 6 ข้อย่อยจึงจะได้ 3.125 คะแนน (ผิดแม้แต่ข้อย่อยเดียวได้ 0 คะแนน)
        </div>
      )}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 md:p-6 leading-loose text-base md:text-lg text-slate-800 whitespace-pre-line">
        {parts.map((part, idx) => {
          const match = part.match(/^\[(blank\d+)\]$/);
          if (match) {
            const blankId = match[1];
            const blankObj = blanks.find(b => b.id === blankId);
            if (!blankObj) return null;

            const currentVal = userAnswer[blankId] || '';

            return (
              <span key={idx} className="inline-block mx-1.5 my-1 align-middle max-w-full">
                <select
                  value={currentVal}
                  onChange={(e) => onChange({ ...userAnswer, [blankId]: e.target.value })}
                  className={`max-w-full px-3 py-1.5 rounded-xl border-2 text-sm md:text-base font-semibold transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    currentVal
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-800'
                      : 'bg-white border-slate-300 text-slate-600 hover:border-indigo-400'
                  }`}
                >
                  <option value="">-- เลือกคำตอบ --</option>
                  {(Array.isArray(blankObj.options) ? blankObj.options : []).map((opt, oIdx) => (
                    <option key={oIdx} value={String(opt ?? '')}>{String(opt ?? '')}</option>
                  ))}
                </select>
              </span>
            );
          }
          return <span key={idx}>{part}</span>;
        })}
      </div>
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
  EXPLICIT_EMPTY: 'onet_m3_explicit_empty_v1',
};

function isExplicitEmpty(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.EXPLICIT_EMPTY) === '1';
  } catch {
    return false;
  }
}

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

const LEGACY_REMOVED_SET_IDS = new Set(['SET-PRE-1', 'SET-PRE-2', 'SET-BANK', 'SET-CUSTOM-ENG68']);
const LEGACY_REAL_SET_MAP: Record<string, string> = {
  'SET-PRE-1': 'SET-PRE-2569',
  'SET-PRE-2': 'SET-PRE-2569',
  'SET-BANK': 'SET-PRE-2569',
  'SET-REAL-1': 'SET-REAL-2568',
  'SET-REAL': 'SET-REAL-2568',
  'SET-PRACTICE': 'SET-TEACHER-PRACTICE',
  'SET-CUSTOM-ENG68': ENGLISH_2568_REAL_SET_ID,
};

function normalizeSubjectId(raw?: string): string {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'math' || s.includes('คณิต')) return 'math';
  if (s === 'sci' || s === 'science' || s.includes('วิทย')) return 'sci';
  if (s === 'thai' || s.includes('ไทย')) return 'thai';
  if (s === 'eng' || s === 'english' || s.includes('อังกฤษ')) return 'eng';
  return s || 'math';
}

function normalizeExamSetId(raw?: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return 'SET-PRE-2569';
  return LEGACY_REAL_SET_MAP[trimmed] || trimmed;
}

function ensureCoreExamSets(rawSets: ExamSetItem[], seedIfEmpty = false): ExamSetItem[] {
  if (!Array.isArray(rawSets) || rawSets.length === 0) {
    return seedIfEmpty ? [...INITIAL_EXAM_SETS] : [];
  }
  const normalized = rawSets
    .filter((s) => s && s.id)
    .map((s) => {
      const id = String(s.id).trim();
      const year = String(s.year || '').trim() || '2568';
      const rawCat = String(s.category || '').trim() || 'real_onet';
      // ข้อสอบที่ครูสร้างด้วย JSON ถือเป็นข้อสอบ O-NET จริง (หรือ Pre O-NET ปี 69) โดยอัตโนมัติ
      const category =
        rawCat === 'custom' && id !== 'SET-TEACHER-PRACTICE'
          ? year === '2569'
            ? 'pre_onet'
            : 'real_onet'
          : rawCat;
      return {
        ...s,
        id,
        category,
        year,
        title: String(s.title || s.id),
        hiddenFromStudent: Boolean(s.hiddenFromStudent),
      };
    })
    .filter((s) => !LEGACY_REMOVED_SET_IDS.has(s.id));
  const existingIds = new Set(normalized.map((s) => s.id));
  const missingCore = INITIAL_EXAM_SETS.filter((s) => !existingIds.has(s.id));
  return [...normalized, ...missingCore];
}

function ensureCoreQuestions(rawQuestions: QuestionItem[], seedIfEmpty = false): QuestionItem[] {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return seedIfEmpty ? [...INITIAL_QUESTIONS] : [];
  }
  let working: QuestionItem[] = rawQuestions
    .filter((q) => q && q.id)
    .map((q) => ({
      ...q,
      id: String(q.id).trim(),
      subject: normalizeSubjectId(q.subject),
      examSetId: normalizeExamSetId(q.examSetId),
      type: String(q.type || 'mc').trim() || 'mc',
      standard: String(q.standard || 'มาตรฐาน O-NET ม.3'),
      question: String(q.question || ''),
      explanation: String(q.explanation || ''),
    }));

  // ย้ายข้อสอบอังกฤษ 2568 จาก JSON เข้าชุด O-NET จริง 2568 (SET-REAL-2568) และล้างข้อสอบจำลองเดิมเฉพาะวิชาอังกฤษปี 2568 (ยังคงรูปภาพที่ครูอัปโหลดไว้ครบ)
  const hasEng68CustomInReal = working.some(
    (q) => q.examSetId === ENGLISH_2568_REAL_SET_ID && q.id.startsWith('Q-CUSTOM-ENG68-')
  );
  const hasTeacherCustomEng68 = working.some(
    (q) =>
      q.examSetId === ENGLISH_2568_REAL_SET_ID &&
      q.subject === 'eng' &&
      (q.id.startsWith('Q-CUSTOM-') || q.id.startsWith('Q-AI-') || q.id.startsWith('Q-JSON-'))
  );

  if (hasEng68CustomInReal) {
    working = working.filter(
      (q) =>
        !(
          q.examSetId === ENGLISH_2568_REAL_SET_ID &&
          q.subject === 'eng' &&
          q.id.startsWith('ONET-2568-')
        )
    );
    // อัปเกรดข้อที่ 10 (Beef Burger) ในแคชเดิมจาก ordering เป็น dropdown (6 ข้อย่อย) โดยรักษาข้อมูลรูปภาพที่ครูอัปโหลดไว้
    const canonicalQ10 = ENGLISH_2568_CUSTOM_QUESTIONS.find((item) => item.itemNumber === 10);
    if (canonicalQ10) {
      working = working.map((q) => {
        if (
          (q.id === 'Q-CUSTOM-ENG68-10' ||
            (q.examSetId === ENGLISH_2568_REAL_SET_ID &&
              q.subject === 'eng' &&
              q.itemNumber === 10)) &&
          q.type === 'ordering'
        ) {
          return {
            ...q,
            type: 'dropdown',
            question: canonicalQ10.question,
            template: canonicalQ10.template,
            blanks: canonicalQ10.blanks,
            maxScore: 3.125,
            orderItems: undefined,
          };
        }
        return q;
      });
    }
  } else if (!hasTeacherCustomEng68) {
    working = [
      ...working.filter(
        (q) =>
          !(
            q.examSetId === ENGLISH_2568_REAL_SET_ID &&
            q.subject === 'eng' &&
            q.id.startsWith('ONET-2568-')
          )
      ),
      ...ENGLISH_2568_CUSTOM_QUESTIONS,
    ];
  }

  const coreTargets: Array<{ setId: string; year: string }> = [
    { setId: 'SET-REAL-2568', year: '2568' },
    { setId: 'SET-REAL-2567', year: '2567' },
    { setId: 'SET-REAL-2566', year: '2566' },
    { setId: 'SET-PRE-2569', year: '2569' },
  ];
  const subjects: Array<'thai' | 'math' | 'sci' | 'eng'> = ['thai', 'math', 'sci', 'eng'];

  for (const target of coreTargets) {
    for (const sub of subjects) {
      const subItems = working.filter(
        (q) => q.examSetId === target.setId && q.subject === sub
      );
      const hasTeacherImport = subItems.some(
        (q) => q.id.startsWith('Q-AI-') || q.id.startsWith('Q-CUSTOM-') || q.id.startsWith('Q-JSON-')
      );
      const targetTotal =
        getOnetOfficialSpecForYear(target.year, sub)?.totalQuestions ??
        PRACTICE_EXAM_QUESTION_COUNT;
      if (subItems.length === 0 || (!hasTeacherImport && subItems.length < targetTotal)) {
        const added = buildMissingOnetQuestionsForYear(working, target.setId, target.year, [sub]);
        if (added.length > 0) {
          working = [...working, ...added];
        }
      }
    }
  }

  for (const sub of subjects) {
    const subItems = working.filter(
      (q) => q.examSetId === 'SET-TEACHER-PRACTICE' && q.subject === sub
    );
    const hasTeacherImport = subItems.some((q) => q.id.startsWith('Q-AI-'));
    if (subItems.length === 0 || (!hasTeacherImport && subItems.length < PRACTICE_EXAM_QUESTION_COUNT)) {
      const added = buildStarterTeacherPracticeQuestions(working, 'SET-TEACHER-PRACTICE', [sub]);
      if (added.length > 0) {
        working = [...working, ...added];
      }
    }
  }

  // บังคับเกณฑ์คะแนนมาตรฐาน สทศ. O-NET ภาษาอังกฤษ ปี 2568 (ข้อละ 3.125 คะแนน • 32 ข้อ = 100 คะแนนเต็ม) ให้ข้อมูลที่แคชไว้ตรงตามเกณฑ์
  working = working.map((q) => {
    if (q.subject === 'eng' && q.examSetId === 'SET-REAL-2568') {
      const no = q.itemNumber || 0;
      const defaultSec =
        no >= 1 && no <= 9
          ? 'Listening and Speaking'
          : no >= 10 && no <= 23
          ? 'Reading'
          : no >= 24 && no <= 32
          ? 'Writing'
          : q.sectionTitle;
      return {
        ...q,
        maxScore: ONET_2568_ENG_POINTS_PER_ITEM,
        ...(defaultSec && !q.sectionTitle ? { sectionTitle: defaultSec } : {}),
      };
    }
    return q;
  });

  return working;
}

export function ONETPrepSystem() {
  // Persistent States (LocalStorage — preserves empty [] only when user explicitly cleared all data)
  const [examSets, setExamSets] = useState<ExamSetItem[]>(() => {
    const explicitEmpty = isExplicitEmpty();
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EXAM_SETS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) return explicitEmpty ? [] : INITIAL_EXAM_SETS;
        return ensureCoreExamSets(parsed, !explicitEmpty);
      }
      return explicitEmpty ? [] : INITIAL_EXAM_SETS;
    } catch {
      return explicitEmpty ? [] : INITIAL_EXAM_SETS;
    }
  });

  const [students, setStudents] = useState<StudentItem[]>(() => {
    const explicitEmpty = isExplicitEmpty();
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.STUDENTS);
      if (saved !== null) {
        const parsed: StudentItem[] = JSON.parse(saved);
        if (!Array.isArray(parsed)) return explicitEmpty ? [] : INITIAL_STUDENTS;
        if (parsed.length === 0 && !explicitEmpty) return INITIAL_STUDENTS;
        return parsed;
      }
      return explicitEmpty ? [] : INITIAL_STUDENTS;
    } catch {
      return explicitEmpty ? [] : INITIAL_STUDENTS;
    }
  });

  const [questions, setQuestions] = useState<QuestionItem[]>(() => {
    const explicitEmpty = isExplicitEmpty();
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.QUESTIONS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) return explicitEmpty ? [] : INITIAL_QUESTIONS;
        return ensureCoreQuestions(parsed, !explicitEmpty);
      }
      return explicitEmpty ? [] : INITIAL_QUESTIONS;
    } catch {
      return explicitEmpty ? [] : INITIAL_QUESTIONS;
    }
  });

  const [results, setResults] = useState<ExamResult[]>(() => {
    const explicitEmpty = isExplicitEmpty();
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.RESULTS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return isLocalDbInitialized() || explicitEmpty ? [] : INITIAL_RESULTS;
    } catch {
      return isLocalDbInitialized() || explicitEmpty ? [] : INITIAL_RESULTS;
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
  const [studentView, setStudentView] = useState('dashboard'); // 'dashboard' | 'setup' | 'exam' | 'result' | 'leaderboard' | 'blueprint'
  const [adminTab, setAdminTab] = useState('overview'); // 'overview' | 'leaderboard' | 'ai_studio' | 'custom_exam' | 'blueprint_analysis' | 'students' | 'recommendations' | 'sheets_sync'

  // Login Modal / Selector States
  const [loginMode, setLoginMode] = useState('student');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [adminPin, setAdminPin] = useState('');
  const [loginError, setLoginError] = useState('');

  // Exam Session States
  const [selectedSubject, setSelectedSubject] = useState('math');
  const [studentExamMode, setStudentExamMode] = useState<'practice' | 'onet2568' | 'real'>('practice');
  const [examFormatMode, setExamFormatMode] = useState<'mixed' | 'mc' | 'dropdown' | 'dnd' | 'onet68_special'>('mixed');
  const [mixDiverseFromSubject, setMixDiverseFromSubject] = useState(true);
  const [selectedExamSetId, setSelectedExamSetId] = useState('SET-REAL-2567');
  const [selectedPracticeSetId, setSelectedPracticeSetId] = useState('all');
  const [examQuestions, setExamQuestions] = useState<QuestionItem[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, any>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<number, boolean>>({});
  const [timeLeftSec, setTimeLeftSec] = useState(0);
  const [totalExamTimeSec, setTotalExamTimeSec] = useState(0);
  const [latestExamResult, setLatestExamResult] = useState<ExamResult | null>(null);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showIncompleteSubmitAlert, setShowIncompleteSubmitAlert] = useState(false);
  const [showExitExamConfirm, setShowExitExamConfirm] = useState(false);
  const [examImageLightbox, setExamImageLightbox] = useState<string | null>(null);

  // Admin Student Roster Manager States
  const [adminStudentSearch, setAdminStudentSearch] = useState('');
  const [adminClassroomFilter, setAdminClassroomFilter] = useState('all');
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [showBulkStudentModal, setShowBulkStudentModal] = useState(false);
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

  // Notification Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Helper to resolve exam set object
  const getExamSetObj = (setId?: string): ExamSetItem =>
    examSets.find(s => s.id === setId) ||
    INITIAL_EXAM_SETS.find(s => s.id === setId) || {
      id: setId || 'SET-PRE-2569',
      category: 'pre_onet',
      year: '2569',
      title: 'ข้อสอบ Pre O-NET ปี 2569'
    };

  // ==========================================
  // 5. EXAM TIMER & SUBMISSION LOGIC
  // ==========================================

  useEffect(() => {
    if (role !== 'student' || studentView !== 'exam') return;
    const timer = setInterval(() => {
      setTimeLeftSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [role, studentView]);

  useEffect(() => {
    if (
      role === 'student' &&
      studentView === 'exam' &&
      examQuestions.length > 0 &&
      totalExamTimeSec > 0 &&
      timeLeftSec <= 0
    ) {
      handleFinishExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, studentView, timeLeftSec, examQuestions.length, totalExamTimeSec]);

  // ดึงชุดข้อสอบแนวข้อสอบที่เปิดแสดงให้นักเรียนจากเมนู "การจัดการฐานข้อมูลข้อสอบ"
  const getPracticeInfo = (subjectId: string) => {
    const visiblePracticeSets = examSets.filter(
      (s) =>
        !s.hiddenFromStudent &&
        (s.category === 'practice' || s.id === 'SET-TEACHER-PRACTICE') &&
        (s.id === 'SET-TEACHER-PRACTICE' ||
          s.subject === subjectId ||
          questions.some((q) => q.examSetId === s.id && q.subject === subjectId))
    );
    const visibleIds = new Set(visiblePracticeSets.map((s) => s.id));
    const pool = questions.filter(
      (q) => q.subject === subjectId && visibleIds.has(q.examSetId)
    );
    return {
      sets: visiblePracticeSets,
      setIds: visibleIds,
      questions: pool,
      count: pool.length,
    };
  };

  // ดึงข้อสอบ O-NET 2568 ที่โหลดจากไฟล์ JSON จริงของแต่ละวิชา (เชื่อมสถานะเปิด/ซ่อนจากการจัดการฐานข้อมูลข้อสอบ)
  const getOnet2568JsonInfo = (subjectId: string) => {
    const isCore2568Visible = !getExamSetObj('SET-REAL-2568').hiddenFromStudent;
    const custom2568Sets = examSets.filter(
      (s) =>
        !s.hiddenFromStudent &&
        s.id !== 'SET-REAL-2568' &&
        s.id !== 'SET-TEACHER-PRACTICE' &&
        s.category !== 'practice' &&
        String(s.year).trim() === '2568' &&
        (s.category === 'real_onet' || s.category === 'custom' || s.category === 'pre_onet') &&
        (s.subject === subjectId ||
          questions.some((q) => q.examSetId === s.id && q.subject === subjectId))
    );
    const custom2568SetIds = new Set(custom2568Sets.map((s) => s.id));

    const matchedFromReal2568 = isCore2568Visible
      ? questions.filter(
          (q) =>
            q.subject === subjectId &&
            q.examSetId === 'SET-REAL-2568' &&
            (q.id.startsWith('Q-CUSTOM-') ||
              q.id.startsWith('Q-JSON-') ||
              q.id.startsWith('Q-AI-'))
        )
      : [];
    const matchedFromCustomSets = questions.filter(
      (q) => q.subject === subjectId && custom2568SetIds.has(q.examSetId)
    );

    const dedupMap = new Map<string, QuestionItem>();
    [...matchedFromReal2568, ...matchedFromCustomSets].forEach((q) => {
      if (!dedupMap.has(q.id)) dedupMap.set(q.id, q);
    });
    const sorted = Array.from(dedupMap.values()).sort(
      (a, b) => (a.itemNumber ?? 9999) - (b.itemNumber ?? 9999)
    );

    const availableSets: ExamSetItem[] = [
      ...(matchedFromReal2568.length > 0 ? [getExamSetObj('SET-REAL-2568')] : []),
      ...custom2568Sets,
    ];
    const targetSetId =
      matchedFromReal2568.length > 0
        ? 'SET-REAL-2568'
        : custom2568Sets[0]?.id || 'SET-REAL-2568';

    return {
      questions: sorted,
      count: sorted.length,
      targetSetId,
      availableSets,
      isVisibleInMenu: isCore2568Visible || custom2568Sets.length > 0,
      setTitle:
        custom2568Sets[0]?.title ||
        getExamSetObj(targetSetId).title ||
        'ข้อสอบจริง O-NET ปีการศึกษา 2568 (สทศ.)',
    };
  };

  const activePracticeInfo = useMemo(
    () => getPracticeInfo(selectedSubject),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedSubject, questions, examSets]
  );

  const activeOnet2568Info = useMemo(
    () => getOnet2568JsonInfo(selectedSubject),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedSubject, questions, examSets]
  );

  const activeTargetSetId =
    studentExamMode === 'practice'
      ? selectedPracticeSetId !== 'all' && activePracticeInfo.setIds.has(selectedPracticeSetId)
        ? selectedPracticeSetId
        : activePracticeInfo.sets[0]?.id || 'SET-TEACHER-PRACTICE'
      : studentExamMode === 'onet2568'
      ? activeOnet2568Info.availableSets.some((s) => s.id === selectedExamSetId)
        ? selectedExamSetId
        : activeOnet2568Info.targetSetId
      : selectedExamSetId;
  const activeSelectedSetObj = getExamSetObj(activeTargetSetId);
  const activeExamYear =
    studentExamMode === 'onet2568'
      ? '2568'
      : activeSelectedSetObj.category === 'pre_onet' || String(activeSelectedSetObj.year).trim() === '2569'
      ? '2569'
      : ['2566', '2567', '2568'].includes(String(activeSelectedSetObj.year).trim())
      ? String(activeSelectedSetObj.year).trim()
      : '2567';
  const activeOfficialSpec = getOnetOfficialSpecForYear(activeExamYear, selectedSubject);
  const officialQuestionCount =
    activeOfficialSpec?.totalQuestions ?? getSubjectOfficialQuestionCount(selectedSubject);

  // กรองคลังข้อสอบตามโหมดที่นักเรียนเลือก (เชื่อมกับเมนูการจัดการฐานข้อมูลข้อสอบของครู):
  // 1) ฝึกทำข้อสอบจากแนวข้อสอบ -> ดึงจากชุดฝึกฝน/แนวข้อสอบที่ครูสร้างและเปิดแสดงให้นักเรียน
  // 2) ข้อสอบ ONET 2568 -> ดึงจากข้อสอบ JSON ปี 2568 ที่เปิดแสดง ตามจำนวนและลำดับจริงทุกประการ
  // 3) ข้อสอบจริง / Pre O-NET (1 ชม.) -> ปี 2566, ปี 2567, Pre O-NET 2569 หรือชุดที่ครูเชื่อมเข้าเมนูนี้
  const basePoolBySource = useMemo(() => {
    if (studentExamMode === 'practice') {
      if (activePracticeInfo.sets.length === 0) {
        return [];
      }
      if (
        selectedPracticeSetId !== 'all' &&
        activePracticeInfo.setIds.has(selectedPracticeSetId)
      ) {
        return activePracticeInfo.questions.filter(
          (q) => q.examSetId === selectedPracticeSetId
        );
      }
      if (activePracticeInfo.questions.length > 0) {
        return activePracticeInfo.questions;
      }
      return questions.filter((q) => {
        if (q.subject !== selectedSubject) return false;
        const setObj = getExamSetObj(q.examSetId);
        return (
          !setObj.hiddenFromStudent &&
          setObj.category !== 'real_onet' &&
          setObj.category !== 'pre_onet'
        );
      });
    }
    if (studentExamMode === 'onet2568') {
      if (
        activeOnet2568Info.availableSets.length > 1 &&
        activeOnet2568Info.availableSets.some((s) => s.id === selectedExamSetId)
      ) {
        return activeOnet2568Info.questions.filter(
          (q) => q.examSetId === selectedExamSetId
        );
      }
      return activeOnet2568Info.questions;
    }
    if (getExamSetObj(selectedExamSetId).hiddenFromStudent) {
      return [];
    }
    return questions.filter(
      (q) => q.subject === selectedSubject && q.examSetId === selectedExamSetId
    );
  }, [
    questions,
    selectedSubject,
    selectedExamSetId,
    selectedPracticeSetId,
    studentExamMode,
    examSets,
    activePracticeInfo,
    activeOnet2568Info,
  ]);

  const isTeacherJsonRealSet =
    studentExamMode === 'onet2568' ||
    (studentExamMode === 'real' &&
      (!['SET-REAL-2566', 'SET-REAL-2567', 'SET-REAL-2568', 'SET-PRE-2569', 'SET-TEACHER-PRACTICE'].includes(
        activeSelectedSetObj.id
      ) ||
        basePoolBySource.some((q) => q.id.startsWith('Q-CUSTOM-') || q.id.startsWith('Q-JSON-'))));

  const effectiveTargetQuestionCount =
    studentExamMode === 'practice'
      ? PRACTICE_EXAM_QUESTION_COUNT
      : studentExamMode === 'onet2568'
      ? basePoolBySource.length
      : isTeacherJsonRealSet && basePoolBySource.length > 0
      ? Math.min(MAX_CUSTOM_EXAM_QUESTIONS, basePoolBySource.length)
      : officialQuestionCount;
  const isEng2568Active = isOnet2568EngScoringRule({
    subject: selectedSubject,
    examSetId: activeTargetSetId,
    examYear: activeExamYear,
    examCategory: activeSelectedSetObj.category,
    totalQuestions: effectiveTargetQuestionCount,
  });
  const effectiveTargetDurationMinutes =
    studentExamMode === 'practice'
      ? PRACTICE_EXAM_DURATION_MINUTES
      : isEng2568Active
      ? ONET_2568_ENG_DURATION_MINUTES
      : activeOfficialSpec?.durationMinutes ?? ONET_EXAM_DURATION_MINUTES;
  const effectiveTargetDurationSeconds = effectiveTargetDurationMinutes * 60;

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
    if (studentExamMode === 'onet2568') {
      if (examFormatMode === 'onet68_special') {
        const specialTypes = new Set(['numeric', 'true_false', 'ordering', 'complex_mc', 'subjective_essay']);
        return pool.filter((q) => specialTypes.has(q.type));
      }
      if (examFormatMode !== 'mixed') {
        return pool.filter((q) => q.type === examFormatMode);
      }
      return pool;
    }
    if (
      examFormatMode === 'mixed' &&
      mixDiverseFromSubject &&
      pool.length > 0 &&
      activeSelectedSetObj.category !== 'real_onet' &&
      (!pool.some(q => q.type === 'dnd') || !pool.some(q => q.type === 'dropdown'))
    ) {
      pool = [...pool, ...subjectInteractiveExtras];
    } else if (examFormatMode === 'onet68_special') {
      const specialTypes = new Set(['numeric', 'true_false', 'ordering', 'complex_mc', 'subjective_essay']);
      const strictTyped = pool.filter(q => specialTypes.has(q.type));
      if (strictTyped.length > 0) {
        pool = strictTyped;
      } else if (mixDiverseFromSubject && studentExamMode === 'real') {
        pool = questions.filter(q => q.subject === selectedSubject && specialTypes.has(q.type));
      } else {
        pool = [];
      }
    } else if (examFormatMode !== 'mixed') {
      const strictTyped = pool.filter(q => q.type === examFormatMode);
      if (strictTyped.length > 0) {
        pool = strictTyped;
      } else if (mixDiverseFromSubject) {
        pool = questions.filter(q => q.subject === selectedSubject && q.type === examFormatMode);
      } else {
        pool = [];
      }
    }
    return pool;
  }, [
    basePoolBySource,
    examFormatMode,
    mixDiverseFromSubject,
    subjectInteractiveExtras,
    questions,
    selectedSubject,
    activeSelectedSetObj.category,
    studentExamMode,
  ]);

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
      showToast(
        studentExamMode === 'practice'
          ? 'ยังไม่มีข้อสอบในคลังฝึกฝน กรุณาให้ครูสร้างข้อสอบจากเมนู การจัดการฐานข้อมูลข้อสอบ หรือเลือกโหมดอื่น'
          : studentExamMode === 'onet2568'
          ? 'ยังไม่มีไฟล์ JSON ข้อสอบ O-NET 2568 ในวิชานี้ กรุณาให้ครูอัปโหลดที่เมนู การจัดการฐานข้อมูลข้อสอบ'
          : 'ไม่พบข้อสอบในรูปแบบหรือชุดที่เลือก กรุณาเปลี่ยนตัวกรอง'
      );
      return;
    }

    const targetCount =
      studentExamMode === 'onet2568' ? availablePoolForSetup.length : effectiveTargetQuestionCount;
    const builtQuestions: QuestionItem[] = [];

    if (studentExamMode === 'onet2568' || isTeacherJsonRealSet) {
      const sortedCustom = [...availablePoolForSetup]
        .sort((a, b) => (a.itemNumber ?? 9999) - (b.itemNumber ?? 9999))
        .slice(0, targetCount);
      sortedCustom.forEach((item, idx) => {
        builtQuestions.push({
          ...item,
          instanceId: `${item.id}_${idx}`,
        });
      });
    } else if (examFormatMode === 'mixed') {
      // ให้ความสำคัญข้อสอบที่ครูสร้าง/นำเข้าเองล่าสุดก่อน แล้วเติมส่วนที่เหลือให้ครบจำนวนที่กำหนด
      const isTeacherCreated = (q: QuestionItem) =>
        q.id.startsWith('Q-AI-') || q.id.startsWith('Q-CUSTOM-') || q.id.startsWith('Q-JSON-');
      const teacherCreated = availablePoolForSetup.filter(isTeacherCreated);
      const remainingPool = availablePoolForSetup.filter((q) => !isTeacherCreated(q));

      const specialNonEssay = [
        ...teacherCreated.filter((q) => q.type !== 'mc' && q.type !== 'subjective_essay'),
        ...remainingPool.filter((q) => q.type !== 'mc' && q.type !== 'subjective_essay'),
      ];
      const essayItems = [
        ...teacherCreated.filter((q) => q.type === 'subjective_essay'),
        ...remainingPool.filter((q) => q.type === 'subjective_essay'),
      ];
      const mcTeacher = teacherCreated.filter((q) => q.type === 'mc');
      const mcOthers = remainingPool.filter((q) => q.type === 'mc').sort(() => Math.random() - 0.5);
      const mcItems = [...mcTeacher, ...mcOthers];

      const specialSlots = specialNonEssay.length + essayItems.length;
      const mcNeeded = Math.max(0, targetCount - specialSlots);
      const pickedMc = mcItems.slice(0, mcNeeded);

      const ordered = [
        ...pickedMc,
        ...specialNonEssay,
        ...essayItems,
      ].slice(0, targetCount);

      ordered.forEach((item, idx) => {
        builtQuestions.push({
          ...item,
          instanceId: `${item.id}_${idx}`,
        });
      });
    }

    if (studentExamMode !== 'onet2568') {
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
    }

    // โหมดฝึกฝนจับเวลา 40 นาที (2,400 วิ) | โหมดข้อสอบจริงจับเวลา 1 ชั่วโมง (3,600 วิ)
    const totalSec = effectiveTargetDurationSeconds;
    setExamQuestions(builtQuestions);
    setCurrentQIndex(0);
    setUserAnswers({});
    setFlaggedQuestions({});
    setTotalExamTimeSec(totalSec);
    setTimeLeftSec(totalSec);
    setShowSubmitConfirm(false);
    setShowIncompleteSubmitAlert(false);
    setShowExitExamConfirm(false);
    setStudentView('exam');
  };

  const examAnsweredCount = examQuestions.filter((q, idx) =>
    hasStudentAnsweredQuestion(q, userAnswers[idx])
  ).length;
  const isExamCompletedAll =
    examQuestions.length > 0 && examAnsweredCount >= examQuestions.length;

  const handleRequestSubmitExam = () => {
    if (!isExamCompletedAll) {
      setShowIncompleteSubmitAlert(true);
      showToast('โปรดทำข้อสอบให้เสร็จสมบูรณ์');
      return;
    }
    setShowSubmitConfirm(true);
  };

  const handleRequestBackToHomeFromExam = () => {
    if (studentView === 'exam') {
      setShowIncompleteSubmitAlert(false);
      setShowExitExamConfirm(true);
      return;
    }
    setShowIncompleteSubmitAlert(false);
    setShowExitExamConfirm(false);
    setShowSubmitConfirm(false);
    setStudentView('dashboard');
  };

  const handleConfirmExitExamToHome = () => {
    setShowExitExamConfirm(false);
    setShowIncompleteSubmitAlert(false);
    setShowSubmitConfirm(false);
    setExamQuestions([]);
    setUserAnswers({});
    setFlaggedQuestions({});
    setCurrentQIndex(0);
    setStudentView('dashboard');
  };

  const handleFinishExam = () => {
    if (!currentStudent) return;
    const isEng2568Session = isOnet2568EngScoringRule({
      subject: selectedSubject,
      examSetId: activeTargetSetId,
      examYear: activeExamYear,
      examCategory: activeSelectedSetObj.category,
      totalQuestions: examQuestions.length,
    });
    const normalizedQuestions = isEng2568Session
      ? examQuestions.map((q) => ({ ...q, maxScore: ONET_2568_ENG_POINTS_PER_ITEM }))
      : examQuestions;

    let earnedTotal = 0;
    let maxTotal = 0;
    const details: ExamResultDetail[] = normalizedQuestions.map((q, idx) => {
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

    const cleanEarned = Number(earnedTotal.toFixed(3));
    const cleanMax = Number(maxTotal.toFixed(3));
    const timeSpent = Math.max(1, totalExamTimeSec - timeLeftSec);
    const totalScoreBase = Math.max(1, cleanMax);
    const percentage = isEng2568Session
      ? Number(((cleanEarned / totalScoreBase) * 100).toFixed(2))
      : Number(((cleanEarned / totalScoreBase) * 100).toFixed(1));

    const newResult: ExamResult = {
      id: `RES-${Date.now()}`,
      studentId: currentStudent.id,
      subject: selectedSubject,
      examSetId: activeTargetSetId,
      date: new Date().toISOString(),
      score: cleanEarned,
      total: totalScoreBase,
      percentage,
      timeSpentSec: timeSpent,
      details,
      examSnapshot: normalizedQuestions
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
  // 6. TEACHER RECOMMENDATIONS COMPUTATION
  // ==========================================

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

    localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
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
        const remoteSets = Array.isArray(data.examSets) ? (data.examSets as ExamSetItem[]) : [];
        const remoteStudents = Array.isArray(data.students) ? (data.students as StudentItem[]) : [];
        const remoteQuestions = Array.isArray(data.questions) ? (data.questions as QuestionItem[]) : [];
        const remoteResults = Array.isArray(data.results) ? (data.results as ExamResult[]) : [];
        const isAllRemoteEmpty =
          remoteSets.length === 0 &&
          remoteStudents.length === 0 &&
          remoteQuestions.length === 0 &&
          remoteResults.length === 0;

        if (isAllRemoteEmpty) {
          localStorage.setItem(STORAGE_KEYS.EXPLICIT_EMPTY, '1');
          setExamSets([]);
          setStudents([]);
          setQuestions([]);
          setResults([]);
        } else {
          localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
          const normalizedSets = ensureCoreExamSets(remoteSets, true);
          const normalizedQuestions = ensureCoreQuestions(remoteQuestions, true);
          setExamSets(normalizedSets);
          setStudents(remoteStudents);
          setQuestions(normalizedQuestions);
          setResults(remoteResults);
        }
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
    localStorage.setItem(STORAGE_KEYS.EXPLICIT_EMPTY, '1');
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
    localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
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

  const handleEnsureStarterQuestionsForSetup = () => {
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
    localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
    const nextSets = ensureCoreExamSets(examSets, true);
    const nextQuestions = ensureCoreQuestions(questions, true);
    setExamSets(nextSets);
    setQuestions(nextQuestions);
    setExamFormatMode('mixed');
    showToast('เติมคลังข้อสอบมาตรฐาน O-NET ปี 66–68, Pre 69 และชุดฝึกฝนเรียบร้อยแล้ว');
  };

  const handleResetAllData = async () => {
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
    localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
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

  const handleImportStudioQuestions = (
    examSetId: string,
    items: StudioQuestionItem[],
    options?: { replaceSubject?: boolean; subject?: string }
  ) => {
    if (items.length === 0) return;
    localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
    const formatted: QuestionItem[] = items.map((item, idx) => ({
      id: `Q-AI-${Date.now()}-${idx}`,
      subject: normalizeSubjectId(item.subject),
      examSetId: normalizeExamSetId(examSetId),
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

    const baseQuestions =
      options?.replaceSubject && options?.subject
        ? questions.filter(
            (q) => !(q.examSetId === examSetId && q.subject === options.subject)
          )
        : questions;

    const nextQuestions = [...formatted, ...baseQuestions];
    setQuestions(nextQuestions);
    void pushSnapshotToSheets({ questions: nextQuestions });
    showToast(
      options?.replaceSubject
        ? `อัปเดตข้อสอบเข้าชุดเป้าหมายแทนที่ของเดิมสำเร็จ ${formatted.length} ข้อ`
        : `นำเข้าข้อสอบเข้าชุดข้อสอบสำเร็จ ${formatted.length} ข้อ`
    );
  };

  const handleSaveCustomExam = (payload: SaveCustomExamPayload) => {
    const capped = payload.questions.slice(0, MAX_CUSTOM_EXAM_QUESTIONS);
    if (capped.length === 0) return;

    localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
    const normalizedSetId = payload.targetSetId.trim();
    const coreSetIds = new Set([
      'SET-TEACHER-PRACTICE',
      'SET-REAL-2566',
      'SET-REAL-2567',
      'SET-REAL-2568',
      'SET-PRE-2569',
    ]);

    let nextExamSets = examSets;
    if (payload.mode === 'new_set') {
      const resolvedYear = (payload.targetYear || '2568').trim();
      const resolvedSubject =
        payload.targetSubject ||
        (payload.subjectScope !== 'all'
          ? payload.subjectScope
          : normalizeSubjectId(capped[0]?.subject));
      const resolvedCategory =
        payload.studentMenuTarget === 'practice'
          ? 'practice'
          : payload.studentMenuTarget === 'onet2568'
          ? 'real_onet'
          : resolvedYear === '2569'
          ? 'pre_onet'
          : 'real_onet';
      const newSet: ExamSetItem = {
        id: normalizedSetId,
        category: resolvedCategory,
        year: payload.studentMenuTarget === 'onet2568' ? '2568' : resolvedYear,
        subject: resolvedSubject,
        title: payload.newSetTitle,
        hiddenFromStudent: false,
        description:
          resolvedCategory === 'practice'
            ? `แนวข้อสอบฝึกทำ วิชา${getSubjectObj(resolvedSubject).name} จำนวน ${capped.length} ข้อ`
            : `ข้อสอบจริง O-NET (JSON) ปีการศึกษา ${resolvedYear} วิชา${getSubjectObj(resolvedSubject).name} จำนวน ${capped.length} ข้อ`,
      };
      nextExamSets = [newSet, ...examSets.filter((s) => s.id !== normalizedSetId)];
      setExamSets(nextExamSets);
    } else if (payload.studentMenuTarget && !coreSetIds.has(normalizedSetId)) {
      nextExamSets = examSets.map((s) => {
        if (s.id !== normalizedSetId) return s;
        const nextCat =
          payload.studentMenuTarget === 'practice'
            ? 'practice'
            : payload.studentMenuTarget === 'onet2568'
            ? 'real_onet'
            : String(s.year).trim() === '2569'
            ? 'pre_onet'
            : 'real_onet';
        const nextYear =
          payload.studentMenuTarget === 'onet2568'
            ? '2568'
            : payload.studentMenuTarget === 'real' && String(s.year).trim() === '2568'
            ? '2567'
            : s.year;
        return {
          ...s,
          category: nextCat,
          year: nextYear,
          hiddenFromStudent: false,
        };
      });
      setExamSets(nextExamSets);
    }

    const preparedQuestions: QuestionItem[] = capped.map((q, idx) => ({
      ...q,
      id: q.id.trim() || `Q-CUSTOM-${Date.now()}-${idx}`,
      subject: normalizeSubjectId(q.subject),
      examSetId: normalizedSetId,
      itemNumber: idx + 1,
    }));

    const preparedSubjects = new Set(preparedQuestions.map((q) => q.subject));
    const effectiveScope =
      payload.mode === 'existing_set' &&
      payload.subjectScope === 'all' &&
      ['SET-REAL-2566', 'SET-REAL-2567', 'SET-REAL-2568', 'SET-PRE-2569'].includes(normalizedSetId) &&
      preparedSubjects.size === 1
        ? Array.from(preparedSubjects)[0]
        : payload.subjectScope;

    const keptQuestions = questions.filter((q) => {
      if (q.examSetId !== normalizedSetId) return true;
      if (payload.mode === 'existing_set') {
        if (effectiveScope !== 'all') {
          return q.subject !== effectiveScope;
        }
        if (['SET-REAL-2566', 'SET-REAL-2567', 'SET-REAL-2568', 'SET-PRE-2569'].includes(normalizedSetId)) {
          return !preparedSubjects.has(q.subject);
        }
      }
      return false;
    });

    const nextQuestions = [...preparedQuestions, ...keptQuestions];
    setQuestions(nextQuestions);
    void pushSnapshotToSheets({ examSets: nextExamSets, questions: nextQuestions });
    if (!payload.silent) {
      showToast(
        payload.mode === 'new_set'
          ? `บันทึกชุดข้อสอบ "${payload.newSetTitle}" (${preparedQuestions.length} ข้อ) เข้าฐานข้อมูลและเชื่อมเมนูนักเรียนแล้ว`
          : `อัปเดตฐานข้อมูลข้อสอบ (${preparedQuestions.length} ข้อ) และซิงก์เมนูนักเรียนเรียบร้อยแล้ว`
      );
    }
  };

  const handleUpdateExamSetStudentLink = (
    setId: string,
    patch: { hiddenFromStudent?: boolean; category?: string; title?: string }
  ) => {
    const nextExamSets = examSets.map((s) =>
      s.id === setId
        ? {
            ...s,
            ...patch,
          }
        : s
    );
    setExamSets(nextExamSets);
    void pushSnapshotToSheets({ examSets: nextExamSets });
    showToast(
      typeof patch.hiddenFromStudent === 'boolean'
        ? patch.hiddenFromStudent
          ? 'ซ่อนชุดข้อสอบจากเมนูเลือกข้อสอบของนักเรียนแล้ว'
          : 'เปิดแสดงชุดข้อสอบในเมนูเลือกข้อสอบของนักเรียนแล้ว'
        : 'อัปเดตการเชื่อมโยงชุดข้อสอบเข้าเมนูนักเรียนเรียบร้อยแล้ว'
    );
  };

  const handleDeleteCustomSet = (setId: string) => {
    const nextExamSets = examSets.filter((s) => s.id !== setId);
    const nextQuestions = questions.filter((q) => q.examSetId !== setId);
    setExamSets(nextExamSets);
    setQuestions(nextQuestions);
    void pushSnapshotToSheets({ examSets: nextExamSets, questions: nextQuestions });
    showToast('ลบชุดข้อสอบที่ครูสร้างเองเรียบร้อยแล้ว');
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
                คลังข้อสอบจริง O-NET สทศ. (ปีการศึกษา 2566–2568) และข้อสอบ Pre O-NET ปี 2569 จับเวลาสอบวิชาละ 1 ชั่วโมงเต็ม
              </p>

              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3 bg-white/10 p-3 rounded-xl">
                  <Database className="w-5 h-5 text-amber-300 shrink-0" />
                  <span>ฝึกทำข้อสอบจริง O-NET ปี 66–68 และ Pre O-NET ปี 69 (จำนวนข้อตามฉบับ สทศ.)</span>
                </div>
                <div className="flex items-center gap-3 bg-white/10 p-3 rounded-xl">
                  <BarChart3 className="w-5 h-5 text-emerald-300 shrink-0" />
                  <span>วิเคราะห์ความครอบคลุมและค่าความยากง่ายตามตัวชี้วัด O-NET (66–68)</span>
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
                    <div className="p-4 text-center text-sm text-slate-500 space-y-2">
                      <div>
                        ไม่พบรายชื่อนักเรียน (แอดมินสามารถอัปโหลดรายชื่อเพิ่มได้ในระบบหลังบ้าน หรือกดเข้าสอบแบบทดลองด้านล่าง)
                      </div>
                      {students.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
                            setStudents(INITIAL_STUDENTS);
                            setExamSets((prev) => ensureCoreExamSets(prev, true));
                            setQuestions((prev) => ensureCoreQuestions(prev, true));
                            setSelectedStudentId(INITIAL_STUDENTS[0]?.id || '');
                            showToast('โหลดรายชื่อนักเรียนและคลังข้อสอบตัวอย่างเรียบร้อยแล้ว');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200"
                        >
                          โหลดรายชื่อนักเรียนตัวอย่าง (8 คน)
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredStudents.map(st => {
                      const active = selectedStudentId === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(st.id);
                            setLoginError('');
                          }}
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

                {loginError && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 text-center">
                    {loginError}
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedStudentPreview) {
                        setLoginError('กรุณาคลิกเลือกรายชื่อนักเรียนในรายการด้านบนก่อนกดเข้าสู่ระบบ (หรือกดปุ่มเข้าทดลองทำข้อสอบด่วนด้านล่าง)');
                        return;
                      }
                      setLoginError('');
                      setCurrentStudent(selectedStudentPreview);
                      setRole('student');
                      setStudentView('dashboard');
                    }}
                    className={`w-full py-3.5 rounded-xl font-bold text-sm shadow-lg transition-all flex items-center justify-center gap-2 ${
                      selectedStudentPreview
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700 shadow-none'
                    }`}
                  >
                    <span>เข้าสู่ระบบทำข้อสอบ</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  {!selectedStudentPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        const fallbackStudent = students[0] || {
                          id: 'STU-GUEST',
                          studentCode: 'GUEST',
                          name: 'นักเรียนทดลองสอบ (Guest)',
                          classroom: 'ม.3',
                          number: 0,
                        };
                        if (questions.length === 0) {
                          handleEnsureStarterQuestionsForSetup();
                        }
                        setLoginError('');
                        setCurrentStudent(fallbackStudent);
                        setRole('student');
                        setStudentView('dashboard');
                      }}
                      className="w-full py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs transition-all"
                    >
                      {students[0]
                        ? `เข้าทำข้อสอบด่วนทันที (${students[0].name})`
                        : 'เข้าทดลองทำข้อสอบทันที (โหมดผู้เยี่ยมชม)'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900">
                  <div className="font-bold flex items-center gap-2 mb-1">
                    <ShieldCheck className="w-4 h-4 text-amber-600" />
                    <span>ระบบจัดการฐานข้อมูลข้อสอบและรายชื่อนักเรียน (Admin)</span>
                  </div>
                  <p className="text-xs text-amber-800">
                    สร้างข้อสอบอ้างอิงมาตรฐาน O-NET (ปี 66–68) และ Pre O-NET ปี 69, จัดการรายชื่อนักเรียน และวิเคราะห์ผลตามตัวชี้วัด (รหัสผ่านทดสอบ: <strong>1234</strong>)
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
              {studentView === 'exam' ? (
                <button
                  type="button"
                  onClick={handleRequestBackToHomeFromExam}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 text-xs font-extrabold transition-all flex items-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>หน้าหลักและเลือกวิชาสอบ</span>
                </button>
              ) : (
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
                    สรุปสูตร &amp; ตัวชี้วัด O-NET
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
                    <span>เลือกรายวิชาและชุดข้อสอบ</span>
                  </h3>
                  <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-lg border border-indigo-100">
                    แนวข้อสอบ: 20 ข้อ (40 นาที) • O-NET 2568 (อังกฤษ 90 นาที / 100 คะแนน) &amp; ชุดจริง 66–67 / Pre 69 (60 นาที)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {subjectStats.map(sub => {
                    const officialCount = getSubjectOfficialQuestionCount(sub.id);
                    const subPractice = getPracticeInfo(sub.id);
                    const subOnet68 = getOnet2568JsonInfo(sub.id);
                    const subSpec68 =
                      ONET_2568_BLUEPRINT_SPEC[sub.id as 'thai' | 'math' | 'sci' | 'eng'];
                    const onet68DurationMin = subSpec68?.durationMinutes ?? ONET_EXAM_DURATION_MINUTES;
                    const visibleCoreRealBtns = [
                      { setId: 'SET-REAL-2566', label: 'O-NET ปี 66', cls: 'bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border-slate-200' },
                      { setId: 'SET-REAL-2567', label: 'O-NET ปี 67', cls: 'bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border-slate-200' },
                      { setId: 'SET-PRE-2569', label: 'Pre O-NET 69', cls: 'col-span-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200' },
                    ].filter((btn) => !getExamSetObj(btn.setId).hiddenFromStudent);
                    const visibleCustomRealSets = examSets.filter(
                      (s) =>
                        !s.hiddenFromStudent &&
                        ![
                          'SET-TEACHER-PRACTICE',
                          'SET-REAL-2566',
                          'SET-REAL-2567',
                          'SET-REAL-2568',
                          'SET-PRE-2569',
                        ].includes(s.id) &&
                        String(s.year).trim() !== '2568' &&
                        (s.category === 'real_onet' || s.category === 'pre_onet' || s.category === 'custom') &&
                        (s.subject === sub.id ||
                          questions.some((q) => q.examSetId === s.id && q.subject === sub.id))
                    );

                    return (
                      <div
                        key={sub.id}
                        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-3xl">{sub.icon}</span>
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${sub.lightBg} ${sub.textClass}`}>
                              {sub.code}
                            </span>
                          </div>
                          <h4 className="text-lg font-extrabold text-slate-900 mb-1">{sub.name}</h4>
                          <div className="text-xs text-slate-600 space-y-1 mb-3">
                            <div>
                              แนวข้อสอบ (ครูสร้าง):{' '}
                              <strong className="text-emerald-700">
                                {subPractice.sets.length === 0
                                  ? 'ปิดชั่วคราวโดยครู'
                                  : `${PRACTICE_EXAM_QUESTION_COUNT} ข้อ (${PRACTICE_EXAM_DURATION_MINUTES} นาที)`}
                              </strong>
                            </div>
                            <div className="flex items-center gap-1 text-slate-600">
                              <Clock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                              <span>
                                O-NET 2568:{' '}
                                <strong className="text-rose-700">
                                  {!subOnet68.isVisibleInMenu
                                    ? 'ปิดชั่วคราวโดยครู'
                                    : subOnet68.count > 0
                                    ? `${subOnet68.count} ข้อ (${onet68DurationMin} นาที)`
                                    : 'รอไฟล์ JSON'}
                                </strong>
                              </span>
                            </div>
                            <div className="flex items-center gap-1 text-slate-600">
                              <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                              <span>ข้อสอบจริง 66–67 / Pre 69: <strong className="text-indigo-700">{officialCount} ข้อ</strong> (1 ชม.)</span>
                            </div>
                          </div>

                          <div className="space-y-1.5 mb-4">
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

                          <div className="space-y-2">
                            <button
                              type="button"
                              disabled={subPractice.sets.length === 0}
                              onClick={() => {
                                setSelectedSubject(sub.id);
                                setStudentExamMode('practice');
                                setSelectedPracticeSetId('all');
                                setExamFormatMode('mixed');
                                setStudentView('setup');
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-800 text-xs font-extrabold transition-colors text-left flex items-center justify-between gap-2"
                            >
                              <span>ฝึกทำข้อสอบจากแนวข้อสอบ</span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-emerald-700 border border-emerald-200 shrink-0">
                                {subPractice.sets.length === 0
                                  ? 'ซ่อนโดยครู'
                                  : subPractice.count > 0
                                  ? `${Math.min(PRACTICE_EXAM_QUESTION_COUNT, subPractice.count)} ข้อ (คลัง ${subPractice.count})`
                                  : `${PRACTICE_EXAM_QUESTION_COUNT} ข้อ`}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={!subOnet68.isVisibleInMenu}
                              onClick={() => {
                                setSelectedSubject(sub.id);
                                setStudentExamMode('onet2568');
                                setSelectedExamSetId(subOnet68.targetSetId);
                                setExamFormatMode('mixed');
                                setStudentView('setup');
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed text-rose-800 text-xs font-extrabold transition-colors text-left flex items-center justify-between gap-2"
                            >
                              <span>ข้อสอบ ONET 2568</span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-rose-700 border border-rose-200 shrink-0">
                                {!subOnet68.isVisibleInMenu
                                  ? 'ซ่อนโดยครู'
                                  : subOnet68.count > 0
                                  ? `${subOnet68.count} ข้อ • ${onet68DurationMin} นาที`
                                  : 'รอ JSON'}
                              </span>
                            </button>

                            <div className="text-[11px] font-bold text-slate-500 pt-1">
                              ข้อสอบจริง / Pre O-NET (1 ชม.):
                            </div>
                            {visibleCoreRealBtns.length > 0 ? (
                              <div className="grid grid-cols-2 gap-1.5">
                                {visibleCoreRealBtns.map((btn) => (
                                  <button
                                    key={btn.setId}
                                    type="button"
                                    onClick={() => {
                                      setSelectedSubject(sub.id);
                                      setStudentExamMode('real');
                                      setSelectedExamSetId(btn.setId);
                                      setExamFormatMode('mixed');
                                      setStudentView('setup');
                                    }}
                                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-extrabold transition-colors text-center ${btn.cls}`}
                                  >
                                    {btn.label}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              visibleCustomRealSets.length === 0 && (
                                <div className="text-[11px] text-slate-400 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-center">
                                  ยังไม่มีชุดข้อสอบจริงที่เปิดแสดง
                                </div>
                              )
                            )}

                            {visibleCustomRealSets.map((realJsonSet) => {
                              const cCount = questions.filter(
                                (q) => q.examSetId === realJsonSet.id && q.subject === sub.id
                              ).length;
                              return (
                                <button
                                  key={realJsonSet.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedSubject(sub.id);
                                    setStudentExamMode('real');
                                    setSelectedExamSetId(realJsonSet.id);
                                    setExamFormatMode('mixed');
                                    setStudentView('setup');
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-800 text-[11px] font-extrabold transition-colors text-center truncate"
                                  title={realJsonSet.title}
                                >
                                  O-NET ปี {realJsonSet.year}: {realJsonSet.title} ({cCount} ข้อ)
                                </button>
                              );
                            })}
                          </div>
                        </div>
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
                                  {(() => {
                                    const resSetObj = getExamSetObj(res.examSetId);
                                    const use2Dec = isOnet2568EngScoringRule({
                                      subject: res.subject,
                                      examSetId: res.examSetId,
                                      examYear: resSetObj.year,
                                      examCategory: resSetObj.category,
                                      totalQuestions: res.details?.length,
                                      totalScore: res.total,
                                    });
                                    const dp = use2Dec ? 2 : 0;
                                    return `${formatOnetScoreDisplay(res.score, dp)}/${formatOnetScoreDisplay(res.total, dp)} (${use2Dec ? res.percentage.toFixed(2) : res.percentage}%)`;
                                  })()}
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

          {/* ---------------- VIEW 2: EXAM SETUP ---------------- */}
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
                  <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                    {studentExamMode === 'practice'
                      ? `ฝึกทำข้อสอบจากแนวข้อสอบ • กำหนด ${PRACTICE_EXAM_QUESTION_COUNT} ข้อ • จับเวลา ${PRACTICE_EXAM_DURATION_MINUTES} นาที`
                      : studentExamMode === 'onet2568'
                      ? `ข้อสอบ ONET 2568 (จากไฟล์ JSON) • ${basePoolBySource.length} ข้อ • จับเวลา ${effectiveTargetDurationMinutes} นาที${isEng2568Active ? ' • เต็ม 100.00 คะแนน' : ''}`
                      : isTeacherJsonRealSet
                      ? `ข้อสอบจริง O-NET ปี ${activeExamYear} (JSON) • ${effectiveTargetQuestionCount} ข้อ • จับเวลา ${effectiveTargetDurationMinutes} นาที`
                      : `ข้อสอบจริง / Pre O-NET • ${officialQuestionCount} ข้อ • จับเวลา ${effectiveTargetDurationMinutes} นาที`}
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    วิชา{getSubjectObj(selectedSubject).name} ({getSubjectObj(selectedSubject).code})
                  </h2>
                </div>
              </div>

              <div className="space-y-6">
                {/* 1. เลือกรูปแบบการเข้าสอบ */}
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-3">
                    1. เลือกรูปแบบการเข้าสอบ
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setStudentExamMode('practice');
                        setSelectedPracticeSetId('all');
                        if (examFormatMode === 'onet68_special') setExamFormatMode('mixed');
                      }}
                      className={`p-4 rounded-2xl border-2 text-left transition-all ${
                        studentExamMode === 'practice'
                          ? 'border-emerald-600 bg-emerald-50/80 shadow-sm ring-1 ring-emerald-200'
                          : 'border-slate-200 hover:border-emerald-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="px-2 py-0.5 rounded-md border bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] font-extrabold">
                          แนวข้อสอบ
                        </span>
                        <span className="text-[11px] font-extrabold text-emerald-700">
                          {PRACTICE_EXAM_QUESTION_COUNT} ข้อ • {PRACTICE_EXAM_DURATION_MINUTES} นาที
                        </span>
                      </div>
                      <div className="font-extrabold text-sm text-slate-900">
                        ฝึกทำข้อสอบจากแนวข้อสอบ
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        ดึงจากข้อสอบที่ครูให้ระบบสร้างเอง (ที่ไม่ใช่ O-NET)
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudentExamMode('onet2568');
                        setSelectedExamSetId(activeOnet2568Info.targetSetId);
                        setExamFormatMode('mixed');
                      }}
                      className={`p-4 rounded-2xl border-2 text-left transition-all ${
                        studentExamMode === 'onet2568'
                          ? 'border-rose-600 bg-rose-50/80 shadow-sm ring-1 ring-rose-200'
                          : 'border-slate-200 hover:border-rose-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="px-2 py-0.5 rounded-md border bg-rose-600 text-white border-rose-600 text-[10px] font-extrabold">
                          ฉบับจริง JSON
                        </span>
                        <span className="text-[11px] font-extrabold text-rose-700">
                          {activeOnet2568Info.count > 0
                            ? `${activeOnet2568Info.count} ข้อ • ${ONET_2568_BLUEPRINT_SPEC[selectedSubject as 'thai' | 'math' | 'sci' | 'eng']?.durationMinutes ?? 60} นาที`
                            : 'รอ JSON'}
                        </span>
                      </div>
                      <div className="font-extrabold text-sm text-slate-900">
                        ข้อสอบ ONET 2568
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {selectedSubject === 'eng'
                          ? '32 ข้อ • 90 นาที • เต็ม 100.00 คะแนน (ข้อละ 3.125)'
                          : 'ยกมาจากข้อสอบจริง O-NET 2568 ตามไฟล์ JSON ทุกประการ'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudentExamMode('real');
                        const currentRealObj = getExamSetObj(selectedExamSetId);
                        if (
                          selectedExamSetId === 'SET-REAL-2568' ||
                          currentRealObj.hiddenFromStudent ||
                          currentRealObj.category === 'practice'
                        ) {
                          const fallbackVisible = ['SET-REAL-2567', 'SET-REAL-2566', 'SET-PRE-2569'].find(
                            (id) => !getExamSetObj(id).hiddenFromStudent
                          );
                          if (fallbackVisible) setSelectedExamSetId(fallbackVisible);
                        }
                        setExamFormatMode('mixed');
                      }}
                      className={`p-4 rounded-2xl border-2 text-left transition-all ${
                        studentExamMode === 'real'
                          ? 'border-indigo-600 bg-indigo-50/80 shadow-sm ring-1 ring-indigo-200'
                          : 'border-slate-200 hover:border-indigo-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="px-2 py-0.5 rounded-md border bg-indigo-100 text-indigo-700 border-indigo-200 text-[10px] font-extrabold">
                          สนามสอบจำลอง
                        </span>
                        <span className="text-[11px] font-extrabold text-indigo-700">
                          {officialQuestionCount} ข้อ • 60 นาที
                        </span>
                      </div>
                      <div className="font-extrabold text-sm text-slate-900">
                        ข้อสอบจริง / Pre O-NET
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        เลือกทำข้อสอบ O-NET ปี 66, 67 หรือ Pre O-NET 69 (1 ชม.)
                      </div>
                    </button>
                  </div>

                  {studentExamMode === 'practice' ? (
                    <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-emerald-900">
                          คลังแนวข้อสอบที่ครูให้ระบบสร้างเอง (เชื่อมจากเมนูการจัดการฐานข้อมูลข้อสอบ) • วิชา{getSubjectObj(selectedSubject).name}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-lg bg-white border border-emerald-200 text-[11px] font-extrabold text-emerald-700">
                          คลังแนวข้อสอบ {basePoolBySource.length} ข้อ
                        </span>
                      </div>
                      <p className="text-xs text-emerald-800">
                        ข้อสอบส่วนนี้ดึงมาจากชุดแนวข้อสอบที่ครูเปิดใช้งานในเมนูการจัดการฐานข้อมูลข้อสอบ (ชุดละ {PRACTICE_EXAM_QUESTION_COUNT} ข้อ) พร้อมจับเวลาฝึกทำ {PRACTICE_EXAM_DURATION_MINUTES} นาที
                      </p>
                      {activePracticeInfo.sets.length > 1 && (
                        <div className="pt-1 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedPracticeSetId('all')}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                              selectedPracticeSetId === 'all'
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            รวมทุกชุดแนวข้อสอบ ({activePracticeInfo.count} ข้อ)
                          </button>
                          {activePracticeInfo.sets.map((pSet) => {
                            const pCount = activePracticeInfo.questions.filter(
                              (q) => q.examSetId === pSet.id
                            ).length;
                            return (
                              <button
                                key={pSet.id}
                                type="button"
                                onClick={() => setSelectedPracticeSetId(pSet.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                  selectedPracticeSetId === pSet.id
                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                    : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                }`}
                              >
                                {pSet.title} ({pCount} ข้อ)
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : studentExamMode === 'onet2568' ? (
                    <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/70 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-rose-900">
                          ข้อสอบ ONET 2568 ฉบับจริงจากไฟล์ JSON • วิชา{getSubjectObj(selectedSubject).name}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-lg bg-white border border-rose-200 text-[11px] font-extrabold text-rose-700">
                          โหลดจาก JSON {basePoolBySource.length} ข้อ
                        </span>
                      </div>
                      {activeOnet2568Info.availableSets.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {activeOnet2568Info.availableSets.map((setItem) => {
                            const sCount = activeOnet2568Info.questions.filter(
                              (q) => q.examSetId === setItem.id
                            ).length;
                            const isActive = activeTargetSetId === setItem.id;
                            return (
                              <button
                                key={setItem.id}
                                type="button"
                                onClick={() => setSelectedExamSetId(setItem.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                  isActive
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-100'
                                }`}
                              >
                                {setItem.title} ({sCount} ข้อ)
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {basePoolBySource.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-xs text-rose-800">
                            ใช้ข้อสอบจริง O-NET ปีการศึกษา 2568 จำนวน {basePoolBySource.length} ข้อ จัดเรียงตามข้อสอบจริงตั้งแต่ข้อ 1–{basePoolBySource.length} พร้อมเนื้อเรื่อง บทสนทนา รูปภาพ และตัวเลือกตามต้นฉบับทุกประการ (จับเวลา {effectiveTargetDurationMinutes} นาที)
                          </p>
                          {isEng2568Active && (
                            <div className="rounded-xl bg-white/90 border border-rose-200 p-3 text-xs text-rose-950 space-y-1.5">
                              <div className="font-extrabold text-rose-800">
                                เกณฑ์คะแนนหลัก O-NET ภาษาอังกฤษ ปี 2568 (เต็ม 100.00 คะแนน • เวลา 90 นาที):
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-slate-700">
                                <div>• <strong>ข้อละ {ONET_2568_ENG_POINTS_PER_ITEM} คะแนนเท่ากันทุกข้อ</strong> (ไม่มีติดลบ)</div>
                                <div>• สูตร: จำนวนข้อที่ทำถูก × {ONET_2568_ENG_POINTS_PER_ITEM} (ทศนิยม 2 ตำแหน่ง)</div>
                                <div>• ปรนัย 4 ตัวเลือก 31 ข้อ = <strong>96.875 คะแนน</strong></div>
                                <div>• เรียงลำดับ (ข้อ 10) 1 ข้อ = <strong>3.125 คะแนน</strong> (ต้องเรียง D-A-B-C-F-E ถูกครบทุกตำแหน่ง ผิด 1 ตำแหน่งได้ 0)</div>
                              </div>
                              <div className="pt-1 border-t border-rose-100 text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
                                <span><strong>Part 1</strong> Listening &amp; Speaking (1–9): 28.125</span>
                                <span><strong>Part 2</strong> Reading (10–23): 43.75</span>
                                <span><strong>Part 3</strong> Writing (24–32): 28.125</span>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-semibold">
                          ยังไม่มีไฟล์ JSON ข้อสอบ O-NET 2568 สำหรับวิชา{getSubjectObj(selectedSubject).name} — ครูสามารถนำเข้าไฟล์ JSON ได้ที่เมนู &ldquo;การจัดการฐานข้อมูลข้อสอบ&rdquo;
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="text-xs font-bold text-slate-600 mb-2">
                        เลือกชุดข้อสอบจริง O-NET ปี 66–67, Pre O-NET ปี 69 หรือชุดข้อสอบที่ครูเชื่อมจากฐานข้อมูล:
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          {
                            id: 'SET-REAL-2566',
                            badge: 'ข้อสอบจริง สทศ.',
                            badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
                            title: 'ข้อสอบจริง O-NET ปี 2566',
                            desc: `อ้างอิงข้อสอบจริง ปี 2566 (${getOnetOfficialSpecForYear('2566', selectedSubject)?.totalQuestions ?? officialQuestionCount} ข้อ)`,
                          },
                          {
                            id: 'SET-REAL-2567',
                            badge: 'ข้อสอบจริง สทศ.',
                            badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
                            title: 'ข้อสอบจริง O-NET ปี 2567',
                            desc: `อ้างอิงข้อสอบจริง ปี 2567 (${getOnetOfficialSpecForYear('2567', selectedSubject)?.totalQuestions ?? officialQuestionCount} ข้อ)`,
                          },
                          {
                            id: 'SET-PRE-2569',
                            badge: 'Pre O-NET ปี 69',
                            badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
                            title: 'ข้อสอบ Pre O-NET ปี 2569',
                            desc: `อ้างอิงมาตรฐาน O-NET (${getOnetOfficialSpecForYear('2569', selectedSubject)?.totalQuestions ?? officialQuestionCount} ข้อ)`,
                          },
                        ]
                          .filter((menuBtn) => !getExamSetObj(menuBtn.id).hiddenFromStudent)
                          .map((menuBtn) => {
                            const countInSet = questions.filter(
                              (q) => q.subject === selectedSubject && q.examSetId === menuBtn.id
                            ).length;
                            const isSelected = selectedExamSetId === menuBtn.id;

                            return (
                              <button
                                key={menuBtn.id}
                                type="button"
                                onClick={() => {
                                  setSelectedExamSetId(menuBtn.id);
                                  setExamFormatMode('mixed');
                                }}
                                className={`p-4 rounded-2xl border-2 text-left transition-all ${
                                  isSelected
                                    ? 'border-indigo-600 bg-indigo-50/80 shadow-sm ring-1 ring-indigo-200'
                                    : 'border-slate-200 hover:border-indigo-300 bg-white'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <span className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${menuBtn.badgeClass}`}>
                                    {menuBtn.badge}
                                  </span>
                                  <span className="text-[11px] font-bold text-slate-500">
                                    คลัง {countInSet} ข้อ
                                  </span>
                                </div>
                                <div className="font-extrabold text-sm text-slate-900">{menuBtn.title}</div>
                                <div className="text-xs text-slate-500 mt-0.5">{menuBtn.desc}</div>
                              </button>
                            );
                          })}
                      </div>

                      {/* แสดงชุดข้อสอบจริง O-NET ที่ครูสร้าง/นำเข้าจาก JSON เพิ่มเติม (เฉพาะชุดที่เปิดแสดงให้นักเรียน) */}
                      {examSets.filter(
                        (s) =>
                          !s.hiddenFromStudent &&
                          ![
                            'SET-TEACHER-PRACTICE',
                            'SET-REAL-2566',
                            'SET-REAL-2567',
                            'SET-REAL-2568',
                            'SET-PRE-2569',
                          ].includes(s.id) &&
                          String(s.year).trim() !== '2568' &&
                          (s.category === 'real_onet' || s.category === 'pre_onet' || s.category === 'custom') &&
                          (s.subject === selectedSubject ||
                            questions.some((q) => q.examSetId === s.id && q.subject === selectedSubject))
                      ).length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-200 space-y-2">
                          <div className="text-xs font-bold text-violet-800">
                            ข้อสอบจริง O-NET อื่นๆ ที่ครูเชื่อมจากฐานข้อมูล (วิชา{getSubjectObj(selectedSubject).name}):
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {examSets
                              .filter(
                                (s) =>
                                  !s.hiddenFromStudent &&
                                  ![
                                    'SET-TEACHER-PRACTICE',
                                    'SET-REAL-2566',
                                    'SET-REAL-2567',
                                    'SET-REAL-2568',
                                    'SET-PRE-2569',
                                  ].includes(s.id) &&
                                  String(s.year).trim() !== '2568' &&
                                  (s.category === 'real_onet' || s.category === 'pre_onet' || s.category === 'custom') &&
                                  (s.subject === selectedSubject ||
                                    questions.some((q) => q.examSetId === s.id && q.subject === selectedSubject))
                              )
                              .map((extraSet) => {
                                const subCount = questions.filter(
                                  (q) => q.examSetId === extraSet.id && q.subject === selectedSubject
                                ).length;
                                return (
                                  <button
                                    key={extraSet.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedExamSetId(extraSet.id);
                                      setExamFormatMode('mixed');
                                    }}
                                    className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                                      selectedExamSetId === extraSet.id
                                        ? 'border-violet-600 bg-violet-50/80 shadow-sm ring-1 ring-violet-200'
                                        : 'border-slate-200 bg-white hover:border-violet-300'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                      <span className="px-2 py-0.5 rounded-md border bg-rose-100 text-rose-700 border-rose-200 text-[10px] font-extrabold">
                                        {extraSet.year === '2569'
                                          ? 'Pre O-NET ปี 69 (JSON)'
                                          : `ข้อสอบจริง O-NET ปี ${extraSet.year} (JSON)`}
                                      </span>
                                      <span className="text-[11px] font-bold text-slate-600">
                                        {subCount} ข้อ
                                      </span>
                                    </div>
                                    <div className="font-extrabold text-sm text-slate-900">
                                      {extraSet.title}
                                    </div>
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      )}
                    </>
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

                {/* 2. เลือกรูปแบบข้อสอบ */}
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-3">
                    {studentExamMode === 'onet2568'
                      ? '2. รูปแบบข้อสอบ (ยกมาจากข้อสอบจริง O-NET 2568 ทุกประการ)'
                      : `2. เลือกรูปแบบข้อสอบ (Multiple Choice / Dropdown / Drag & Drop ${studentExamMode === 'real' ? '/ รูปแบบ O-NET' : ''})`}
                  </label>
                  {studentExamMode === 'onet2568' ? (
                    <div className="p-4 rounded-2xl border-2 border-rose-500 bg-rose-50/50 space-y-1">
                      <div className="font-extrabold text-sm text-rose-950">
                        เรียงตามต้นฉบับข้อสอบจริง O-NET ปีการศึกษา 2568 (ครบทั้ง {basePoolBySource.length} ข้อ)
                      </div>
                      <div className="text-xs text-rose-800">
                        ระบบจะแสดงข้อสอบเรียงตามลำดับข้อจริงตั้งแต่ข้อ 1 ถึงข้อ {basePoolBySource.length} พร้อมรูปแบบคำถามจริง (ปรนัย / Dropdown / เรียงลำดับ / รูปภาพประกอบ) โดยไม่สุ่มสลับและไม่นำข้อสอบจากชุดอื่นมาปะปน
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          {
                            id: 'mixed' as const,
                            title:
                              studentExamMode === 'practice'
                                ? 'ผสมผสานตามที่ครูสร้าง (แนะนำ)'
                                : 'ผสมผสานทุกรูปแบบตามจริง (แนะนำ)',
                            desc:
                              studentExamMode === 'practice'
                                ? 'จัดครบ 20 ข้อจากคลังแนวข้อสอบที่ครูสร้าง (Multiple Choice + Dropdown + Drag & Drop)'
                                : 'จัดข้อสอบให้ครบจำนวนและรูปแบบตามชุดข้อสอบจริงหรือ Pre O-NET ที่เลือก',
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
                          ...(studentExamMode === 'real'
                            ? [
                                {
                                  id: 'onet68_special' as const,
                                  title: 'เฉพาะรูปแบบเฉพาะ O-NET',
                                  desc: 'ระบายตัวเลข • ถูก-ผิด • เรียงลำดับ • เชิงซ้อน • อัตนัย 30.1/30.2',
                                },
                              ]
                            : []),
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
                          หากชุดที่เลือกยังไม่มีรูปแบบที่ต้องการ ให้ดึงข้อสอบวิชาเดียวกันมาเสริมให้ครบอัตโนมัติ
                        </span>
                      </label>
                    </>
                  )}
                </div>

                {/* 3. จำนวนข้อสอบและเวลาสอบ */}
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-3">
                    {studentExamMode === 'practice'
                      ? `3. จำนวนข้อสอบและเวลาสอบ (ระบบกำหนด ${PRACTICE_EXAM_QUESTION_COUNT} ข้อ • ${PRACTICE_EXAM_DURATION_MINUTES} นาที)`
                      : studentExamMode === 'onet2568'
                      ? `3. จำนวนข้อสอบและเวลาสอบ (ตามข้อสอบจริง O-NET 2568 จากไฟล์ JSON • จับเวลา ${effectiveTargetDurationMinutes} นาที)`
                      : `3. จำนวนข้อสอบและเวลาสอบ (อ้างอิงจำนวนข้อตามข้อสอบจริง สทศ. • จับเวลา ${effectiveTargetDurationMinutes} นาที)`}
                  </label>
                  <div
                    className={`p-4 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 ${
                      studentExamMode === 'practice'
                        ? 'border-emerald-600 bg-emerald-50/70'
                        : studentExamMode === 'onet2568'
                        ? 'border-rose-600 bg-rose-50/70'
                        : 'border-indigo-600 bg-indigo-50/70'
                    }`}
                  >
                    <div>
                      <div
                        className={`text-base font-extrabold ${
                          studentExamMode === 'practice'
                            ? 'text-emerald-900'
                            : studentExamMode === 'onet2568'
                            ? 'text-rose-900'
                            : 'text-indigo-900'
                        }`}
                      >
                        {studentExamMode === 'practice'
                          ? `จำนวน ${PRACTICE_EXAM_QUESTION_COUNT} ข้อ • จับเวลา ${PRACTICE_EXAM_DURATION_MINUTES} นาที`
                          : isEng2568Active
                          ? `จำนวน ${effectiveTargetQuestionCount} ข้อ • จับเวลา 90 นาที (1 ชั่วโมง 30 นาที) • คะแนนเต็ม 100.00`
                          : `จำนวน ${effectiveTargetQuestionCount} ข้อ • จับเวลา ${effectiveTargetDurationMinutes} นาที`}
                      </div>
                      <div
                        className={`text-xs font-semibold mt-0.5 ${
                          studentExamMode === 'practice'
                            ? 'text-emerald-700'
                            : studentExamMode === 'onet2568'
                            ? 'text-rose-700'
                            : 'text-indigo-700'
                        }`}
                      >
                        {studentExamMode === 'practice'
                          ? `แนวข้อสอบจากคลังที่ครูสร้าง วิชา${getSubjectObj(selectedSubject).name}`
                          : studentExamMode === 'onet2568'
                          ? `${activeOnet2568Info.setTitle} • วิชา${getSubjectObj(selectedSubject).name} (จากไฟล์ JSON)`
                          : isTeacherJsonRealSet
                          ? `${activeSelectedSetObj.title} • วิชา${getSubjectObj(selectedSubject).name} (JSON)`
                          : activeOfficialSpec?.summaryText ||
                            `อ้างอิงจำนวนข้อสอบจริงวิชา${getSubjectObj(selectedSubject).name}`}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-xl text-white text-xs font-extrabold shrink-0 ${
                        studentExamMode === 'practice'
                          ? 'bg-emerald-600'
                          : studentExamMode === 'onet2568' || isTeacherJsonRealSet
                          ? 'bg-rose-600'
                          : 'bg-indigo-600'
                      }`}
                    >
                      {studentExamMode === 'practice'
                        ? 'แนวข้อสอบ (20 ข้อ / 40 นาที)'
                        : studentExamMode === 'onet2568'
                        ? `O-NET 2568 (${effectiveTargetQuestionCount} ข้อ / ${effectiveTargetDurationMinutes} นาที)`
                        : isTeacherJsonRealSet
                        ? `O-NET จริง ปี ${activeExamYear} (${effectiveTargetQuestionCount} ข้อ)`
                        : activeExamYear === '2569'
                        ? 'Pre O-NET ปี 69'
                        : `O-NET จริง ปี ${activeExamYear}`}
                    </span>
                  </div>
                </div>

                {availablePoolForSetup.length === 0 && studentExamMode !== 'onet2568' && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                    <span>
                      {examFormatMode !== 'mixed'
                        ? 'ชุดข้อสอบที่เลือกยังไม่มีข้อสอบในรูปแบบที่กรองไว้ กรุณากดสลับเป็นแบบผสมผสานเพื่อเข้าทำข้อสอบชุดนี้'
                        : 'ยังไม่มีข้อสอบในชุดที่เลือก (คลังข้อสอบในเครื่องหรือ Google Sheets ว่างอยู่) กดปุ่มเพื่อเติมข้อสอบมาตรฐานและเข้าทำทันที'}
                    </span>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {examFormatMode !== 'mixed' && (
                        <button
                          type="button"
                          onClick={() => setExamFormatMode('mixed')}
                          className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold"
                        >
                          ใช้รูปแบบผสมผสาน (เข้าทำได้ทันที)
                        </button>
                      )}
                      {basePoolBySource.length === 0 && (
                        <button
                          type="button"
                          onClick={handleEnsureStarterQuestionsForSetup}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                        >
                          เติมข้อสอบมาตรฐานเข้าคลังทันที
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={startExamSession}
                  className={`w-full py-4 rounded-2xl text-white font-extrabold text-base shadow-lg transition-all flex items-center justify-center gap-2 ${
                    availablePoolForSetup.length === 0
                      ? 'bg-slate-400 hover:bg-slate-500 shadow-none'
                      : studentExamMode === 'practice'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'
                      : studentExamMode === 'onet2568'
                      ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-200'
                      : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200'
                  }`}
                >
                  <Clock className="w-5 h-5" />
                  <span>
                    {studentExamMode === 'practice'
                      ? `เริ่มฝึกทำข้อสอบจับเวลา ${PRACTICE_EXAM_DURATION_MINUTES} นาที (${PRACTICE_EXAM_QUESTION_COUNT} ข้อ)`
                      : studentExamMode === 'onet2568'
                      ? `เริ่มทำข้อสอบ O-NET 2568 จับเวลา ${effectiveTargetDurationMinutes} นาที (${effectiveTargetQuestionCount} ข้อ)`
                      : `เริ่มจับเวลา ${effectiveTargetDurationMinutes} นาที และทำข้อสอบ (${effectiveTargetQuestionCount} ข้อ)`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ---------------- VIEW 3: ACTIVE EXAM INTERFACE ---------------- */}
          {studentView === 'exam' && examQuestions.length === 0 && (
            <div className="max-w-xl mx-auto bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
              <div className="text-lg font-extrabold text-slate-900">ไม่พบรายการข้อสอบในรอบสอบนี้</div>
              <p className="text-sm text-slate-500">
                กรุณากลับไปหน้าตั้งค่าการสอบเพื่อเลือกชุดข้อสอบหรือเติมข้อสอบมาตรฐานเข้าคลัง
              </p>
              <button
                type="button"
                onClick={() => setStudentView('setup')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
              >
                กลับไปหน้าตั้งค่าการสอบ
              </button>
            </div>
          )}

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
                        ข้อที่ {currentQIndex + 1} จาก {examQuestions.length} ข้อ •{' '}
                        {totalExamTimeSec === PRACTICE_EXAM_DURATION_SECONDS
                          ? `ฝึกทำข้อสอบจากแนวข้อสอบ (จับเวลา ${PRACTICE_EXAM_DURATION_MINUTES} นาที)`
                          : studentExamMode === 'onet2568'
                          ? `ข้อสอบ O-NET 2568 (จับเวลา ${Math.round(totalExamTimeSec / 60)} นาที${selectedSubject === 'eng' ? ' • ข้อละ 3.125 คะแนน' : ''})`
                          : `ข้อสอบจริง/Pre O-NET (จับเวลา ${Math.round(totalExamTimeSec / 60)} นาที/วิชา)`}
                      </div>
                    </div>
                  </div>

                  <div className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono font-extrabold text-base ${
                    timeLeftSec < 300 ? 'bg-rose-100 text-rose-700 animate-pulse' : 'bg-indigo-50 text-indigo-700'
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
                            ข้อที่ {currentQ.itemNumber || currentQIndex + 1}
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

                      {currentQ.questionImage && (
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 inline-block max-w-full">
                          <img
                            src={currentQ.questionImage}
                            alt={`รูปประกอบคำถามข้อที่ ${currentQIndex + 1}`}
                            onClick={() => setExamImageLightbox(currentQ.questionImage || null)}
                            className="max-h-72 max-w-full rounded-xl object-contain bg-white cursor-zoom-in mx-auto"
                          />
                          <div className="text-[11px] text-slate-400 text-center mt-1.5">
                            คลิกที่รูปภาพเพื่อขยายดูขนาดใหญ่
                          </div>
                        </div>
                      )}

                      {currentQ.type === 'mc' && (
                        <div className="space-y-3">
                          {(currentQ.options || []).map((opt, oIdx) => {
                            const choiceLabels =
                              currentQ.subject === 'eng'
                                ? ['A', 'B', 'C', 'D', 'E']
                                : ['ก', 'ข', 'ค', 'ง', 'จ'];
                            const selected = currentAns === oIdx;
                            const optImg = currentQ.optionImages?.[oIdx];
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => setUserAnswers(prev => ({ ...prev, [currentQIndex]: oIdx }))}
                                className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3.5 ${
                                  selected
                                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 shadow-sm'
                                    : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50 text-slate-700'
                                }`}
                              >
                                <span className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 mt-0.5 ${
                                  selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  {choiceLabels[oIdx] || oIdx + 1}
                                </span>
                                <div className="flex-1 space-y-2">
                                  {opt && <div className="font-medium text-sm sm:text-base">{opt}</div>}
                                  {optImg && (
                                    <img
                                      src={optImg}
                                      alt={`รูปตัวเลือก ${choiceLabels[oIdx] || oIdx + 1}`}
                                      className="max-h-40 rounded-xl border border-slate-200 bg-white p-1 object-contain"
                                    />
                                  )}
                                </div>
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
                            onClick={handleRequestSubmitExam}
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

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={handleRequestSubmitExam}
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-md transition-all"
                    >
                      ส่งข้อสอบและดูผลคะแนน
                    </button>

                    <button
                      type="button"
                      onClick={handleRequestBackToHomeFromExam}
                      className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 transition-all flex items-center justify-center gap-1.5"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>หน้าหลักและเลือกวิชาสอบ</span>
                    </button>
                  </div>
                </div>
              </div>

              {showIncompleteSubmitAlert && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-amber-200">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <XCircle className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-lg font-extrabold text-slate-900">โปรดทำข้อสอบให้เสร็จสมบูรณ์</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          ไม่สามารถส่งข้อสอบได้เนื่องจากยังทำข้อสอบไม่ครบทุกข้อ
                        </p>
                      </div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-950 font-semibold">
                      คุณทำข้อสอบไปแล้ว <strong>{examAnsweredCount}</strong> จากทั้งหมด{' '}
                      <strong>{examQuestions.length}</strong> ข้อ (ยังไม่ได้ทำ{' '}
                      <strong>{Math.max(0, examQuestions.length - examAnsweredCount)}</strong> ข้อ)
                    </div>
                    <div className="flex flex-col sm:flex-row justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={handleRequestBackToHomeFromExam}
                        className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200"
                      >
                        กลับเมนู &ldquo;หน้าหลักและเลือกวิชาสอบ&rdquo;
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowIncompleteSubmitAlert(false);
                          const firstUnansweredIdx = examQuestions.findIndex(
                            (q, idx) => !hasStudentAnsweredQuestion(q, userAnswers[idx])
                          );
                          if (firstUnansweredIdx >= 0) {
                            setCurrentQIndex(firstUnansweredIdx);
                          }
                        }}
                        className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white"
                      >
                        กลับไปทำข้อสอบต่อ
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {showExitExamConfirm && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-rose-200">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                        <Flag className="w-5 h-5" />
                      </div>
                      <h3 className="text-lg font-extrabold text-slate-900 leading-snug">
                        การทำข้อสอบยังไม่เสร็จสมบูรณ์ ยืนยันกลับหน้าหลักใช่หรือไม่
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600">
                      หากกลับไปยังเมนู &ldquo;หน้าหลักและเลือกวิชาสอบ&rdquo; ตอนนี้ คำตอบที่ทำไว้ในรอบนี้จะยังไม่ถูกบันทึกคะแนน
                    </p>
                    <div className="flex justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowExitExamConfirm(false)}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
                      >
                        ไม่ใช่
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmExitExamToHome}
                        className="px-6 py-2.5 rounded-xl text-sm font-extrabold bg-rose-600 hover:bg-rose-700 text-white"
                      >
                        ใช่
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {showSubmitConfirm && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
                    <h3 className="text-xl font-extrabold text-slate-900">ยืนยันการส่งข้อสอบ?</h3>
                    <p className="text-sm text-slate-600">
                      คุณทำข้อสอบไปแล้ว{' '}
                      <strong>{examAnsweredCount}</strong>{' '}
                      จากทั้งหมด <strong>{examQuestions.length}</strong> ข้อ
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

              {examImageLightbox && (
                <div
                  onClick={() => setExamImageLightbox(null)}
                  className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 cursor-zoom-out"
                >
                  <div className="max-w-4xl max-h-[90vh] bg-white rounded-2xl p-2 shadow-2xl">
                    <img
                      src={examImageLightbox}
                      alt="ขยายรูปประกอบคำถาม"
                      className="max-h-[85vh] max-w-full object-contain rounded-xl"
                    />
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

                  {(() => {
                    const isEng2568Result = isOnet2568EngScoringRule({
                      subject: latestExamResult.subject,
                      examSetId: latestExamResult.examSetId,
                      examYear: setObj.year,
                      examCategory: setObj.category,
                      totalQuestions: latestExamResult.details.length,
                      totalScore: latestExamResult.total,
                    });
                    const decPlaces = isEng2568Result ? 2 : 0;
                    const scoreStr = formatOnetScoreDisplay(latestExamResult.score, decPlaces);
                    const totalStr = formatOnetScoreDisplay(latestExamResult.total, decPlaces);
                    const pctStr = isEng2568Result
                      ? latestExamResult.percentage.toFixed(2)
                      : String(latestExamResult.percentage);

                    const correctCount = latestExamResult.details.filter((d) => d.isCorrect).length;
                    const mcStats = latestExamResult.details.reduce(
                      (acc, d, i) => {
                        const qItem = reviewQuestions[i];
                        if (!qItem || qItem.type === 'mc') {
                          acc.total += 1;
                          if (d.isCorrect) acc.correct += 1;
                        }
                        return acc;
                      },
                      { correct: 0, total: 0 }
                    );
                    const q10SpecialStats = latestExamResult.details.reduce(
                      (acc, d, i) => {
                        const qItem = reviewQuestions[i];
                        if (qItem?.type === 'dropdown' || qItem?.type === 'ordering') {
                          acc.total += 1;
                          if (d.isCorrect) acc.correct += 1;
                        }
                        return acc;
                      },
                      { correct: 0, total: 0 }
                    );
                    const partStats = ONET_2568_ENG_PARTS_SPEC.map((part) => {
                      let correctInPart = 0;
                      let totalInPart = 0;
                      latestExamResult.details.forEach((d, i) => {
                        const qItem = reviewQuestions[i];
                        const itemNo = qItem?.itemNumber ?? i + 1;
                        if (getOnet2568EngPartForItem(itemNo).id === part.id) {
                          totalInPart += 1;
                          if (d.isCorrect) correctInPart += 1;
                        }
                      });
                      const earnedPart = correctInPart * ONET_2568_ENG_POINTS_PER_ITEM;
                      return {
                        ...part,
                        correctInPart,
                        totalInPart,
                        earnedPart,
                      };
                    });

                    return (
                      <>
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
                              คะแนนของคุณ: {scoreStr} / {totalStr} ({pctStr}%)
                            </h2>
                            {isEng2568Result && (
                              <div className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5 inline-block">
                                สูตรคำนวณ: ทำถูก {correctCount} ข้อ × {ONET_2568_ENG_POINTS_PER_ITEM} คะแนน = {scoreStr} / {ONET_2568_ENG_TOTAL_SCORE}.00 คะแนน (ไม่มีติดลบ)
                              </div>
                            )}
                            <p className="text-sm text-slate-500">
                              ผู้เข้าสอบ: <strong>{currentStudent.name}</strong> ({currentStudent.classroom}) • วันที่สอบ: {formatDateThai(latestExamResult.date)}
                            </p>
                          </div>

                          <div className="lg:col-span-5 grid grid-cols-3 gap-3">
                            <div className="bg-indigo-600 text-white rounded-2xl p-4 text-center">
                              <div className="text-xs text-indigo-100 mb-1">คะแนนที่ได้</div>
                              <div className="text-xl sm:text-2xl font-extrabold">{scoreStr}/{totalStr}</div>
                            </div>
                            <div className="bg-slate-900 text-white rounded-2xl p-4 text-center">
                              <div className="text-xs text-slate-300 mb-1">ร้อยละ</div>
                              <div className="text-xl sm:text-2xl font-extrabold">{pctStr}%</div>
                            </div>
                            <div className="bg-slate-100 text-slate-800 rounded-2xl p-4 text-center">
                              <div className="text-xs text-slate-500 mb-1">เวลาที่ใช้</div>
                              <div className="text-xl font-extrabold">{formatTime(latestExamResult.timeSpentSec)}</div>
                            </div>
                          </div>
                        </div>

                        {isEng2568Result && (
                          <div className="bg-white rounded-3xl border border-rose-200 p-6 shadow-sm space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                                <BarChart3 className="w-5 h-5 text-rose-600" />
                                <span>โครงสร้างคะแนน O-NET ภาษาอังกฤษ ปี 2568 (แยกตามตอน &amp; Test Blueprint)</span>
                              </h3>
                              <span className="px-3 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-extrabold">
                                เกณฑ์ข้อละ {ONET_2568_ENG_POINTS_PER_ITEM} คะแนน • ทศนิยม 2 ตำแหน่ง
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Test Blueprint Breakdown */}
                              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                                <div className="text-xs font-extrabold text-slate-700 uppercase">
                                  สัดส่วนคะแนนตามรูปแบบข้อสอบ (Test Blueprint)
                                </div>
                                <div className="space-y-2 text-xs">
                                  <div className="bg-white rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2">
                                    <div>
                                      <div className="font-bold text-slate-900">ปรนัย 4 ตัวเลือก 1 คำตอบ</div>
                                      <div className="text-[11px] text-slate-500">
                                        {mcStats.total} ข้อ × 3.125 = 96.875 คะแนน (ตอบถูก {mcStats.correct} ข้อ)
                                      </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <div className="font-extrabold text-indigo-700 text-sm">
                                        {(mcStats.correct * ONET_2568_ENG_POINTS_PER_ITEM).toFixed(2)} คะแนน
                                      </div>
                                      <div className="text-[11px] text-slate-500">เต็ม 96.875</div>
                                    </div>
                                  </div>
                                  <div className="bg-white rounded-xl border border-orange-200 p-3 flex items-center justify-between gap-2">
                                    <div>
                                      <div className="font-bold text-slate-900">เลือกเติมคำ (Dropdown 6 ข้อย่อย — ข้อ 10 Beef Burger)</div>
                                      <div className="text-[11px] text-slate-500">
                                        ต้องเลือก D - A - B - C - F - E ถูกครบทั้ง 6 ข้อย่อย (ผิด 1 ข้อย่อย = 0)
                                      </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <div className={`font-extrabold text-sm ${q10SpecialStats.correct > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                                        {(q10SpecialStats.correct * ONET_2568_ENG_POINTS_PER_ITEM).toFixed(2)} คะแนน
                                      </div>
                                      <div className="text-[11px] text-slate-500">เต็ม 3.125</div>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Parts 1-3 Breakdown */}
                              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                                <div className="text-xs font-extrabold text-slate-700 uppercase">
                                  สัดส่วนคะแนนตามรายตอนในฉบับข้อสอบ (Parts)
                                </div>
                                <div className="space-y-2 text-xs">
                                  {partStats.map((part) => (
                                    <div
                                      key={part.id}
                                      className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center justify-between gap-2"
                                    >
                                      <div>
                                        <div className="font-bold text-slate-900">
                                          {part.title} ({part.thaiTitle})
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                          {part.rangeLabel} ({part.count} ข้อ) • ตอบถูก {part.correctInPart}/{part.totalInPart || part.count} ข้อ
                                        </div>
                                      </div>
                                      <div className="text-right shrink-0">
                                        <div className="font-extrabold text-indigo-700 text-sm">
                                          {part.earnedPart.toFixed(2)} คะแนน
                                        </div>
                                        <div className="text-[11px] text-slate-500">เต็ม {part.maxScore}</div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}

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
                      <span>เฉลยละเอียดรายข้อและมาตรฐานตัวชี้วัด (O-NET 66–68)</span>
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
                              ข้อที่ {q.itemNumber || idx + 1} •{' '}
                              {q.type === 'subjective_essay'
                                ? `ได้ ${detail.earnedPoints ?? 0}/${detail.maxPoints ?? 30} คะแนน`
                                : detail.maxPoints && detail.maxPoints !== 1
                                ? `${detail.isCorrect ? 'ถูกต้อง' : 'ตอบผิด'} (${detail.earnedPoints ?? 0}/${detail.maxPoints} คะแนน)`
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

                          {(() => {
                            const liveQ = questions.find((item) => item.id === q.id);
                            const qImg = q.questionImage || liveQ?.questionImage;
                            const optImgs = q.optionImages || liveQ?.optionImages;
                            const userOptIdx =
                              typeof detail.userAnswer === 'number' ? detail.userAnswer : -1;
                            const correctOptIdx = q.correctAnswer ?? 0;

                            return (
                              <>
                                {qImg && (
                                  <div className="mb-3">
                                    <img
                                      src={qImg}
                                      alt={`รูปประกอบคำถามข้อที่ ${idx + 1}`}
                                      className="max-h-48 rounded-xl border border-slate-200 bg-white p-1.5 object-contain"
                                    />
                                  </div>
                                )}

                                <div className="bg-white rounded-xl p-3.5 border border-slate-200 text-xs sm:text-sm space-y-2 mb-3">
                                  {q.type === 'mc' && (() => {
                                    const reviewLabels =
                                      q.subject === 'eng'
                                        ? ['A', 'B', 'C', 'D', 'E']
                                        : ['ก', 'ข', 'ค', 'ง', 'จ'];
                                    return (
                                      <>
                                        <div className="text-slate-600 space-y-1">
                                          <div>
                                            คำตอบของคุณ:{' '}
                                            <strong className={detail.isCorrect ? 'text-emerald-700' : 'text-rose-600'}>
                                              {userOptIdx >= 0 && q.options
                                                ? `${reviewLabels[userOptIdx] ? `${reviewLabels[userOptIdx]}. ` : ''}${q.options[userOptIdx] || `ตัวเลือกที่ ${userOptIdx + 1}`}`
                                                : 'ไม่ได้ตอบ'}
                                            </strong>
                                          </div>
                                          {userOptIdx >= 0 && optImgs?.[userOptIdx] && (
                                            <img
                                              src={optImgs[userOptIdx] || ''}
                                              alt="รูปคำตอบของคุณ"
                                              className="max-h-24 rounded-lg border border-slate-200 p-1 bg-white object-contain"
                                            />
                                          )}
                                        </div>
                                        <div className="text-emerald-700 font-bold space-y-1">
                                          <div>
                                            เฉลยที่ถูกต้อง:{' '}
                                            {q.options
                                              ? `${reviewLabels[correctOptIdx] ? `${reviewLabels[correctOptIdx]}. ` : ''}${q.options[correctOptIdx] || `ตัวเลือกที่ ${correctOptIdx + 1}`}`
                                              : ''}
                                          </div>
                                          {optImgs?.[correctOptIdx] && (
                                            <img
                                              src={optImgs[correctOptIdx] || ''}
                                              alt="รูปเฉลยที่ถูกต้อง"
                                              className="max-h-24 rounded-lg border border-emerald-200 p-1 bg-white object-contain"
                                            />
                                          )}
                                        </div>
                                      </>
                                    );
                                  })()}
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
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="font-bold text-slate-700">เปรียบเทียบคำตอบของคุณกับเฉลย (Dropdown):</div>
                                  {q.blanks?.length === 6 && Number(q.maxScore) === 3.125 && (
                                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-orange-50 border border-orange-200 text-orange-800">
                                      ลำดับเฉลย: {(q.blanks || []).map(b => b.correct).join(' - ')} (ต้องถูกครบทั้ง 6 ข้อย่อยได้ 3.125 คะแนน)
                                    </span>
                                  )}
                                </div>
                                {(q.blanks || []).map((b, bIdx) => {
                                  const studentMap = typeof detail.userAnswer === 'object' && detail.userAnswer !== null ? detail.userAnswer : {};
                                  const studentChoice = studentMap[b.id] || 'ไม่ได้เลือก';
                                  const blankOk = studentChoice === b.correct;
                                  const isSixSubItems = q.blanks?.length === 6 && Number(q.maxScore) === 3.125;
                                  return (
                                    <div key={b.id} className="text-slate-700 flex flex-wrap items-center gap-1.5">
                                      <span>
                                        • {isSixSubItems ? `ข้อย่อย 10.${bIdx + 1} (Picture ${bIdx + 1})` : `ช่องที่ ${bIdx + 1}`}:
                                      </span>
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
                              </>
                            );
                          })()}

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
                สาระสำคัญและตัวชี้วัดข้อสอบจริง O-NET ม.3 (ข้อสอบ O-NET จริง ปี 68 และ Pre O-NET ปี 69)
              </h2>
              <p className="text-sm text-slate-500 mb-6">
                แสดงสาระสำคัญ โครงสร้างข้อสอบ และตัวชี้วัดของข้อสอบ O-NET จริง ปี 68 กับ Pre O-NET ปี 69 แยกกันชัดเจน แต่รวมอยู่ในกลุ่มสาระวิชาเดียวกัน
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {SUBJECTS.map((sub) => {
                  const subKey = sub.id as 'math' | 'sci' | 'thai' | 'eng';
                  const guide = BLUEPRINT_GUIDES[subKey];
                  const spec68 = ONET_2568_BLUEPRINT_SPEC[subKey];
                  const spec69 = PRE_ONET_2569_SPEC[subKey];

                  return (
                    <div key={sub.id} className="border border-slate-200 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                        <span className="text-3xl">{sub.icon}</span>
                        <div>
                          <h3 className="font-extrabold text-slate-900">{guide.title}</h3>
                          <span className="text-xs text-slate-500">รหัสวิชา {sub.code}</span>
                        </div>
                      </div>

                      {/* แยกส่วน 1: ข้อสอบ O-NET จริง ปี 68 */}
                      <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-rose-800">
                            ข้อสอบ O-NET จริง ปี 2568 (สทศ.)
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold">
                            {spec68.totalQuestions} ข้อ • {spec68.durationMinutes} นาที{spec68.maxScore ? ` • เต็ม ${spec68.maxScore}` : ''}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-rose-900 bg-white/80 border border-rose-100 rounded-lg px-2.5 py-1.5">
                          {spec68.summaryText}
                        </p>
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {guide.onet2568Standards.map((st, i) => (
                            <li key={i} className="bg-white p-2 rounded-lg border border-rose-100">
                              <strong className="text-rose-900">{st.code}:</strong> {st.desc}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* แยกส่วน 2: ข้อสอบ Pre O-NET ปี 69 */}
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-amber-900">
                            ข้อสอบ Pre O-NET ปี 2569
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-extrabold">
                            {spec69.totalQuestions} ข้อ • {spec69.durationMinutes} นาที
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-amber-950 bg-white/80 border border-amber-100 rounded-lg px-2.5 py-1.5">
                          {spec69.summaryText}
                        </p>
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {guide.preOnet2569Standards.map((st, i) => (
                            <li key={i} className="bg-white p-2 rounded-lg border border-amber-100">
                              <strong className="text-amber-900">{st.code}:</strong> {st.desc}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* สูตรและหลักจำสำคัญ */}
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
    localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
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
      const setObj = getExamSetObj(r.examSetId);
      const use2Dec = isOnet2568EngScoringRule({
        subject: r.subject,
        examSetId: r.examSetId,
        examYear: setObj.year,
        examCategory: setObj.category,
        totalQuestions: r.details?.length,
        totalScore: r.total,
      });
      const dp = use2Dec ? 2 : 0;
      return `${st.studentCode},"${st.name}",${st.classroom},${sub.name},${formatOnetScoreDisplay(r.score, dp)},${formatOnetScoreDisplay(r.total, dp)},${use2Dec ? r.percentage.toFixed(2) : r.percentage}%,${r.date}`;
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
                O-NET Admin &amp; Teacher Portal
              </span>
              <span className="text-xs text-slate-400">สร้างข้อสอบอ้างอิง O-NET ปี 66–68 และ Pre O-NET ปี 69</span>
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
              onClick={() => setAdminTab('custom_exam')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white"
            >
              <Database className="w-4 h-4" />
              <span className="hidden sm:inline">การจัดการฐานข้อมูลข้อสอบ</span>
            </button>
            <button
              onClick={() => setAdminTab('ai_studio')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
            >
              <Target className="w-4 h-4" />
              <span className="hidden sm:inline">การวิเคราะห์โครงสร้างข้อสอบ</span>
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
              { id: 'custom_exam', label: 'การจัดการฐานข้อมูลข้อสอบ', icon: Database },
              { id: 'ai_studio', label: 'การวิเคราะห์โครงสร้างข้อสอบ', icon: Target },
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

        {/* วิเคราะห์ตัวชี้วัด O-NET (66–68) ควบรวมเข้าไปอยู่ในเมนู "คลังข้อสอบ" แล้ว */}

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

        {/* ---------------- TAB 6: การจัดการฐานข้อมูลข้อสอบ (เชื่อมเมนูเลือกข้อสอบนักเรียน + JSON + Blueprint) ---------------- */}
        {adminTab === 'custom_exam' && (
          <CustomExamBuilderTab
            examSets={examSets}
            allQuestions={questions}
            onSaveCustomExam={handleSaveCustomExam}
            onDeleteCustomSet={handleDeleteCustomSet}
            onUpdateExamSetStudentLink={handleUpdateExamSetStudentLink}
            onNotify={(msg) => showToast(msg)}
            blueprintGeneratorNode={
              <BlueprintGeneratorPanel
                examSets={examSets}
                blueprintStandards={BLUEPRINT_STANDARDS_MATRIX}
                onImportQuestions={handleImportStudioQuestions}
              />
            }
          />
        )}

        {/* ---------------- TAB 7: การวิเคราะห์โครงสร้างข้อสอบ (ข้อมูลการสอบจริงของนักเรียน + Radar + Item Difficulty p) ---------------- */}
        {adminTab === 'ai_studio' && (
          <ExamStructureAnalysisTab
            results={results}
            students={students}
            questions={questions}
            examSets={examSets}
            subjects={SUBJECTS}
            blueprintStandards={BLUEPRINT_STANDARDS_MATRIX}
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
              const isAllBackupEmpty =
                backup.examSets.length === 0 &&
                backup.students.length === 0 &&
                backup.questions.length === 0 &&
                backup.results.length === 0;
              if (isAllBackupEmpty) {
                localStorage.setItem(STORAGE_KEYS.EXPLICIT_EMPTY, '1');
              } else {
                localStorage.removeItem(STORAGE_KEYS.EXPLICIT_EMPTY);
              }
              const normalizedSets = ensureCoreExamSets(backup.examSets as ExamSetItem[], !isAllBackupEmpty);
              const normalizedQuestions = ensureCoreQuestions(backup.questions as QuestionItem[], !isAllBackupEmpty);
              setExamSets(normalizedSets);
              setStudents(backup.students as StudentItem[]);
              setQuestions(normalizedQuestions);
              setResults(backup.results as ExamResult[]);
              if (gasUrl) {
                await pushSnapshotToSheets(
                  {
                    ...backup,
                    examSets: normalizedSets,
                    questions: normalizedQuestions,
                  },
                  gasUrl,
                  'กู้คืนไฟล์ Backup และซิงก์ขึ้น Google Sheets เรียบร้อยแล้ว'
                );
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

      {/* 1. Single Student Add/Edit Modal */}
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
    </div>
  );
}

export default ONETPrepSystem;