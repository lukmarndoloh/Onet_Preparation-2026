import { parseJsonQuestionsImport } from '../utils/jsonQuestionImporter';
import { MAX_CUSTOM_EXAM_QUESTIONS, type OnetQuestionData } from '../utils/onet2568Spec';
import { ENGLISH_2568_RAW_JSON } from './english2568Raw';

export const ENGLISH_2568_REAL_SET_ID = 'SET-REAL-2568';
export const ENGLISH_2568_CUSTOM_SET_ID = ENGLISH_2568_REAL_SET_ID;

export const ENGLISH_2568_CUSTOM_SET = {
  id: ENGLISH_2568_REAL_SET_ID,
  category: 'real_onet',
  year: '2568',
  subject: 'eng',
  title: 'ข้อสอบจริง O-NET ปีการศึกษา 2568 (สทศ.)',
  description:
    'ข้อสอบ สทศ. ภาษาอังกฤษ รหัส 93 ปี 2568 (32 ข้อ จาก JSON) พร้อมช่องอัปโหลดรูปภาพในข้อ 10, 11 และ 24–27',
};

export function buildEnglish2568CustomQuestions(
  examSetId: string = ENGLISH_2568_REAL_SET_ID
): OnetQuestionData[] {
  const parsed = parseJsonQuestionsImport(ENGLISH_2568_RAW_JSON, {
    defaultExamSetId: examSetId,
    respectItemExamSetId: false,
    maxQuestions: MAX_CUSTOM_EXAM_QUESTIONS,
  });

  return parsed.questions.map((q, idx) => {
    const no = q.itemNumber || idx + 1;
    const defaultSectionTitle =
      no <= 9 ? 'Listening and Speaking' : no <= 23 ? 'Reading' : 'Writing';
    return {
      ...q,
      id: `Q-CUSTOM-ENG68-${String(no).padStart(2, '0')}`,
      examSetId,
      subject: 'eng',
      itemNumber: no,
      maxScore: 3.125,
      sectionTitle: q.sectionTitle || defaultSectionTitle,
    };
  });
}

export const ENGLISH_2568_CUSTOM_QUESTIONS: OnetQuestionData[] =
  buildEnglish2568CustomQuestions(ENGLISH_2568_REAL_SET_ID);
