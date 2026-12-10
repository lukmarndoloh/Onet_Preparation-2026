import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FilePlus2,
  Image as ImageIcon,
  Link2,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  buildOnet2568JsonTemplate,
  formatImportSummaryText,
  parseJsonQuestionsImport,
} from '../utils/jsonQuestionImporter';
import {
  getQuestionTypeLabel,
  MAX_CUSTOM_EXAM_QUESTIONS,
  type OnetQuestionData,
  type OnetQuestionType,
} from '../utils/onet2568Spec';
import {
  compressImageFileToDataUrl,
  isValidImageSource,
} from '../utils/imageUploadHelper';

export interface CustomExamSetMeta {
  id: string;
  category: string;
  year: string;
  subject?: string;
  title: string;
  description?: string;
  hiddenFromStudent?: boolean;
}

export interface SaveCustomExamPayload {
  mode: 'new_set' | 'existing_set';
  targetSetId: string;
  newSetTitle: string;
  targetYear?: string;
  targetSubject?: 'thai' | 'math' | 'sci' | 'eng';
  subjectScope: 'all' | 'thai' | 'math' | 'sci' | 'eng';
  studentMenuTarget?: 'practice' | 'onet2568' | 'real';
  questions: OnetQuestionData[];
  silent?: boolean;
}

interface CustomExamBuilderTabProps {
  examSets: CustomExamSetMeta[];
  allQuestions: OnetQuestionData[];
  onSaveCustomExam: (payload: SaveCustomExamPayload) => void;
  onDeleteCustomSet?: (setId: string) => void;
  onUpdateExamSetStudentLink?: (
    setId: string,
    patch: { hiddenFromStudent?: boolean; category?: string; title?: string }
  ) => void;
  onNotify: (msg: string) => void;
  blueprintGeneratorNode?: React.ReactNode;
}

const SUBJECT_OPTIONS: Array<{ id: 'math' | 'sci' | 'thai' | 'eng'; name: string; defaultStd: string }> = [
  { id: 'math', name: 'คณิตศาสตร์', defaultStd: 'ค 1.1 ม.3/1' },
  { id: 'sci', name: 'วิทยาศาสตร์', defaultStd: 'ว 1.1 ม.3/4' },
  { id: 'thai', name: 'ภาษาไทย', defaultStd: 'ท 1.1 ม.3/3' },
  { id: 'eng', name: 'ภาษาอังกฤษ', defaultStd: 'ต 1.1 ม.3/4' },
];

const QUESTION_TYPE_OPTIONS: Array<{ id: OnetQuestionType; label: string }> = [
  { id: 'mc', label: 'ปรนัย 4 ตัวเลือก (มีรูปในคำถาม/ตัวเลือกได้)' },
  { id: 'numeric', label: 'ระบายตัวเลข (Numeric)' },
  { id: 'true_false', label: 'ถูก-ผิด (True / False)' },
  { id: 'ordering', label: 'เรียงลำดับ (Ordering)' },
  { id: 'complex_mc', label: 'เลือกตอบเชิงซ้อน (หลายคำตอบ)' },
  { id: 'dnd', label: 'ลากวางจับคู่ (Drag & Drop)' },
  { id: 'dropdown', label: 'เลือกเติมคำ (Dropdown)' },
  { id: 'subjective_essay', label: 'อัตนัยเขียนตอบ' },
];

const THAI_CHOICE_LABELS = ['ก', 'ข', 'ค', 'ง', 'จ'];
const ENG_CHOICE_LABELS = ['A', 'B', 'C', 'D', 'E'];

function getChoiceLabelsForSubject(subject?: string): string[] {
  return subject === 'eng' ? ENG_CHOICE_LABELS : THAI_CHOICE_LABELS;
}

function isQuestionMissingRequiredImages(q: OnetQuestionData): boolean {
  if (q.needsQuestionImage && !q.questionImage) return true;
  if (q.needsOptionImages) {
    const optCount = (q.options || []).length || 4;
    for (let i = 0; i < optCount; i++) {
      if (!q.optionImages?.[i]) return true;
    }
  }
  return false;
}

function createBlankQuestion(
  subject: 'math' | 'sci' | 'thai' | 'eng',
  examSetId: string,
  indexHint: number
): OnetQuestionData {
  const subMeta = SUBJECT_OPTIONS.find((s) => s.id === subject) || SUBJECT_OPTIONS[0];
  return {
    id: `Q-CUSTOM-${Date.now()}-${indexHint}-${Math.random().toString(36).slice(2, 6)}`,
    subject,
    examSetId,
    type: 'mc',
    standard: subMeta.defaultStd,
    difficultyTarget: 'ปานกลาง',
    itemNumber: indexHint,
    maxScore: 1,
    question: '',
    options: ['', '', '', ''],
    correctAnswer: 0,
    explanation: '',
  };
}

function cloneQuestionForDraft(q: OnetQuestionData): OnetQuestionData {
  return {
    ...q,
    options: q.options ? [...q.options] : q.type === 'mc' ? ['', '', '', ''] : undefined,
    optionImages: q.optionImages ? [...q.optionImages] : undefined,
    pairs: q.pairs ? q.pairs.map((p) => ({ ...p })) : undefined,
    blanks: q.blanks ? q.blanks.map((b) => ({ ...b, options: [...b.options] })) : undefined,
    trueFalseItems: q.trueFalseItems ? q.trueFalseItems.map((t) => ({ ...t })) : undefined,
    orderItems: q.orderItems ? [...q.orderItems] : undefined,
    complexOptions: q.complexOptions ? q.complexOptions.map((c) => ({ ...c })) : undefined,
    essayParts: q.essayParts
      ? q.essayParts.map((ep) => ({ ...ep, rubricKeywords: [...ep.rubricKeywords] }))
      : undefined,
  };
}

const CORE_ONET_SET_IDS = new Set([
  'SET-REAL-2568',
  'SET-REAL-2567',
  'SET-REAL-2566',
  'SET-PRE-2569',
]);

function normalizeThaiYearCode(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (s === '66' || s === '2566') return '2566';
  if (s === '67' || s === '2567') return '2567';
  if (s === '68' || s === '2568') return '2568';
  if (s === '69' || s === '2569') return '2569';
  if (/^\d{4}$/.test(s)) return s;
  if (/^\d{2}$/.test(s)) return `25${s}`;
  return '2568';
}

function getSubjectDisplayName(sub: string): string {
  if (sub === 'all') return 'ทุกวิชา';
  return SUBJECT_OPTIONS.find((s) => s.id === sub)?.name || sub;
}

function getStudentMenuDestinationInfo(setMeta: CustomExamSetMeta): {
  target: 'practice' | 'onet2568' | 'real';
  label: string;
  badgeClass: string;
} {
  if (setMeta.id === 'SET-TEACHER-PRACTICE' || setMeta.category === 'practice') {
    return {
      target: 'practice',
      label: 'เมนู: ฝึกทำข้อสอบจากแนวข้อสอบ',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (setMeta.id === 'SET-REAL-2568' || String(setMeta.year).trim() === '2568') {
    return {
      target: 'onet2568',
      label: 'เมนู: ข้อสอบ ONET 2568',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }
  return {
    target: 'real',
    label: 'เมนู: ข้อสอบจริง / Pre O-NET (1 ชม.)',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  };
}

export function CustomExamBuilderTab({
  examSets,
  allQuestions,
  onSaveCustomExam,
  onDeleteCustomSet,
  onUpdateExamSetStudentLink,
  onNotify,
  blueprintGeneratorNode,
}: CustomExamBuilderTabProps) {
  const [activeSection, setActiveSection] = useState<'onet_json' | 'test_blueprint' | 'db_student_link'>('onet_json');
  const [defaultSubject, setDefaultSubject] = useState<'math' | 'sci' | 'thai' | 'eng'>('eng');
  const [jsonExamMeta, setJsonExamMeta] = useState<{
    mode: 'new_set' | 'existing_set';
    targetSetId: string;
    title: string;
    year: string;
    subjectScope: 'all' | 'thai' | 'math' | 'sci' | 'eng';
    studentMenuTarget?: 'practice' | 'onet2568' | 'real';
    sourceLabel?: string;
  }>({
    mode: 'existing_set',
    targetSetId: 'SET-REAL-2568',
    title: 'ข้อสอบจริง O-NET ปี 2568 (อ้างอิงจาก JSON)',
    year: '2568',
    subjectScope: 'eng',
    studentMenuTarget: 'onet2568',
  });

  const [draftQuestions, setDraftQuestions] = useState<OnetQuestionData[]>([]);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [shareGroupImageSync, setShareGroupImageSync] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showPreviewBeforeSend, setShowPreviewBeforeSend] = useState(false);

  // JSON upload/paste states
  const [jsonText, setJsonText] = useState('');
  const [jsonImportMode, setJsonImportMode] = useState<'replace' | 'append'>('replace');
  const [jsonWarnings, setJsonWarnings] = useState<string[]>([]);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [showJsonPasteArea, setShowJsonPasteArea] = useState(false);

  // Image URL prompt & Lightbox preview
  const [urlInputTarget, setUrlInputTarget] = useState<{
    qId: string;
    kind: 'question' | 'option' | 'complex';
    index?: number;
  } | null>(null);
  const [urlDraftValue, setUrlDraftValue] = useState('');
  const [previewLightboxSrc, setPreviewLightboxSrc] = useState<string | null>(null);

  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const hasAutoLoadedRef = useRef(false);
  const draftQuestionsRef = useRef<OnetQuestionData[]>(draftQuestions);

  useEffect(() => {
    draftQuestionsRef.current = draftQuestions;
  }, [draftQuestions]);

  const activeTargetSetId = jsonExamMeta.targetSetId || 'SET-REAL-2568';

  const manageableOnetSets = useMemo(
    () =>
      examSets.filter(
        (s) =>
          s.id !== 'SET-TEACHER-PRACTICE' &&
          s.category !== 'practice'
      ),
    [examSets]
  );

  // Auto-load O-NET JSON questions already in the bank on mount
  useEffect(() => {
    if (hasAutoLoadedRef.current || draftQuestions.length > 0) return;

    const customQuestionMatch = allQuestions.find(
      (q) =>
        (q.id.startsWith('Q-CUSTOM-') || q.id.startsWith('Q-JSON-') || q.needsQuestionImage || q.needsOptionImages) &&
        q.examSetId !== 'SET-TEACHER-PRACTICE'
    );

    const preferredSetId = customQuestionMatch?.examSetId || 'SET-REAL-2568';
    const preferredSubject = (customQuestionMatch?.subject as 'thai' | 'math' | 'sci' | 'eng') || 'eng';
    const preferredSet = examSets.find((s) => s.id === preferredSetId) || manageableOnetSets[0];
    if (!preferredSet) return;

    const isCoreSet = CORE_ONET_SET_IDS.has(preferredSet.id);
    const setSub = preferredSet.subject;
    const scopeFilter: 'all' | 'thai' | 'math' | 'sci' | 'eng' = isCoreSet
      ? preferredSubject
      : setSub === 'thai' || setSub === 'math' || setSub === 'sci' || setSub === 'eng'
      ? setSub
      : 'all';

    const matched = allQuestions
      .filter((q) => {
        if (q.examSetId !== preferredSet.id) return false;
        if (scopeFilter !== 'all' && q.subject !== scopeFilter) return false;
        return true;
      })
      .sort((a, b) => (a.itemNumber ?? 9999) - (b.itemNumber ?? 9999))
      .slice(0, MAX_CUSTOM_EXAM_QUESTIONS)
      .map(cloneQuestionForDraft);

    if (matched.length === 0) return;

    hasAutoLoadedRef.current = true;
    if (scopeFilter !== 'all') {
      setDefaultSubject(scopeFilter);
    }
    setJsonExamMeta({
      mode: 'existing_set',
      targetSetId: preferredSet.id,
      title: preferredSet.title,
      year: preferredSet.year || '2568',
      subjectScope: scopeFilter,
    });
    setDraftQuestions(matched);
    const firstNeedsImg = matched.find((q) => q.needsQuestionImage || q.needsOptionImages);
    if (firstNeedsImg) {
      setExpandedIds({ [firstNeedsImg.id]: true });
    }
    setHasUnsavedChanges(false);
  }, [examSets, manageableOnetSets, allQuestions, draftQuestions.length]);

  const remainingSlots = Math.max(0, MAX_CUSTOM_EXAM_QUESTIONS - draftQuestions.length);

  const imageStats = useMemo(() => {
    const needsImage = draftQuestions.filter((q) => q.needsQuestionImage || q.needsOptionImages).length;
    return { needsImage };
  }, [draftQuestions]);

  const markDirty = () => setHasUnsavedChanges(true);

  const resolveTargetMetaFromJson = (
    rawContent: string,
    parsed: ReturnType<typeof parseJsonQuestionsImport>,
    stampedQuestions: OnetQuestionData[],
    sourceFileName?: string
  ) => {
    let rawYear: unknown = parsed.examSets[0]?.year;
    let rawTitle: string | undefined = parsed.examSets[0]?.title;
    let rawSource: string | undefined = sourceFileName || parsed.examSets[0]?.description || undefined;

    try {
      const cleaned = rawContent.replace(/^\uFEFF/, '').trim().replace(/^```(?:json)?\s*|\s*```$/gi, '');
      const rawObj = JSON.parse(cleaned) as Record<string, unknown>;
      if (rawObj && typeof rawObj === 'object' && !Array.isArray(rawObj)) {
        const examObj =
          rawObj.exam && typeof rawObj.exam === 'object' && !Array.isArray(rawObj.exam)
            ? (rawObj.exam as Record<string, unknown>)
            : undefined;
        rawYear = rawYear ?? examObj?.academic_year_be ?? examObj?.year ?? rawObj.academic_year_be ?? rawObj.year;
        if (!rawTitle && typeof (examObj?.title ?? rawObj.title) === 'string') {
          rawTitle = String(examObj?.title ?? rawObj.title).trim();
        }
        if (!rawSource && typeof (examObj?.source_file ?? examObj?.source) === 'string') {
          rawSource = String(examObj?.source_file ?? examObj?.source).trim();
        }
      } else if (Array.isArray(rawObj) && rawObj[0] && typeof rawObj[0] === 'object') {
        const first = rawObj[0] as Record<string, unknown>;
        rawYear = rawYear ?? first.year ?? first.academic_year_be;
      }
    } catch {
      // ignore fallback metadata inspection error
    }

    const resolvedYear = normalizeThaiYearCode(rawYear);
    const distinctSubjects = Array.from(new Set(stampedQuestions.map((q) => q.subject).filter(Boolean)));
    const singleSubject =
      distinctSubjects.length === 1 &&
      ['thai', 'math', 'sci', 'eng'].includes(String(distinctSubjects[0]))
        ? (distinctSubjects[0] as 'thai' | 'math' | 'sci' | 'eng')
        : null;

    const coreSetId =
      resolvedYear === '2569'
        ? 'SET-PRE-2569'
        : resolvedYear === '2568'
        ? 'SET-REAL-2568'
        : resolvedYear === '2567'
        ? 'SET-REAL-2567'
        : resolvedYear === '2566'
        ? 'SET-REAL-2566'
        : null;

    const existingMatch =
      (coreSetId ? examSets.find((s) => s.id === coreSetId) : undefined) ||
      examSets.find(
        (s) =>
          s.category !== 'practice' &&
          String(s.year) === resolvedYear &&
          (!singleSubject || !s.subject || s.subject === singleSubject)
      );

    const subjectLabel = singleSubject ? getSubjectDisplayName(singleSubject) : 'รวมวิชา';
    if (existingMatch) {
      return {
        mode: 'existing_set' as const,
        targetSetId: existingMatch.id,
        title: rawTitle || existingMatch.title,
        year: resolvedYear,
        subjectScope: (singleSubject || 'all') as 'all' | 'thai' | 'math' | 'sci' | 'eng',
        sourceLabel: rawSource,
      };
    }

    return {
      mode: 'new_set' as const,
      targetSetId: `SET-REAL-JSON-${resolvedYear}-${Date.now()}`,
      title: rawTitle || `ข้อสอบจริง O-NET ${subjectLabel} ปี ${resolvedYear}`,
      year: resolvedYear,
      subjectScope: (singleSubject || 'all') as 'all' | 'thai' | 'math' | 'sci' | 'eng',
      sourceLabel: rawSource,
    };
  };

  const handleLoadJsonText = (
    rawContent: string,
    mode: 'replace' | 'append',
    sourceFileName?: string
  ) => {
    setJsonError(null);
    setJsonWarnings([]);
    const allowedSlots =
      mode === 'replace' ? MAX_CUSTOM_EXAM_QUESTIONS : remainingSlots;

    if (mode === 'append' && allowedSlots <= 0) {
      setJsonError(`มีข้อสอบครบ ${MAX_CUSTOM_EXAM_QUESTIONS} ข้อแล้ว ไม่สามารถเพิ่มต่อท้ายได้`);
      return;
    }

    try {
      const parsed = parseJsonQuestionsImport(rawContent, {
        defaultExamSetId: activeTargetSetId,
        respectItemExamSetId: false,
        maxQuestions: allowedSlots,
      });

      if (parsed.questions.length === 0) {
        setJsonError('ไม่พบรายการข้อสอบที่นำเข้าได้ในไฟล์ JSON กรุณาตรวจสอบโครงสร้างไฟล์');
        return;
      }

      const distinctSubjects = Array.from(new Set(parsed.questions.map((q) => q.subject).filter(Boolean)));
      const singleImportedSubject =
        distinctSubjects.length === 1 &&
        ['thai', 'math', 'sci', 'eng'].includes(String(distinctSubjects[0]))
          ? (distinctSubjects[0] as 'thai' | 'math' | 'sci' | 'eng')
          : null;

      if (singleImportedSubject) {
        setDefaultSubject(singleImportedSubject);
      }

      const prelimStamped = parsed.questions.map((q, idx) => ({
        ...cloneQuestionForDraft(q),
        id: q.id.startsWith('Q-CUSTOM-') ? q.id : `Q-CUSTOM-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        examSetId: activeTargetSetId,
      }));

      const nextList =
        mode === 'replace'
          ? prelimStamped.slice(0, MAX_CUSTOM_EXAM_QUESTIONS)
          : [...draftQuestions, ...prelimStamped].slice(0, MAX_CUSTOM_EXAM_QUESTIONS);

      const nextMeta = resolveTargetMetaFromJson(rawContent, parsed, nextList, sourceFileName);
      const stamped = nextList.map((q) => ({
        ...q,
        examSetId: nextMeta.targetSetId,
      }));

      setJsonExamMeta(nextMeta);
      setDraftQuestions(stamped);
      const nextExpanded: Record<string, boolean> = {};
      if (prelimStamped[0]) nextExpanded[prelimStamped[0].id] = true;
      setExpandedIds((prev) => (mode === 'replace' ? nextExpanded : { ...prev, ...nextExpanded }));
      setJsonWarnings(parsed.warnings);
      markDirty();

      const needImgCount = prelimStamped.filter((q) => q.needsQuestionImage || q.needsOptionImages).length;
      const summary = formatImportSummaryText(parsed);
      onNotify(
        `โหลดข้อสอบจาก JSON เข้าตัวแก้ไข ${prelimStamped.length} ข้อ (${summary})${
          needImgCount > 0 ? ` • พบ ${needImgCount} ข้อที่ต้องใส่รูปภาพ` : ''
        } — กดดู Preview เพื่อตรวจสอบก่อนบันทึกลงฐานข้อมูล`
      );
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ JSON ได้');
    }
  };

  const handleJsonFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setJsonText(text);
      handleLoadJsonText(text, jsonImportMode, file.name);
    };
    reader.onerror = () => {
      setJsonError('ไม่สามารถอ่านไฟล์จากเครื่องได้');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleDownloadSampleJson = () => {
    const samples: OnetQuestionData[] = [
      {
        id: 'SAMPLE-1',
        subject: defaultSubject,
        examSetId: activeTargetSetId,
        type: 'mc',
        standard: SUBJECT_OPTIONS.find((s) => s.id === defaultSubject)?.defaultStd || 'ค 1.1 ม.3/1',
        difficultyTarget: 'ปานกลาง',
        itemNumber: 1,
        maxScore: 1,
        question: 'จากรูปภาพที่กำหนด ข้อใดถูกต้องที่สุด (สามารถอัปโหลดรูปภาพคำถามและตัวเลือก ก–ง ภายหลังได้ในระบบ)',
        options: ['ตัวเลือก ก', 'ตัวเลือก ข', 'ตัวเลือก ค', 'ตัวเลือก ง'],
        correctAnswer: 0,
        explanation: 'คำอธิบายเฉลยข้อที่ 1',
      },
      {
        id: 'SAMPLE-2',
        subject: defaultSubject,
        examSetId: activeTargetSetId,
        type: 'numeric',
        standard: SUBJECT_OPTIONS.find((s) => s.id === defaultSubject)?.defaultStd || 'ค 2.1 ม.3/1',
        difficultyTarget: 'ปานกลาง',
        itemNumber: 2,
        maxScore: 1,
        question: 'จงคำนวณหาคำตอบเป็นตัวเลข (เช่น 25)',
        numericAnswer: '25',
        numericTolerance: 0,
        explanation: 'คำตอบที่ถูกต้องคือ 25',
      },
    ];
    const content = buildOnet2568JsonTemplate(samples);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ONET_Custom_Exam_Template_Max40.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('ดาวน์โหลดไฟล์ตัวอย่าง JSON เรียบร้อยแล้ว');
  };

  const handleExportCurrentDraftJson = () => {
    if (draftQuestions.length === 0) {
      onNotify('ยังไม่มีข้อสอบในรายการสำหรับส่งออก');
      return;
    }
    const content = buildOnet2568JsonTemplate(draftQuestions);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Custom_Exam_${draftQuestions.length}Q.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(`ส่งออกไฟล์ JSON จำนวน ${draftQuestions.length} ข้อ (พร้อมรูปภาพที่แนบไว้) เรียบร้อยแล้ว`);
  };

  const handleAddBlankQuestion = () => {
    if (draftQuestions.length >= MAX_CUSTOM_EXAM_QUESTIONS) {
      onNotify(`เพิ่มคำถามได้สูงสุดไม่เกิน ${MAX_CUSTOM_EXAM_QUESTIONS} ข้อต่อชุด`);
      return;
    }
    const newQ = createBlankQuestion(defaultSubject, activeTargetSetId, draftQuestions.length + 1);
    setDraftQuestions((prev) => [...prev, newQ]);
    setExpandedIds((prev) => ({ ...prev, [newQ.id]: true }));
    markDirty();
  };

  const updateQuestion = (qId: string, updater: (prev: OnetQuestionData) => OnetQuestionData) => {
    setDraftQuestions((prev) => prev.map((q) => (q.id === qId ? updater(q) : q)));
    markDirty();
  };

  const applyDraftListWithAutoPersist = (
    computeNext: (prev: OnetQuestionData[]) => OnetQuestionData[]
  ): OnetQuestionData[] => {
    const next = computeNext(draftQuestionsRef.current);
    draftQuestionsRef.current = next;
    setDraftQuestions(next);
    markDirty();
    return next;
  };

  const handleRemoveQuestion = (qId: string) => {
    setDraftQuestions((prev) => prev.filter((q) => q.id !== qId));
    markDirty();
  };

  const handleDuplicateQuestion = (idx: number) => {
    if (draftQuestions.length >= MAX_CUSTOM_EXAM_QUESTIONS) {
      onNotify(`เพิ่มคำถามได้สูงสุดไม่เกิน ${MAX_CUSTOM_EXAM_QUESTIONS} ข้อต่อชุด`);
      return;
    }
    const source = draftQuestions[idx];
    if (!source) return;
    const copy: OnetQuestionData = {
      ...cloneQuestionForDraft(source),
      id: `Q-CUSTOM-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    const next = [...draftQuestions];
    next.splice(idx + 1, 0, copy);
    setDraftQuestions(next);
    setExpandedIds((prev) => ({ ...prev, [copy.id]: true }));
    markDirty();
  };

  const handleMoveQuestion = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draftQuestions.length) return;
    const copy = [...draftQuestions];
    const tmp = copy[idx];
    copy[idx] = copy[nextIdx];
    copy[nextIdx] = tmp;
    setDraftQuestions(copy);
    markDirty();
  };

  const handleQuestionTypeChange = (qId: string, nextType: OnetQuestionType) => {
    updateQuestion(qId, (q) => {
      const updated: OnetQuestionData = { ...q, type: nextType };
      if (nextType === 'mc' && (!updated.options || updated.options.length < 2)) {
        updated.options = ['', '', '', ''];
        updated.correctAnswer = 0;
      } else if (nextType === 'numeric' && updated.numericAnswer === undefined) {
        updated.numericAnswer = '0';
        updated.numericTolerance = 0;
      } else if (nextType === 'true_false' && (!updated.trueFalseItems || updated.trueFalseItems.length === 0)) {
        updated.trueFalseItems = [
          { id: 'tf_1', statement: 'ข้อความที่ 1', correct: true },
          { id: 'tf_2', statement: 'ข้อความที่ 2', correct: false },
        ];
      } else if (nextType === 'ordering' && (!updated.orderItems || updated.orderItems.length < 2)) {
        updated.orderItems = ['ขั้นตอนที่ 1', 'ขั้นตอนที่ 2', 'ขั้นตอนที่ 3'];
      } else if (nextType === 'complex_mc' && (!updated.complexOptions || updated.complexOptions.length < 2)) {
        updated.complexOptions = [
          { id: 'c1', text: 'ข้อความที่ 1', isCorrect: true },
          { id: 'c2', text: 'ข้อความที่ 2', isCorrect: false },
          { id: 'c3', text: 'ข้อความที่ 3', isCorrect: true },
        ];
      } else if (nextType === 'dnd' && (!updated.pairs || updated.pairs.length === 0)) {
        updated.pairs = [
          { id: 'p1', left: 'หัวข้อ A', right: 'คำตอบ A' },
          { id: 'p2', left: 'หัวข้อ B', right: 'คำตอบ B' },
        ];
      } else if (nextType === 'dropdown' && (!updated.blanks || updated.blanks.length === 0)) {
        updated.template = updated.question || 'จงเลือกคำตอบที่ถูกต้อง [blank1]';
        updated.blanks = [{ id: 'blank1', options: ['ตัวเลือก 1', 'ตัวเลือก 2'], correct: 'ตัวเลือก 1' }];
      }
      return updated;
    });
  };

  const setQuestionImageWithOptionalGroupSync = (
    qId: string,
    imageSrc: string | undefined,
    forceGroupSync = false
  ) => {
    const currentList = draftQuestionsRef.current;
    const targetQ = currentList.find((item) => item.id === qId);
    const groupKey = targetQ?.imageGroupKey;
    const shouldSyncGroup = Boolean(groupKey && (forceGroupSync || shareGroupImageSync));

    const affectedCount =
      shouldSyncGroup && groupKey
        ? currentList.filter((item) => item.imageGroupKey === groupKey).length
        : 1;

    applyDraftListWithAutoPersist((prev) => {
      if (shouldSyncGroup && groupKey) {
        return prev.map((item) =>
          item.imageGroupKey === groupKey ? { ...item, questionImage: imageSrc } : item
        );
      }
      return prev.map((item) =>
        item.id === qId ? { ...item, questionImage: imageSrc } : item
      );
    });

    if (!imageSrc) {
      onNotify(
        shouldSyncGroup && affectedCount > 1
          ? `ลบรูปภาพออกจากทั้ง ${affectedCount} ข้อในกลุ่มเดียวกันเรียบร้อยแล้ว`
          : 'ลบรูปภาพคำถามเรียบร้อยแล้ว'
      );
    } else if (shouldSyncGroup && affectedCount > 1) {
      onNotify(`แนบรูปภาพคำถามให้ทั้ง ${affectedCount} ข้อในกลุ่มเดียวกันและบันทึกแล้ว`);
    } else {
      onNotify('แนบรูปภาพคำถามและบันทึกเรียบร้อยแล้ว');
    }
  };

  const handleUploadQuestionImage = async (qId: string, file: File) => {
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 720,
        maxHeight: 520,
        quality: 0.74,
      });
      setQuestionImageWithOptionalGroupSync(qId, dataUrl);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ');
    }
  };

  const handleUploadOptionImage = async (qId: string, optIdx: number, file: File) => {
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 440,
        maxHeight: 320,
        quality: 0.72,
      });
      const targetQ = draftQuestions.find((item) => item.id === qId);
      const labels = getChoiceLabelsForSubject(targetQ?.subject);
      applyDraftListWithAutoPersist((prev) =>
        prev.map((q) => {
          if (q.id !== qId) return q;
          const opts = q.options ? [...q.options] : ['', '', '', ''];
          const imgs = Array.from({ length: opts.length }, (_, i) => q.optionImages?.[i] ?? null);
          imgs[optIdx] = dataUrl;
          return { ...q, options: opts, optionImages: imgs };
        })
      );
      onNotify(`แนบรูปภาพตัวเลือก ${labels[optIdx] || optIdx + 1} และบันทึกเรียบร้อยแล้ว`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ');
    }
  };

  const handleRemoveOptionImage = (qId: string, optIdx: number) => {
    applyDraftListWithAutoPersist((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const nextImgs = [...(q.optionImages || [])];
        nextImgs[optIdx] = null;
        return { ...q, optionImages: nextImgs };
      })
    );
    onNotify('ลบรูปภาพตัวเลือกเรียบร้อยแล้ว');
  };

  const handleUploadComplexOptionImage = async (qId: string, optIdx: number, file: File) => {
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 440,
        maxHeight: 320,
        quality: 0.72,
      });
      applyDraftListWithAutoPersist((prev) =>
        prev.map((q) => {
          if (q.id !== qId) return q;
          const list = [...(q.complexOptions || [])];
          if (!list[optIdx]) return q;
          list[optIdx] = { ...list[optIdx], image: dataUrl };
          return { ...q, complexOptions: list };
        })
      );
      onNotify(`แนบรูปภาพตัวเลือกเชิงซ้อน (${optIdx + 1}) เรียบร้อยแล้ว`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ');
    }
  };

  const handleApplyImageUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInputTarget) return;
    const clean = urlDraftValue.trim();
    if (!isValidImageSource(clean)) {
      onNotify('กรุณากรอก URL รูปภาพที่ขึ้นต้นด้วย https:// หรือ http://');
      return;
    }
    const { qId, kind, index } = urlInputTarget;
    if (kind === 'question') {
      setQuestionImageWithOptionalGroupSync(qId, clean);
    } else if (kind === 'option' && typeof index === 'number') {
      applyDraftListWithAutoPersist((prev) =>
        prev.map((q) => {
          if (q.id !== qId) return q;
          const opts = q.options ? [...q.options] : ['', '', '', ''];
          const imgs = Array.from({ length: opts.length }, (_, i) => q.optionImages?.[i] ?? null);
          imgs[index] = clean;
          return { ...q, options: opts, optionImages: imgs };
        })
      );
      onNotify('บันทึกลิงก์รูปภาพเรียบร้อยแล้ว');
    } else if (kind === 'complex' && typeof index === 'number') {
      applyDraftListWithAutoPersist((prev) =>
        prev.map((q) => {
          if (q.id !== qId) return q;
          const list = [...(q.complexOptions || [])];
          if (!list[index]) return q;
          list[index] = { ...list[index], image: clean };
          return { ...q, complexOptions: list };
        })
      );
      onNotify('บันทึกลิงก์รูปภาพเรียบร้อยแล้ว');
    }
    setUrlInputTarget(null);
    setUrlDraftValue('');
  };

  const validateDraftQuestions = (): boolean => {
    if (draftQuestions.length === 0) {
      onNotify('กรุณาเพิ่มข้อสอบหรืออัปโหลดไฟล์ JSON อย่างน้อย 1 ข้อก่อนแสดง Preview');
      return false;
    }
    if (draftQuestions.length > MAX_CUSTOM_EXAM_QUESTIONS) {
      onNotify(`จำนวนข้อสอบเกินขีดจำกัด ${MAX_CUSTOM_EXAM_QUESTIONS} ข้อ`);
      return false;
    }

    for (let i = 0; i < draftQuestions.length; i++) {
      const q = draftQuestions[i];
      if (!q.question.trim() && !q.questionImage) {
        onNotify(`ข้อที่ ${i + 1} ยังไม่มีข้อความคำถามหรือรูปภาพคำถาม`);
        setExpandedIds((prev) => ({ ...prev, [q.id]: true }));
        return false;
      }
      if (q.type === 'mc') {
        const opts = q.options || [];
        const imgs = q.optionImages || [];
        const emptyOptIdx = opts.findIndex((o, idx) => !String(o || '').trim() && !imgs[idx]);
        if (opts.length < 2 || emptyOptIdx >= 0) {
          onNotify(
            `ข้อที่ ${i + 1} ตัวเลือก ${THAI_CHOICE_LABELS[emptyOptIdx] || emptyOptIdx + 1} ยังว่างอยู่ (กรุณาใส่ข้อความหรืออัปโหลดรูปภาพ)`
          );
          setExpandedIds((prev) => ({ ...prev, [q.id]: true }));
          return false;
        }
      }
    }
    return true;
  };

  const handleOpenPreviewBeforeSend = () => {
    if (!validateDraftQuestions()) return;
    setShowPreviewBeforeSend(true);
  };

  const commitSaveAllToSystem = () => {
    if (!validateDraftQuestions()) return;

    const sanitized = draftQuestions.map((q, idx) => {
      const cleanOptImages =
        q.optionImages && q.optionImages.some((x) => Boolean(x))
          ? Array.from({ length: (q.options || []).length }, (_, i) => q.optionImages?.[i] ?? null)
          : undefined;
      return {
        ...q,
        itemNumber: idx + 1,
        question: q.question.trim() || 'พิจารณารูปภาพต่อไปนี้แล้วเลือกคำตอบที่ถูกต้อง',
        optionImages: cleanOptImages,
        explanation: q.explanation.trim() || 'ตรวจสอบคำตอบตามตัวชี้วัดและเฉลยที่ครูผู้สอนกำหนด',
      };
    });

    const distinctDraftSubjects = Array.from(new Set(sanitized.map((q) => q.subject)));
    const singleSubject =
      distinctDraftSubjects.length === 1 &&
      ['thai', 'math', 'sci', 'eng'].includes(distinctDraftSubjects[0])
        ? (distinctDraftSubjects[0] as 'thai' | 'math' | 'sci' | 'eng')
        : null;
    const resolvedScope: 'all' | 'thai' | 'math' | 'sci' | 'eng' = singleSubject || jsonExamMeta.subjectScope || 'all';
    const menuTarget =
      jsonExamMeta.studentMenuTarget ||
      (jsonExamMeta.year === '2568' ? 'onet2568' : 'real');

    let finalTargetSetId = jsonExamMeta.targetSetId || 'SET-REAL-2568';
    let finalSaveMode: 'existing_set' | 'new_set' = examSets.some((s) => s.id === finalTargetSetId)
      ? 'existing_set'
      : jsonExamMeta.mode;

    if (menuTarget === 'practice' && CORE_ONET_SET_IDS.has(finalTargetSetId)) {
      finalTargetSetId = 'SET-TEACHER-PRACTICE';
      finalSaveMode = 'existing_set';
    } else if (menuTarget === 'onet2568' && finalTargetSetId === 'SET-TEACHER-PRACTICE') {
      finalTargetSetId = 'SET-REAL-2568';
      finalSaveMode = 'existing_set';
    }

    onSaveCustomExam({
      mode: finalSaveMode,
      targetSetId: finalTargetSetId,
      newSetTitle: jsonExamMeta.title,
      targetYear: finalSaveMode === 'new_set' ? (menuTarget === 'onet2568' ? '2568' : jsonExamMeta.year) : undefined,
      targetSubject: singleSubject || defaultSubject,
      subjectScope: resolvedScope,
      studentMenuTarget: menuTarget,
      questions: sanitized,
    });
    setHasUnsavedChanges(false);
    setShowPreviewBeforeSend(false);
  };

  const handleLoadSetIntoEditor = (setMeta: CustomExamSetMeta, subId: 'thai' | 'math' | 'sci' | 'eng') => {
    const matched = allQuestions
      .filter((q) => q.examSetId === setMeta.id && q.subject === subId)
      .sort((a, b) => (a.itemNumber ?? 9999) - (b.itemNumber ?? 9999))
      .slice(0, MAX_CUSTOM_EXAM_QUESTIONS)
      .map(cloneQuestionForDraft);

    if (matched.length === 0) {
      onNotify(`ชุด "${setMeta.title}" ยังไม่มีข้อสอบวิชา${getSubjectDisplayName(subId)} — สามารถนำเข้าไฟล์ JSON หรือเพิ่มข้อใหม่ได้`);
    }

    const dest = getStudentMenuDestinationInfo(setMeta);
    setDefaultSubject(subId);
    setJsonExamMeta({
      mode: 'existing_set',
      targetSetId: setMeta.id,
      title: setMeta.title,
      year: setMeta.year || '2568',
      subjectScope: subId,
      studentMenuTarget: dest.target,
    });
    setDraftQuestions(matched);
    setExpandedIds(matched[0] ? { [matched[0].id]: true } : {});
    setHasUnsavedChanges(false);
    setActiveSection('onet_json');
  };

  return (
    <div className="space-y-6">
      {/* Banner Header */}
      <div className="bg-gradient-to-r from-indigo-700 via-violet-700 to-purple-700 rounded-3xl p-6 text-white shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold">
            <Database className="w-4 h-4 text-amber-300" />
            <span>การจัดการฐานข้อมูลข้อสอบ (เชื่อมกับเมนูเลือกข้อสอบของนักเรียนโดยตรง)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold">
            การจัดการฐานข้อมูลข้อสอบ (สูงสุด {MAX_CUSTOM_EXAM_QUESTIONS} ข้อต่อวิชา/ชุด)
          </h2>
          <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
            นำเข้าข้อสอบจากไฟล์ <strong>JSON &amp; รูปภาพรายข้อ</strong>, สร้างข้อสอบตาม <strong>TEST Blueprint</strong> และจัดการการเผยแพร่ชุดข้อสอบไปยัง <strong>เมนูเลือกข้อสอบของนักเรียน</strong> ได้ทันที
          </p>
        </div>

        <div className="bg-white/15 backdrop-blur-sm border border-white/25 rounded-2xl px-5 py-3 text-center shrink-0">
          <div className="text-[11px] font-bold text-indigo-100">ชุดข้อสอบในฐานข้อมูล</div>
          <div className="text-2xl font-extrabold mt-0.5 tabular-nums">
            {examSets.length}{' '}
            <span className="text-sm font-bold text-indigo-200">ชุด ({allQuestions.length} ข้อ)</span>
          </div>
        </div>
      </div>

      {/* Sub-navigation inside การจัดการฐานข้อมูลข้อสอบ */}
      <div className="inline-flex flex-wrap p-1.5 rounded-2xl bg-white border border-slate-200 shadow-sm gap-1">
        <button
          type="button"
          onClick={() => setActiveSection('onet_json')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
            activeSection === 'onet_json'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <FileJson className="w-4 h-4" />
          <span>นำเข้า JSON &amp; แก้ไขข้อสอบ ({draftQuestions.length})</span>
        </button>
        {blueprintGeneratorNode && (
          <button
            type="button"
            onClick={() => setActiveSection('test_blueprint')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
              activeSection === 'test_blueprint'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>สร้างข้อสอบตาม TEST Blueprint (ระบบสร้าง)</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveSection('db_student_link')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
            activeSection === 'db_student_link'
              ? 'bg-violet-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Link2 className="w-4 h-4" />
          <span>ฐานข้อมูลข้อสอบ &amp; เชื่อมเมนูนักเรียน ({examSets.length} ชุด)</span>
        </button>
      </div>

      {activeSection === 'test_blueprint' && blueprintGeneratorNode ? (
        blueprintGeneratorNode
      ) : activeSection === 'db_student_link' ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Link2 className="w-5 h-5 text-violet-600" />
                  <span>ชุดข้อสอบในฐานข้อมูลที่เชื่อมกับเมนูเลือกข้อสอบของนักเรียน</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  การเปิด/ปิดการแสดงผล เปลี่ยนหมวดเมนูปลายทาง หรือแก้ไขข้อสอบในตารางนี้ จะอัปเดตในเมนูเลือกสอบของนักเรียนทันที
                </p>
              </div>
              <div className="text-xs font-semibold text-slate-600">
                เปิดให้นักเรียนสอบ:{' '}
                <strong className="text-emerald-700">
                  {examSets.filter((s) => !s.hiddenFromStudent).length} / {examSets.length} ชุด
                </strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-extrabold text-slate-500 bg-slate-50">
                    <th className="p-3.5">ชุดข้อสอบในฐานข้อมูล</th>
                    <th className="p-3.5">ปลายทางในเมนูนักเรียน</th>
                    <th className="p-3.5 text-center">ไทย</th>
                    <th className="p-3.5 text-center">คณิต</th>
                    <th className="p-3.5 text-center">วิทย์</th>
                    <th className="p-3.5 text-center">อังกฤษ</th>
                    <th className="p-3.5 text-center">สถานะเมนูนร.</th>
                    <th className="p-3.5 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {examSets.map((setMeta) => {
                    const dest = getStudentMenuDestinationInfo(setMeta);
                    const isCoreSystemSet =
                      CORE_ONET_SET_IDS.has(setMeta.id) || setMeta.id === 'SET-TEACHER-PRACTICE';
                    const isVisible = !setMeta.hiddenFromStudent;
                    const countBySub = (subId: 'thai' | 'math' | 'sci' | 'eng') =>
                      allQuestions.filter((q) => q.examSetId === setMeta.id && q.subject === subId).length;

                    return (
                      <tr key={setMeta.id} className="hover:bg-slate-50">
                        <td className="p-3.5">
                          <div className="font-extrabold text-slate-900 text-sm">{setMeta.title}</div>
                          <div className="text-[11px] text-slate-500">
                            ปี {setMeta.year || '-'} · รหัสชุด {setMeta.id}
                          </div>
                        </td>
                        <td className="p-3.5">
                          {!isCoreSystemSet && onUpdateExamSetStudentLink ? (
                            <select
                              value={setMeta.category === 'practice' ? 'practice' : setMeta.category === 'pre_onet' ? 'pre_onet' : 'real_onet'}
                              onChange={(e) =>
                                onUpdateExamSetStudentLink(setMeta.id, { category: e.target.value })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                            >
                              <option value="real_onet">
                                {String(setMeta.year).trim() === '2568'
                                  ? 'ข้อสอบ ONET 2568'
                                  : 'ข้อสอบจริง O-NET'}
                              </option>
                              <option value="pre_onet">Pre O-NET</option>
                              <option value="practice">ฝึกทำข้อสอบจากแนวข้อสอบ</option>
                            </select>
                          ) : (
                            <span className={`inline-block px-2.5 py-1 rounded-lg border font-bold ${dest.badgeClass}`}>
                              {dest.label}
                            </span>
                          )}
                        </td>
                        {(['thai', 'math', 'sci', 'eng'] as const).map((subId) => {
                          const c = countBySub(subId);
                          return (
                            <td key={subId} className="p-3.5 text-center tabular-nums">
                              <button
                                type="button"
                                onClick={() => handleLoadSetIntoEditor(setMeta, subId)}
                                className={`px-2.5 py-1 rounded-lg font-extrabold border transition-colors ${
                                  c > 0
                                    ? 'bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-700 border-indigo-200'
                                    : 'bg-slate-50 hover:bg-slate-200 text-slate-400 border-slate-200'
                                }`}
                                title={`คลิกเพื่อเปิดแก้ไขข้อสอบวิชา${getSubjectDisplayName(subId)}`}
                              >
                                {c} ข้อ
                              </button>
                            </td>
                          );
                        })}
                        <td className="p-3.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateExamSetStudentLink?.(setMeta.id, {
                                hiddenFromStudent: !setMeta.hiddenFromStudent,
                              })
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-extrabold border transition-colors ${
                              isVisible
                                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-300'
                            }`}
                          >
                            {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            <span>{isVisible ? 'แสดงในเมนูนร.' : 'ซ่อนอยู่'}</span>
                          </button>
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const firstSub =
                                (['eng', 'math', 'sci', 'thai'] as const).find((s) => countBySub(s) > 0) ||
                                (setMeta.subject as 'thai' | 'math' | 'sci' | 'eng') ||
                                'math';
                              handleLoadSetIntoEditor(setMeta, firstSub);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold"
                          >
                            แก้ไขข้อสอบ
                          </button>
                          {!isCoreSystemSet && onDeleteCustomSet && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomSet(setMeta.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              title="ลบชุดข้อสอบนี้"
                            >
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
      {/* Step 1: JSON Import Box (shifted from Step 2; Step 1 selector removed) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <FileJson className="w-5 h-5 text-indigo-600" />
              <span>1. อัปโหลดไฟล์ข้อสอบ .JSON (หรือวางข้อความ JSON)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              อ้างอิงชุดข้อสอบ รายวิชา และปีการศึกษาจากไฟล์ JSON โดยอัตโนมัติ (นำเข้าได้สูงสุด <strong>{MAX_CUSTOM_EXAM_QUESTIONS} ข้อ</strong> และใส่รูปภาพทีหลังได้ทุกข้อ)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSampleJson}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>โหลดตัวอย่าง JSON</span>
            </button>

            <input
              ref={jsonFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleJsonFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonFileInputRef.current?.click()}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
            >
              <Upload className="w-4 h-4" />
              <span>เลือกไฟล์ .json จากเครื่อง</span>
            </button>

            <button
              type="button"
              onClick={() => setShowJsonPasteArea((v) => !v)}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
            >
              {showJsonPasteArea ? 'ซ่อนกล่องวาง JSON' : 'วางโค้ด JSON'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-bold text-slate-700">รูปแบบการนำเข้า JSON:</span>
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
              <input
                type="radio"
                name="jsonImportMode"
                checked={jsonImportMode === 'replace'}
                onChange={() => setJsonImportMode('replace')}
                className="text-indigo-600"
              />
              <span>แทนที่รายการในตัวแก้ไข (สูงสุด {MAX_CUSTOM_EXAM_QUESTIONS} ข้อ)</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
              <input
                type="radio"
                name="jsonImportMode"
                checked={jsonImportMode === 'append'}
                onChange={() => setJsonImportMode('append')}
                className="text-indigo-600"
              />
              <span>
                เพิ่มต่อท้ายรายการเดิม (เพิ่มได้อีก {remainingSlots} ข้อ)
              </span>
            </label>
          </div>

          {draftQuestions.length > 0 && (
            <div className="text-[11px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-lg">
              อ้างอิงจาก JSON: {jsonExamMeta.title} • ปี {jsonExamMeta.year} • วิชา{getSubjectDisplayName(jsonExamMeta.subjectScope)}
            </div>
          )}
        </div>

        {showJsonPasteArea && (
          <div className="space-y-2.5">
            <textarea
              rows={5}
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder='วางข้อมูล JSON ข้อสอบที่นี่ เช่น [{"question":"...","options":["ก","ข","ค","ง"],"correctAnswer":0}]'
              className="w-full p-3.5 rounded-xl border border-slate-300 font-mono text-xs text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                รองรับฟิลด์ <code>question</code>, <code>options</code>, <code>correctAnswer</code> (0-3 หรือ ก-ง),{' '}
                <code>questionImage</code>, <code>optionImages</code>, <code>explanation</code>
              </span>
              <button
                type="button"
                disabled={!jsonText.trim()}
                onClick={() => handleLoadJsonText(jsonText, jsonImportMode)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>อ่าน JSON เข้าตัวแก้ไข</span>
              </button>
            </div>
          </div>
        )}

        {jsonError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{jsonError}</span>
          </div>
        )}

        {jsonWarnings.length > 0 && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
            {jsonWarnings.slice(0, 5).map((w, i) => (
              <div key={i} className="font-semibold">
                • {w}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Step 2: Interactive Question & Image Editor (Up to 40 Questions) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-indigo-600" />
              <span>
                2. แก้ไขข้อสอบ &amp; ใส่รูปภาพในคำถามและตัวเลือก ({draftQuestions.length}/{MAX_CUSTOM_EXAM_QUESTIONS} ข้อ)
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              กดขยายแต่ละข้อเพื่อแก้ไขข้อความ อัปโหลดรูปภาพในคำถาม และอัปโหลดรูปภาพประจำตัวเลือก จากนั้นกดดู Preview ก่อนส่งเข้าฐานข้อมูลข้อสอบ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddBlankQuestion}
              disabled={draftQuestions.length >= MAX_CUSTOM_EXAM_QUESTIONS}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>
                เพิ่มคำถามใหม่ ({draftQuestions.length}/{MAX_CUSTOM_EXAM_QUESTIONS})
              </span>
            </button>

            {draftQuestions.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const allOpen: Record<string, boolean> = {};
                    draftQuestions.forEach((q) => {
                      allOpen[q.id] = true;
                    });
                    setExpandedIds(allOpen);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                >
                  ขยายทุกข้อ
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedIds({})}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                >
                  ย่อทุกข้อ
                </button>
                <button
                  type="button"
                  onClick={handleExportCurrentDraftJson}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ส่งออก JSON</span>
                </button>
              </>
            )}
          </div>
        </div>

        {draftQuestions.length > 0 && imageStats.needsImage > 0 && (
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={shareGroupImageSync}
              onChange={(e) => setShareGroupImageSync(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>ซิงก์รูปภาพอัตโนมัติในกลุ่มที่ใช้กราฟ/ภาพร่วมกัน (เช่น ข้อ 24–27)</span>
          </label>
        )}

        {/* Question Cards List */}
        {draftQuestions.length === 0 ? (
          <div className="border-2 border-dashed border-slate-200 rounded-2xl p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
              <FilePlus2 className="w-6 h-6" />
            </div>
            <div className="font-extrabold text-slate-800 text-base">
              ยังไม่มีคำถามในตัวแก้ไข
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              คุณสามารถอัปโหลดไฟล์ .json ด้านบน หรือกดเพิ่มคำถามใหม่ทีละข้อได้ (สูงสุด {MAX_CUSTOM_EXAM_QUESTIONS} ข้อ)
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => jsonFileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                <span>อัปโหลดไฟล์ JSON</span>
              </button>
              <button
                type="button"
                onClick={handleAddBlankQuestion}
                className="px-4 py-2 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มคำถามใหม่ 1 ข้อ</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {draftQuestions.map((q, idx) => {
              const isExpanded = !!expandedIds[q.id];
              const subName = SUBJECT_OPTIONS.find((s) => s.id === q.subject)?.name || q.subject;
              const optImgCount = (q.optionImages || []).filter(Boolean).length;
              const choiceLabels = getChoiceLabelsForSubject(q.subject);
              const needsImage = Boolean(q.needsQuestionImage || q.needsOptionImages);
              const isMissingImg = isQuestionMissingRequiredImages(q);
              const groupSiblings = q.imageGroupKey
                ? draftQuestions
                    .map((item, sIdx) => ({ item, num: item.itemNumber || sIdx + 1 }))
                    .filter(({ item }) => item.imageGroupKey === q.imageGroupKey)
                : [];

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border-2 transition-all overflow-hidden ${
                    isMissingImg
                      ? 'border-amber-300 bg-white shadow-sm'
                      : isExpanded
                      ? 'border-indigo-300 bg-white shadow-sm'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  {/* Card Header */}
                  <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 border-b border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({ ...prev, [q.id]: !isExpanded }))
                      }
                      className="flex-1 min-w-0 text-left flex flex-wrap items-center gap-2"
                    >
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-extrabold shrink-0">
                        ข้อที่ {q.itemNumber || idx + 1}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-slate-700 shrink-0">
                        {subName}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-slate-600 shrink-0">
                        {getQuestionTypeLabel(q.type, true)}
                      </span>
                      {needsImage && isMissingImg && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold shrink-0">
                          ต้องอัปโหลดรูปภาพ
                        </span>
                      )}
                      {needsImage && !isMissingImg && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold shrink-0">
                          ใส่รูปภาพครบแล้ว
                        </span>
                      )}
                      {q.questionImage && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-extrabold shrink-0">
                          มีรูปคำถาม
                        </span>
                      )}
                      {optImgCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[11px] font-extrabold shrink-0">
                          รูปตัวเลือก {optImgCount} ข้อ
                        </span>
                      )}
                      <span className="text-xs sm:text-sm font-bold text-slate-800 truncate max-w-md">
                        {q.question || '(ยังไม่ได้พิมพ์ข้อความคำถาม)'}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveQuestion(idx, -1)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                        title="ย้ายขึ้น"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draftQuestions.length - 1}
                        onClick={() => handleMoveQuestion(idx, 1)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                        title="ย้ายลง"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={draftQuestions.length >= MAX_CUSTOM_EXAM_QUESTIONS}
                        onClick={() => handleDuplicateQuestion(idx)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-35"
                        title="ทำสำเนาข้อนี้"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(q.id)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        title="ลบข้อนี้"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIds((prev) => ({ ...prev, [q.id]: !isExpanded }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-extrabold flex items-center gap-1 ml-1"
                      >
                        <span>{isExpanded ? 'ซ่อนรายละเอียด' : 'แก้ไขข้อความ'}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Always-Visible Dedicated Inline Image Upload Box for Questions Requiring Images */}
                  {needsImage && (
                    <div
                      className={`p-4 border-b space-y-3 ${
                        isMissingImg
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-emerald-50/40 border-emerald-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <ImageIcon
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isMissingImg ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          />
                          <div>
                            <div className="text-xs font-extrabold text-slate-900">
                              ช่องอัปโหลดรูปภาพสำหรับข้อที่ {q.itemNumber || idx + 1}
                              {groupSiblings.length > 1 && (
                                <span className="ml-2 text-[11px] font-bold text-indigo-700">
                                  (กลุ่มข้อ {groupSiblings.map((g) => g.num).join(', ')})
                                </span>
                              )}
                            </div>
                            {q.imageRequirementNote && (
                              <div className="text-[11px] font-semibold text-slate-700 mt-0.5">
                                {q.imageRequirementNote}
                              </div>
                            )}
                          </div>
                        </div>

                        {q.needsQuestionImage && (
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-xs">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{q.questionImage ? 'เปลี่ยนรูปภาพคำถาม' : 'อัปโหลดรูปภาพคำถาม'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleUploadQuestionImage(q.id, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setUrlInputTarget({ qId: q.id, kind: 'question' });
                                setUrlDraftValue(
                                  q.questionImage && !q.questionImage.startsWith('data:')
                                    ? q.questionImage
                                    : ''
                                );
                              }}
                              className="px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              <span>วาง URL รูป</span>
                            </button>
                            {q.questionImage && groupSiblings.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQuestionImageWithOptionalGroupSync(q.id, q.questionImage, true)
                                }
                                className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold"
                              >
                                ใช้รูปนี้ร่วมกันทั้ง {groupSiblings.length} ข้อ
                              </button>
                            )}
                            {q.questionImage && (
                              <button
                                type="button"
                                onClick={() => setQuestionImageWithOptionalGroupSync(q.id, undefined)}
                                className="px-2.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-bold flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>ลบรูป</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {q.needsQuestionImage && (
                        q.questionImage ? (
                          <div className="bg-white p-2.5 rounded-xl border border-indigo-200 inline-block">
                            <img
                              src={q.questionImage}
                              alt={`รูปประกอบข้อ ${q.itemNumber || idx + 1}`}
                              onClick={() => setPreviewLightboxSrc(q.questionImage || null)}
                              className="max-h-48 rounded-lg object-contain cursor-zoom-in bg-white"
                            />
                          </div>
                        ) : (
                          <label className="flex flex-col items-center justify-center border-2 border-dashed border-amber-300 hover:border-indigo-400 bg-white/80 rounded-xl p-4 text-center cursor-pointer transition-colors">
                            <Upload className="w-5 h-5 text-amber-600 mb-1" />
                            <span className="text-xs font-bold text-slate-700">
                              คลิกเพื่อเลือกไฟล์รูปภาพประกอบสำหรับข้อ {q.itemNumber || idx + 1} (PNG, JPG, WEBP)
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleUploadQuestionImage(q.id, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )
                      )}

                      {q.needsOptionImages && q.type === 'mc' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                          {(q.options || ['', '', '', '']).map((optText, oIdx) => {
                            const optImg = q.optionImages?.[oIdx] || null;
                            const labelChar = choiceLabels[oIdx] || String(oIdx + 1);
                            const isCorrect = (q.correctAnswer ?? 0) === oIdx;
                            return (
                              <div
                                key={oIdx}
                                className={`p-3 rounded-xl border-2 bg-white space-y-2 ${
                                  isCorrect ? 'border-emerald-400' : 'border-slate-200'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-xs font-extrabold text-slate-800">
                                    ตัวเลือก {labelChar}: {optText || `Option ${labelChar}`}
                                  </span>
                                  {isCorrect && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
                                      เฉลย
                                    </span>
                                  )}
                                </div>

                                {optImg ? (
                                  <div className="space-y-1.5">
                                    <img
                                      src={optImg}
                                      alt={`รูปตัวเลือก ${labelChar}`}
                                      onClick={() => setPreviewLightboxSrc(optImg)}
                                      className="h-28 w-full object-contain rounded-lg border border-slate-200 bg-slate-50 cursor-zoom-in"
                                    />
                                    <div className="flex items-center gap-1.5">
                                      <label className="flex-1 text-center px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer">
                                        เปลี่ยนรูป
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="hidden"
                                          onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) void handleUploadOptionImage(q.id, oIdx, f);
                                            e.target.value = '';
                                          }}
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveOptionImage(q.id, oIdx)}
                                        className="px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold"
                                      >
                                        ลบ
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-1.5">
                                    <label className="flex flex-col items-center justify-center h-24 border-2 border-dashed border-blue-300 hover:border-indigo-500 rounded-lg bg-blue-50/40 cursor-pointer text-center px-2">
                                      <Upload className="w-4 h-4 text-blue-600 mb-1" />
                                      <span className="text-[11px] font-bold text-blue-800">
                                        อัปโหลดรูป {labelChar}
                                      </span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (f) void handleUploadOptionImage(q.id, oIdx, f);
                                          e.target.value = '';
                                        }}
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setUrlInputTarget({ qId: q.id, kind: 'option', index: oIdx });
                                        setUrlDraftValue('');
                                      }}
                                      className="w-full py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-600"
                                    >
                                      หรือวาง URL รูป {labelChar}
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Card Expanded Editor */}
                  {isExpanded && (
                    <div className="p-4 sm:p-5 space-y-5 bg-white">
                      {/* Metadata Row */}
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">วิชา</label>
                          <select
                            value={q.subject}
                            onChange={(e) =>
                              updateQuestion(q.id, (prev) => ({ ...prev, subject: e.target.value }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                          >
                            {SUBJECT_OPTIONS.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">รูปแบบข้อสอบ</label>
                          <select
                            value={q.type}
                            onChange={(e) =>
                              handleQuestionTypeChange(q.id, e.target.value as OnetQuestionType)
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                          >
                            {QUESTION_TYPE_OPTIONS.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">มาตรฐาน / ตัวชี้วัด</label>
                          <input
                            type="text"
                            value={q.standard}
                            onChange={(e) =>
                              updateQuestion(q.id, (prev) => ({ ...prev, standard: e.target.value }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">ระดับความยาก</label>
                          <select
                            value={q.difficultyTarget || 'ปานกลาง'}
                            onChange={(e) =>
                              updateQuestion(q.id, (prev) => ({
                                ...prev,
                                difficultyTarget: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                          >
                            <option value="ง่าย">ง่าย</option>
                            <option value="ปานกลาง">ปานกลาง</option>
                            <option value="ยาก">ยาก</option>
                          </select>
                        </div>
                      </div>

                      {/* Question Stem + Question Image */}
                      <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-xs font-extrabold text-slate-800">
                            คำถามข้อที่ {idx + 1} (ข้อความคำถาม &amp; รูปภาพประกอบคำถาม)
                          </label>
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs">
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>{q.questionImage ? 'เปลี่ยนรูปคำถาม' : 'ใส่รูปภาพคำถาม'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleUploadQuestionImage(q.id, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setUrlInputTarget({ qId: q.id, kind: 'question' });
                                setUrlDraftValue(
                                  q.questionImage && !q.questionImage.startsWith('data:')
                                    ? q.questionImage
                                    : ''
                                );
                              }}
                              className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              <span>ลิงก์รูป URL</span>
                            </button>
                            {q.questionImage && (
                              <button
                                type="button"
                                onClick={() => setQuestionImageWithOptionalGroupSync(q.id, undefined)}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-bold flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>ลบรูป</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <textarea
                          rows={3}
                          value={q.question}
                          onChange={(e) =>
                            updateQuestion(q.id, (prev) => ({ ...prev, question: e.target.value }))
                          }
                          placeholder="พิมพ์โจทย์คำถามที่นี่..."
                          className="w-full p-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />

                        {q.questionImage && (
                          <div className="bg-white p-3 rounded-xl border border-indigo-200 inline-block">
                            <div className="text-[11px] font-bold text-indigo-700 mb-1.5">
                              ตัวอย่างรูปภาพประกอบคำถาม (คลิกที่รูปเพื่อดูขนาดเต็ม):
                            </div>
                            <img
                              src={q.questionImage}
                              alt={`รูปประกอบคำถามข้อ ${idx + 1}`}
                              onClick={() => setPreviewLightboxSrc(q.questionImage || null)}
                              className="max-h-56 rounded-lg border border-slate-200 object-contain cursor-zoom-in bg-white"
                            />
                          </div>
                        )}
                      </div>

                      {/* MC Options & Per-Option Image Editor */}
                      {q.type === 'mc' && (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-extrabold text-slate-800">
                              ตัวเลือกคำตอบ (คลิกวงกลมเพื่อเลือกเฉลยที่ถูกต้อง • ใส่รูปภาพได้ทุกตัวเลือก)
                            </label>
                            {(q.options || []).length < 5 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuestion(q.id, (prev) => ({
                                    ...prev,
                                    options: [...(prev.options || []), ''],
                                  }))
                                }
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                <span>เพิ่มตัวเลือก</span>
                              </button>
                            )}
                          </div>

                          <div className="space-y-2.5">
                            {(q.options || ['', '', '', '']).map((optText, oIdx) => {
                              const isCorrect = (q.correctAnswer ?? 0) === oIdx;
                              const optImg = q.optionImages?.[oIdx] || null;
                              const labelChar = choiceLabels[oIdx] || String(oIdx + 1);

                              return (
                                <div
                                  key={oIdx}
                                  className={`p-3 rounded-2xl border-2 transition-all space-y-2 ${
                                    isCorrect
                                      ? 'border-emerald-500 bg-emerald-50/40'
                                      : 'border-slate-200 bg-white'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateQuestion(q.id, (prev) => ({
                                          ...prev,
                                          correctAnswer: oIdx,
                                        }))
                                      }
                                      className={`w-8 h-8 rounded-xl font-extrabold text-xs flex items-center justify-center shrink-0 border-2 transition-all ${
                                        isCorrect
                                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                                          : 'bg-slate-100 border-slate-300 text-slate-700 hover:border-emerald-400'
                                      }`}
                                      title="ตั้งเป็นเฉลยที่ถูกต้อง"
                                    >
                                      {labelChar}
                                    </button>

                                    <input
                                      type="text"
                                      value={optText}
                                      onChange={(e) =>
                                        updateQuestion(q.id, (prev) => {
                                          const nextOpts = [...(prev.options || ['', '', '', ''])];
                                          nextOpts[oIdx] = e.target.value;
                                          return { ...prev, options: nextOpts };
                                        })
                                      }
                                      placeholder={`ข้อความตัวเลือก ${labelChar} (หรือใส่รูปภาพอย่างเดียวก็ได้)`}
                                      className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900"
                                    />

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <label className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                                        <ImageIcon className="w-3.5 h-3.5" />
                                        <span>{optImg ? 'เปลี่ยนรูป' : `ใส่รูป ${labelChar}`}</span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="hidden"
                                          onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) void handleUploadOptionImage(q.id, oIdx, f);
                                            e.target.value = '';
                                          }}
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setUrlInputTarget({ qId: q.id, kind: 'option', index: oIdx });
                                          setUrlDraftValue(
                                            optImg && !optImg.startsWith('data:') ? optImg : ''
                                          );
                                        }}
                                        className="p-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-600"
                                        title={`ใส่ลิงก์ URL รูปภาพตัวเลือก ${labelChar}`}
                                      >
                                        <Link2 className="w-3.5 h-3.5" />
                                      </button>
                                      {optImg && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveOptionImage(q.id, oIdx)}
                                          className="p-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100"
                                          title="ลบรูปภาพตัวเลือกนี้"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                      {(q.options || []).length > 2 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateQuestion(q.id, (prev) => {
                                              const nextOpts = (prev.options || []).filter((_, i) => i !== oIdx);
                                              const nextImgs = prev.optionImages
                                                ? prev.optionImages.filter((_, i) => i !== oIdx)
                                                : undefined;
                                              const nextCorrect = Math.min(
                                                prev.correctAnswer ?? 0,
                                                Math.max(0, nextOpts.length - 1)
                                              );
                                              return {
                                                ...prev,
                                                options: nextOpts,
                                                optionImages: nextImgs,
                                                correctAnswer: nextCorrect,
                                              };
                                            })
                                          }
                                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                                          title="ลบตัวเลือกนี้"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {isCorrect && (
                                    <div className="text-[11px] font-extrabold text-emerald-700 pl-10">
                                      ✓ เฉลยที่ถูกต้อง
                                    </div>
                                  )}

                                  {optImg && (
                                    <div className="pl-10">
                                      <img
                                        src={optImg}
                                        alt={`รูปภาพตัวเลือก ${labelChar}`}
                                        onClick={() => setPreviewLightboxSrc(optImg)}
                                        className="max-h-36 rounded-xl border border-slate-200 object-contain cursor-zoom-in bg-white p-1"
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Numeric Editor */}
                      {q.type === 'numeric' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200">
                          <div>
                            <label className="block text-xs font-bold text-blue-900 mb-1">
                              คำตอบตัวเลขที่ถูกต้อง *
                            </label>
                            <input
                              type="text"
                              value={q.numericAnswer || ''}
                              onChange={(e) =>
                                updateQuestion(q.id, (prev) => ({
                                  ...prev,
                                  numericAnswer: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-2 rounded-xl border border-blue-300 bg-white font-mono text-sm font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-blue-900 mb-1">
                              ค่าความคลาดเคลื่อนที่ยอมรับ (±)
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={q.numericTolerance ?? 0}
                              onChange={(e) =>
                                updateQuestion(q.id, (prev) => ({
                                  ...prev,
                                  numericTolerance: Number(e.target.value) || 0,
                                }))
                              }
                              className="w-full px-3 py-2 rounded-xl border border-blue-300 bg-white font-mono text-sm font-bold"
                            />
                          </div>
                        </div>
                      )}

                      {/* True/False Editor */}
                      {q.type === 'true_false' && (
                        <div className="space-y-2 p-3.5 rounded-2xl bg-cyan-50/50 border border-cyan-200">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-cyan-900">รายการข้อความ ถูก-ผิด</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(q.id, (prev) => ({
                                  ...prev,
                                  trueFalseItems: [
                                    ...(prev.trueFalseItems || []),
                                    {
                                      id: `tf_${Date.now()}`,
                                      statement: `ข้อความที่ ${(prev.trueFalseItems || []).length + 1}`,
                                      correct: true,
                                    },
                                  ],
                                }))
                              }
                              className="px-2.5 py-1 rounded-lg bg-cyan-600 text-white text-[11px] font-bold"
                            >
                              + เพิ่มข้อความ
                            </button>
                          </div>
                          {(q.trueFalseItems || []).map((tf, tfIdx) => (
                            <div key={tf.id} className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={tf.statement}
                                onChange={(e) =>
                                  updateQuestion(q.id, (prev) => {
                                    const list = [...(prev.trueFalseItems || [])];
                                    list[tfIdx] = { ...list[tfIdx], statement: e.target.value };
                                    return { ...prev, trueFalseItems: list };
                                  })
                                }
                                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                              />
                              <select
                                value={tf.correct ? 'true' : 'false'}
                                onChange={(e) =>
                                  updateQuestion(q.id, (prev) => {
                                    const list = [...(prev.trueFalseItems || [])];
                                    list[tfIdx] = {
                                      ...list[tfIdx],
                                      correct: e.target.value === 'true',
                                    };
                                    return { ...prev, trueFalseItems: list };
                                  })
                                }
                                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                              >
                                <option value="true">ถูก</option>
                                <option value="false">ผิด</option>
                              </select>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Complex MC Editor (supports images on options too!) */}
                      {q.type === 'complex_mc' && (
                        <div className="space-y-2.5 p-3.5 rounded-2xl bg-emerald-50/40 border border-emerald-200">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-emerald-900">
                              ตัวเลือกเชิงซ้อน (เลือกถูกได้มากกว่า 1 ข้อ และใส่รูปภาพตัวเลือกได้)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(q.id, (prev) => ({
                                  ...prev,
                                  complexOptions: [
                                    ...(prev.complexOptions || []),
                                    {
                                      id: `c${(prev.complexOptions || []).length + 1}`,
                                      text: '',
                                      isCorrect: false,
                                    },
                                  ],
                                }))
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                            >
                              + เพิ่มตัวเลือก
                            </button>
                          </div>
                          {(q.complexOptions || []).map((cOpt, cIdx) => (
                            <div key={cOpt.id} className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={cOpt.isCorrect}
                                  onChange={(e) =>
                                    updateQuestion(q.id, (prev) => {
                                      const list = [...(prev.complexOptions || [])];
                                      list[cIdx] = { ...list[cIdx], isCorrect: e.target.checked };
                                      return { ...prev, complexOptions: list };
                                    })
                                  }
                                  className="rounded text-emerald-600"
                                />
                                <input
                                  type="text"
                                  value={cOpt.text}
                                  onChange={(e) =>
                                    updateQuestion(q.id, (prev) => {
                                      const list = [...(prev.complexOptions || [])];
                                      list[cIdx] = { ...list[cIdx], text: e.target.value };
                                      return { ...prev, complexOptions: list };
                                    })
                                  }
                                  placeholder={`ข้อความตัวเลือก (${cIdx + 1})`}
                                  className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                                />
                                <label className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer">
                                  {cOpt.image ? 'เปลี่ยนรูป' : 'ใส่รูป'}
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) void handleUploadComplexOptionImage(q.id, cIdx, f);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                              </div>
                              {cOpt.image && (
                                <img
                                  src={cOpt.image}
                                  alt={`ตัวเลือก ${cIdx + 1}`}
                                  onClick={() => setPreviewLightboxSrc(cOpt.image || null)}
                                  className="max-h-28 rounded-lg border border-slate-200 object-contain cursor-zoom-in"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Ordering Editor */}
                      {q.type === 'ordering' && (
                        <div className="space-y-2 p-3.5 rounded-2xl bg-violet-50/50 border border-violet-200">
                          <span className="text-xs font-extrabold text-violet-900 block">
                            ลำดับที่ถูกต้อง (บรรทัดละ 1 ลำดับ เรียงจากลำดับที่ 1 ลงมา)
                          </span>
                          <textarea
                            rows={4}
                            value={(q.orderItems || []).join('\n')}
                            onChange={(e) =>
                              updateQuestion(q.id, (prev) => ({
                                ...prev,
                                orderItems: e.target.value.split('\n').filter((line) => line.trim().length > 0),
                              }))
                            }
                            className="w-full p-2.5 rounded-xl border border-violet-300 bg-white text-xs"
                          />
                        </div>
                      )}

                      {/* Dropdown Editor */}
                      {q.type === 'dropdown' && (
                        <div className="space-y-3 p-3.5 rounded-2xl bg-orange-50/60 border border-orange-200">
                          <div>
                            <label className="text-xs font-extrabold text-orange-900 block mb-1">
                              เทมเพลตข้อย่อย (ใช้ [blank1], [blank2], ... แทนช่อง Dropdown)
                            </label>
                            <textarea
                              rows={Math.min(8, Math.max(3, (q.blanks?.length || 2) + 1))}
                              value={q.template || ''}
                              onChange={(e) =>
                                updateQuestion(q.id, (prev) => ({
                                  ...prev,
                                  template: e.target.value,
                                }))
                              }
                              className="w-full p-2.5 rounded-xl border border-orange-300 bg-white text-xs"
                            />
                          </div>
                          <div className="space-y-2">
                            <span className="text-xs font-extrabold text-orange-900 block">
                              เฉลยแต่ละข้อย่อย ({(q.blanks || []).length} ข้อย่อย)
                            </span>
                            {(q.blanks || []).map((b, bIdx) => (
                              <div
                                key={b.id}
                                className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-white border border-orange-200 text-xs"
                              >
                                <span className="font-bold text-slate-700 min-w-[110px]">
                                  ข้อย่อยที่ {bIdx + 1} ({b.id})
                                </span>
                                <select
                                  value={b.correct}
                                  onChange={(e) =>
                                    updateQuestion(q.id, (prev) => ({
                                      ...prev,
                                      blanks: (prev.blanks || []).map((item) =>
                                        item.id === b.id ? { ...item, correct: e.target.value } : item
                                      ),
                                    }))
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-emerald-400 bg-emerald-50 font-bold text-emerald-800"
                                >
                                  {(b.options || []).map((opt, oIdx) => (
                                    <option key={oIdx} value={opt}>
                                      เฉลย: {opt}
                                    </option>
                                  ))}
                                </select>
                                <span className="text-[11px] text-slate-500">
                                  ตัวเลือก: {(b.options || []).join(', ')}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Explanation */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          คำอธิบายเฉลยเพิ่มเติม (แสดงให้นักเรียนเห็นหลังส่งข้อสอบ)
                        </label>
                        <textarea
                          rows={2}
                          value={q.explanation}
                          onChange={(e) =>
                            updateQuestion(q.id, (prev) => ({
                              ...prev,
                              explanation: e.target.value,
                            }))
                          }
                          placeholder="คำอธิบายวิธีคิดหรือเหตุผลของคำตอบที่ถูกต้อง..."
                          className="w-full p-2.5 rounded-xl border border-slate-300 text-xs text-slate-800"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {draftQuestions.length > 0 && (
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>ตรวจสอบความถูกต้องของโจทย์ รูปภาพ และตัวเลือกในหน้า Preview ก่อนส่งไปยังฐานข้อมูลข้อสอบ</span>
              {hasUnsavedChanges && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 font-extrabold">
                  มีการแก้ไขที่ยังไม่บันทึกลงฐานข้อมูล
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleOpenPreviewBeforeSend}
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold flex items-center gap-2 shadow-md"
            >
              <Eye className="w-4 h-4" />
              <span>แสดง Preview ก่อนส่งไปยังฐานข้อมูลข้อสอบ ({draftQuestions.length} ข้อ)</span>
            </button>
          </div>
        )}
      </div>

      {/* Preview Before Sending to Question Bank Modal */}
      {showPreviewBeforeSend && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-gradient-to-r from-indigo-700 to-violet-700 text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-lg font-extrabold flex items-center gap-2">
                  <Eye className="w-5 h-5 text-amber-300" />
                  <span>Preview ข้อสอบก่อนส่งไปยังฐานข้อมูลข้อสอบ</span>
                </h3>
                <p className="text-xs text-indigo-100 mt-0.5">
                  ชุดข้อสอบ: {jsonExamMeta.title} • ปี {jsonExamMeta.year} • วิชา{getSubjectDisplayName(jsonExamMeta.subjectScope)} • จำนวน {draftQuestions.length} ข้อ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreviewBeforeSend(false)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-slate-50">
              {draftQuestions.map((q, idx) => {
                const choiceLabels = getChoiceLabelsForSubject(q.subject);
                return (
                  <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-extrabold">
                          ข้อที่ {idx + 1}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">
                          {getSubjectDisplayName(q.subject)}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold">
                          {getQuestionTypeLabel(q.type, true)}
                        </span>
                        <span className="text-slate-500 font-semibold">{q.standard}</span>
                      </div>
                      {q.sectionTitle && (
                        <span className="text-[11px] font-bold text-slate-500">{q.sectionTitle}</span>
                      )}
                    </div>

                    <p className="text-sm font-bold text-slate-900 whitespace-pre-line leading-relaxed">
                      {q.question || 'พิจารณารูปภาพต่อไปนี้แล้วเลือกคำตอบที่ถูกต้อง'}
                    </p>

                    {q.questionImage && (
                      <div className="p-2 rounded-xl border border-slate-200 bg-slate-50 inline-block">
                        <img
                          src={q.questionImage}
                          alt={`รูปประกอบข้อที่ ${idx + 1}`}
                          className="max-h-56 rounded-lg object-contain bg-white"
                        />
                      </div>
                    )}

                    {q.type === 'mc' && q.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((optText, oIdx) => {
                          const isCorrect = (q.correctAnswer ?? 0) === oIdx;
                          const optImg = q.optionImages?.[oIdx];
                          const labelChar = choiceLabels[oIdx] || String(oIdx + 1);
                          return (
                            <div
                              key={oIdx}
                              className={`p-3 rounded-xl border space-y-2 ${
                                isCorrect
                                  ? 'border-emerald-400 bg-emerald-50 text-emerald-900 font-bold'
                                  : 'border-slate-200 bg-slate-50/70 text-slate-700'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span>
                                  {labelChar}. {optText || (optImg ? '(ดูรูปภาพ)' : '')}
                                </span>
                                {isCorrect && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold shrink-0">
                                    เฉลย
                                  </span>
                                )}
                              </div>
                              {optImg && (
                                <img
                                  src={optImg}
                                  alt={`ตัวเลือก ${labelChar}`}
                                  className="max-h-28 rounded-lg border border-slate-200 bg-white object-contain"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {q.type === 'numeric' && (
                      <div className="px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-blue-900">
                        คำตอบตัวเลข: <span className="font-mono">{q.numericAnswer}</span>
                      </div>
                    )}

                    {q.type === 'true_false' && q.trueFalseItems && (
                      <div className="space-y-1.5 text-xs">
                        {q.trueFalseItems.map((tf) => (
                          <div
                            key={tf.id}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                          >
                            <span>{tf.statement}</span>
                            <strong className={tf.correct ? 'text-emerald-700' : 'text-rose-700'}>
                              {tf.correct ? 'ถูก' : 'ผิด'}
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'complex_mc' && q.complexOptions && (
                      <div className="space-y-1.5 text-xs">
                        {q.complexOptions.map((cOpt, cIdx) => (
                          <div
                            key={cOpt.id}
                            className={`p-2.5 rounded-xl border space-y-1.5 ${
                              cOpt.isCorrect
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-bold'
                                : 'border-slate-200 bg-slate-50 text-slate-700'
                            }`}
                          >
                            <div>
                              ({cIdx + 1}) {cOpt.text} {cOpt.isCorrect ? '✓ ถูก' : ''}
                            </div>
                            {cOpt.image && (
                              <img
                                src={cOpt.image}
                                alt={`ตัวเลือก ${cIdx + 1}`}
                                className="max-h-24 rounded-lg border border-slate-200 bg-white object-contain"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'ordering' && q.orderItems && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                        {q.orderItems.map((step, sIdx) => (
                          <div key={sIdx}>
                            <strong>ลำดับ {sIdx + 1}:</strong> {step}
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'dropdown' && (
                      <div className="p-3 rounded-xl bg-orange-50/50 border border-orange-200 text-xs space-y-2">
                        {q.template && (
                          <div className="text-slate-800 whitespace-pre-line font-medium">{q.template}</div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {(q.blanks || []).map((b, bIdx) => (
                            <div
                              key={b.id}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-orange-200 text-slate-700"
                            >
                              <strong>ข้อย่อยที่ {bIdx + 1}:</strong>{' '}
                              <span className="text-emerald-700 font-extrabold">เฉลย {b.correct}</span>{' '}
                              <span className="text-slate-400">({(b.options || []).join(', ')})</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {q.explanation && (
                      <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-xl p-2.5">
                        <strong>เฉลยละเอียด:</strong> {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-700">เชื่อมเข้าเมนูเลือกข้อสอบนักเรียน:</span>
                <select
                  value={
                    jsonExamMeta.studentMenuTarget ||
                    (jsonExamMeta.year === '2568' ? 'onet2568' : 'real')
                  }
                  onChange={(e) =>
                    setJsonExamMeta((prev) => ({
                      ...prev,
                      studentMenuTarget: e.target.value as 'practice' | 'onet2568' | 'real',
                    }))
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
                >
                  <option value="onet2568">ข้อสอบ ONET 2568</option>
                  <option value="real">ข้อสอบจริง / Pre O-NET (1 ชม.)</option>
                  <option value="practice">ฝึกทำข้อสอบจากแนวข้อสอบ</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPreviewBeforeSend(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold"
                >
                  กลับไปแก้ไขข้อสอบ
                </button>
                <button
                  type="button"
                  onClick={commitSaveAllToSystem}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-md"
                >
                  <Send className="w-4 h-4" />
                  <span>ยืนยันส่งเข้าฐานข้อมูลและเชื่อมเมนูนักเรียน ({draftQuestions.length} ข้อ)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* URL Image Modal */}
      {urlInputTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleApplyImageUrl}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-base text-slate-900">ใส่ลิงก์รูปภาพ (URL)</h4>
              <button
                type="button"
                onClick={() => setUrlInputTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                URL รูปภาพ (https://...)
              </label>
              <input
                type="url"
                required
                value={urlDraftValue}
                onChange={(e) => setUrlDraftValue(e.target.value)}
                placeholder="https://example.com/diagram.png"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUrlInputTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold"
              >
                ยืนยันรูปภาพ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lightbox Image Preview */}
      {previewLightboxSrc && (
        <div
          onClick={() => setPreviewLightboxSrc(null)}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <div className="relative max-w-4xl max-h-[90vh] bg-white rounded-2xl p-2 shadow-2xl">
            <img
              src={previewLightboxSrc}
              alt="ขยายรูปภาพ"
              className="max-h-[85vh] max-w-full object-contain rounded-xl"
            />
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
