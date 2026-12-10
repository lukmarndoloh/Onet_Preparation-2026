import {
  buildEng2568Q10DropdownSpec,
  createDefaultEssayParts,
  getQuestionTypeLabel,
  type ComplexMcOption,
  type EssayPartSpec,
  type OnetQuestionData,
  type OnetQuestionType,
  type TrueFalseSubItem,
} from './onet2568Spec';

export interface ImportedExamSetRef {
  id: string;
  category: string;
  year: string;
  title: string;
  description?: string;
}

export interface JsonQuestionParseResult {
  questions: OnetQuestionData[];
  examSets: ImportedExamSetRef[];
  skippedCount: number;
  truncatedCount: number;
  warnings: string[];
  subjectCounts: Record<'thai' | 'math' | 'sci' | 'eng', number>;
  formatCounts: Record<string, number>;
}

const VALID_SUBJECTS = new Set(['thai', 'math', 'sci', 'eng']);

export function normalizeImportedSubject(
  rawSubject: unknown,
  standardHint?: unknown,
  fallback: 'thai' | 'math' | 'sci' | 'eng' = 'math'
): 'thai' | 'math' | 'sci' | 'eng' {
  const s = String(rawSubject || '')
    .trim()
    .toLowerCase();

  if (s === 'thai' || s === 'th' || s.includes('ไทย')) return 'thai';
  if (s === 'math' || s === 'mathematics' || s.includes('คณิต')) return 'math';
  if (s === 'sci' || s === 'science' || s.includes('วิทย')) return 'sci';
  if (s === 'eng' || s === 'english' || s.includes('อังกฤษ')) return 'eng';

  const std = String(standardHint || '').trim();
  if (std.startsWith('ท')) return 'thai';
  if (std.startsWith('ค')) return 'math';
  if (std.startsWith('ว')) return 'sci';
  if (std.startsWith('ต')) return 'eng';

  return VALID_SUBJECTS.has(fallback) ? fallback : 'math';
}

export function normalizeImportedQuestionType(
  rawType: unknown,
  rawObj: Record<string, unknown>
): OnetQuestionType {
  const t = String(rawType || '')
    .trim()
    .toLowerCase();

  if (
    t === 'mc' ||
    t === 'multiple_choice' ||
    t === 'multiplechoice' ||
    t === 'choice' ||
    t === 'ปรนัย'
  ) {
    return 'mc';
  }
  if (
    t === 'numeric' ||
    t === 'number' ||
    t === 'grid_in' ||
    t === 'gridin' ||
    t === 'fill_number' ||
    t.includes('ระบาย') ||
    t.includes('ตัวเลข')
  ) {
    return 'numeric';
  }
  if (
    t === 'true_false' ||
    t === 'truefalse' ||
    t === 'tf' ||
    t === 'ถูก-ผิด' ||
    t === 'ถูกผิด'
  ) {
    return 'true_false';
  }
  if (
    t === 'ordering' ||
    t === 'order' ||
    t === 'sequence' ||
    t === 'sort' ||
    t.includes('เรียงลำดับ')
  ) {
    return 'ordering';
  }
  if (
    t === 'complex_mc' ||
    t === 'complex' ||
    t === 'multiple_response' ||
    t === 'multi_select' ||
    t === 'multiselect' ||
    t.includes('เชิงซ้อน')
  ) {
    return 'complex_mc';
  }
  if (
    t === 'subjective_essay' ||
    t === 'subjective' ||
    t === 'essay' ||
    t === 'written' ||
    t.includes('อัตนัย') ||
    t.includes('ย่อความ') ||
    t.includes('เขียนตอบ')
  ) {
    return 'subjective_essay';
  }
  if (
    t === 'dnd' ||
    t === 'drag_drop' ||
    t === 'drag_and_drop' ||
    t === 'dragdrop' ||
    t === 'matching' ||
    t.includes('จับคู่') ||
    t.includes('ลากวาง')
  ) {
    return 'dnd';
  }
  if (
    t === 'dropdown' ||
    t === 'fill_blank' ||
    t === 'cloze' ||
    t.includes('เลือกเติมคำ')
  ) {
    return 'dropdown';
  }

  // Auto-detect based on structural fields if type wasn't specified
  if (Array.isArray(rawObj.essayParts) || Array.isArray(rawObj.subQuestions) || Array.isArray(rawObj.parts)) {
    return 'subjective_essay';
  }
  if (rawObj.numericAnswer !== undefined) return 'numeric';
  if (Array.isArray(rawObj.trueFalseItems) || Array.isArray(rawObj.statements)) return 'true_false';
  if (Array.isArray(rawObj.orderItems) || Array.isArray(rawObj.sequence)) return 'ordering';
  if (Array.isArray(rawObj.complexOptions)) return 'complex_mc';
  if (Array.isArray(rawObj.pairs) || Array.isArray(rawObj.matchingPairs)) return 'dnd';
  if (Array.isArray(rawObj.blanks) || typeof rawObj.template === 'string') return 'dropdown';

  return 'mc';
}

function stripJsonNoise(rawText: string): string {
  let clean = rawText.replace(/^\uFEFF/, '').trim();
  const fenceMatch = clean.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch && fenceMatch[1]) {
    clean = fenceMatch[1].trim();
  }
  return clean;
}

function extractImageString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function extractOptionsAndImages(rawObj: Record<string, unknown>): {
  options: string[];
  optionImages?: Array<string | null>;
} {
  const rawOptImages = Array.isArray(rawObj.optionImages)
    ? rawObj.optionImages
    : Array.isArray(rawObj.choiceImages)
    ? rawObj.choiceImages
    : [];

  const source = rawObj.options ?? rawObj.choices ?? rawObj.answers;
  if (Array.isArray(source)) {
    const texts: string[] = [];
    const imgs: Array<string | null> = [];
    source.forEach((opt, idx) => {
      const fallbackImg = extractImageString(rawOptImages[idx]) ?? null;
      if (typeof opt === 'string' || typeof opt === 'number') {
        const text = String(opt);
        if (text.length > 0 || fallbackImg) {
          texts.push(text);
          imgs.push(fallbackImg);
        }
      } else if (opt && typeof opt === 'object') {
        const o = opt as Record<string, unknown>;
        const text = String(o.text ?? o.label ?? o.content ?? o.value ?? '');
        const img = extractImageString(o.image ?? o.imageUrl ?? o.img) ?? fallbackImg;
        if (text.length > 0 || img) {
          texts.push(text);
          imgs.push(img);
        }
      }
    });
    if (texts.length > 0) {
      const hasAnyImg = imgs.some((x) => Boolean(x));
      return {
        options: texts,
        ...(hasAnyImg ? { optionImages: imgs } : {}),
      };
    }
  } else if (source && typeof source === 'object') {
    const o = source as Record<string, unknown>;
    const orderedKeys = ['ก', 'ข', 'ค', 'ง', 'A', 'B', 'C', 'D', 'a', 'b', 'c', 'd', '1', '2', '3', '4'];
    const collected: string[] = [];
    const imgs: Array<string | null> = [];
    for (const k of orderedKeys) {
      if (o[k] !== undefined) {
        const val = o[k];
        if (val && typeof val === 'object') {
          const vo = val as Record<string, unknown>;
          collected.push(String(vo.text ?? vo.label ?? vo.content ?? ''));
          imgs.push(extractImageString(vo.image ?? vo.imageUrl ?? vo.img) ?? null);
        } else {
          collected.push(String(val));
          imgs.push(extractImageString(rawOptImages[collected.length - 1]) ?? null);
        }
      }
    }
    if (collected.length > 0) {
      const hasAnyImg = imgs.some((x) => Boolean(x));
      return {
        options: collected,
        ...(hasAnyImg ? { optionImages: imgs } : {}),
      };
    }
    const vals = Object.values(o).map((v) => String(v || '')).filter(Boolean);
    if (vals.length > 0) return { options: vals };
  }
  return { options: ['ก', 'ข', 'ค', 'ง'] };
}

function normalizeMcCorrectAnswer(
  rawObj: Record<string, unknown>,
  options: string[]
): number {
  const raw = rawObj.correctAnswer ?? rawObj.answer ?? rawObj.correct ?? rawObj.correctIndex;
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    return Math.max(0, Math.min(Math.max(0, options.length - 1), Math.floor(raw)));
  }
  if (typeof raw === 'string') {
    const s = raw.trim();
    const upper = s.toUpperCase();
    const letterMap: Record<string, number> = {
      ก: 0,
      ข: 1,
      ค: 2,
      ง: 3,
      A: 0,
      B: 1,
      C: 2,
      D: 3,
    };
    if (letterMap[s] !== undefined) return letterMap[s];
    if (letterMap[upper] !== undefined) return letterMap[upper];
    if (/^\d+$/.test(s)) {
      const n = Number(s);
      if (n >= 0 && n < options.length) return n;
      if (n === options.length) return options.length - 1;
    }
    const textIdx = options.findIndex((o) => o.trim() === s);
    if (textIdx >= 0) return textIdx;
  }
  return 0;
}

function normalizeTrueFalseItems(rawObj: Record<string, unknown>): TrueFalseSubItem[] {
  const src = rawObj.trueFalseItems ?? rawObj.statements ?? rawObj.items;
  if (!Array.isArray(src)) return [];
  return src
    .map((entry, idx) => {
      if (!entry || typeof entry !== 'object') return null;
      const e = entry as Record<string, unknown>;
      const statement = String(e.statement ?? e.text ?? e.prompt ?? e.question ?? '').trim();
      if (!statement) return null;
      const rawCorrect = e.correct ?? e.answer ?? e.isCorrect;
      let correct = true;
      if (typeof rawCorrect === 'boolean') {
        correct = rawCorrect;
      } else {
        const str = String(rawCorrect || '').trim().toLowerCase();
        correct = !(str === 'false' || str === '0' || str === 'ผิด' || str === 'no' || str === 'f');
      }
      return {
        id: String(e.id || `tf_${idx + 1}`),
        statement,
        correct,
      };
    })
    .filter((x): x is TrueFalseSubItem => Boolean(x));
}

function normalizeOrderingItems(
  rawObj: Record<string, unknown>,
  fallbackAnswer?: unknown
): string[] {
  // Support NIETS instructions array paired with answer sequence: instructions: [{key:'A', text:'...'}], answer: ['D','A',...]
  const instructions = rawObj.instructions;
  const answerSeqRaw = rawObj.answer ?? rawObj.correctAnswer ?? fallbackAnswer;
  if (Array.isArray(instructions) && instructions.length > 0) {
    const byKey = new Map<string, string>();
    const defaultList: string[] = [];
    instructions.forEach((entry) => {
      if (!entry || typeof entry !== 'object') return;
      const o = entry as Record<string, unknown>;
      const key = String(o.key ?? o.label ?? o.id ?? '').trim().toUpperCase();
      const text = String(o.text ?? o.statement ?? o.content ?? '').trim();
      if (!text) return;
      const formatted = key ? `${key}. ${text}` : text;
      if (key) byKey.set(key, formatted);
      defaultList.push(formatted);
    });
    if (Array.isArray(answerSeqRaw) && answerSeqRaw.length > 0) {
      const ordered = answerSeqRaw
        .map((k) => {
          const cleanKey = String(k || '').trim().toUpperCase();
          return byKey.get(cleanKey) || cleanKey;
        })
        .filter(Boolean);
      if (ordered.length > 0) return ordered;
    }
    if (defaultList.length > 0) return defaultList;
  }

  const src = rawObj.orderItems ?? rawObj.sequence ?? rawObj.correctOrder ?? rawObj.items ?? rawObj.options;
  if (!Array.isArray(src)) return [];
  return src
    .map((entry) => {
      if (typeof entry === 'string' || typeof entry === 'number') return String(entry).trim();
      if (entry && typeof entry === 'object') {
        const o = entry as Record<string, unknown>;
        return String(o.text ?? o.label ?? o.statement ?? o.content ?? '').trim();
      }
      return '';
    })
    .filter(Boolean);
}

function normalizeComplexOptions(rawObj: Record<string, unknown>): ComplexMcOption[] {
  const src = rawObj.complexOptions ?? rawObj.options ?? rawObj.choices;
  const correctListRaw = rawObj.correctAnswers ?? rawObj.correctIndices ?? rawObj.correctAnswer;
  const correctList = Array.isArray(correctListRaw) ? correctListRaw.map((v) => String(v).trim()) : [];

  if (!Array.isArray(src)) return [];
  return src
    .map((entry, idx) => {
      const idFallback = `c${idx + 1}`;
      if (typeof entry === 'string' || typeof entry === 'number') {
        const text = String(entry).trim();
        if (!text) return null;
        const isCorrect =
          correctList.includes(String(idx)) ||
          correctList.includes(idFallback) ||
          correctList.includes(text);
        return { id: idFallback, text, isCorrect };
      }
      if (entry && typeof entry === 'object') {
        const o = entry as Record<string, unknown>;
        const id = String(o.id || idFallback);
        const text = String(o.text ?? o.label ?? o.content ?? '').trim();
        const image = extractImageString(o.image ?? o.imageUrl ?? o.img);
        if (!text && !image) return null;
        const isCorrect =
          typeof o.isCorrect === 'boolean'
            ? o.isCorrect
            : typeof o.correct === 'boolean'
            ? o.correct
            : correctList.includes(id) || correctList.includes(String(idx)) || correctList.includes(text);
        return image ? { id, text, isCorrect, image } : { id, text, isCorrect };
      }
      return null;
    })
    .filter((x): x is ComplexMcOption => Boolean(x));
}

function normalizeEssayParts(rawObj: Record<string, unknown>): EssayPartSpec[] {
  const src = rawObj.essayParts ?? rawObj.subQuestions ?? rawObj.parts;
  if (!Array.isArray(src) || src.length === 0) {
    return createDefaultEssayParts();
  }
  const normalized = src
    .map((entry, idx): EssayPartSpec | null => {
      if (!entry || typeof entry !== 'object') return null;
      const o = entry as Record<string, unknown>;
      const defaultParts = createDefaultEssayParts();
      const fallback = defaultParts[idx] || defaultParts[0];
      const maxScoreRaw = Number(o.maxScore ?? o.score ?? o.points ?? fallback.maxScore);
      const keywords = Array.isArray(o.rubricKeywords)
        ? o.rubricKeywords.map((k) => String(k).trim()).filter(Boolean)
        : Array.isArray(o.keywords)
        ? o.keywords.map((k) => String(k).trim()).filter(Boolean)
        : fallback.rubricKeywords;

      return {
        id: String(o.id || (idx === 0 ? '30.1' : idx === 1 ? '30.2' : `30.${idx + 1}`)),
        label: String(o.label ?? o.title ?? fallback.label),
        prompt: String(o.prompt ?? o.question ?? o.description ?? fallback.prompt),
        maxScore: Number.isFinite(maxScoreRaw) && maxScoreRaw > 0 ? maxScoreRaw : fallback.maxScore,
        rubricKeywords: keywords,
        sampleGuideline: String(o.sampleGuideline ?? o.guideline ?? o.explanation ?? fallback.sampleGuideline),
      };
    })
    .filter((x): x is EssayPartSpec => Boolean(x));

  return normalized.length > 0 ? normalized : createDefaultEssayParts();
}

export function parseJsonQuestionsImport(
  rawText: string,
  options: {
    defaultExamSetId: string;
    respectItemExamSetId?: boolean;
    existingExamSets?: ImportedExamSetRef[];
    maxQuestions?: number;
  }
): JsonQuestionParseResult {
  const cleaned = stripJsonNoise(rawText);
  if (!cleaned) {
    throw new Error('ไม่พบข้อมูล JSON สำหรับนำเข้า');
  }

  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(cleaned);
  } catch {
    // Support NDJSON (one JSON object per line)
    const lines = cleaned
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith('{'));
    if (lines.length === 0) {
      throw new Error('รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายปีกกาและลูกน้ำ');
    }
    parsedUnknown = lines.map((line) => JSON.parse(line));
  }

  const importedExamSets: ImportedExamSetRef[] = [];
  const rawQuestionEntries: Array<{
    item: Record<string, unknown>;
    inheritedSubject?: 'thai' | 'math' | 'sci' | 'eng';
    inheritedExamSetId?: string;
    inheritedSectionMap?: Record<string, string>;
    inheritedAnswerKey?: Record<string, unknown>;
    inheritedYearHint?: string;
  }> = [];

  const collectExamSet = (rawSet: unknown) => {
    if (!rawSet || typeof rawSet !== 'object') return;
    const s = rawSet as Record<string, unknown>;
    const id = String(s.id || '').trim();
    if (!id) return;
    importedExamSets.push({
      id,
      category: String(s.category || 'real_onet'),
      year: String(s.year || '2568'),
      title: String(s.title || s.name || id),
      description: String(s.description || ''),
    });
    if (Array.isArray(s.questions)) {
      for (const q of s.questions) {
        if (q && typeof q === 'object') {
          rawQuestionEntries.push({
            item: q as Record<string, unknown>,
            inheritedExamSetId: id,
          });
        }
      }
    }
  };

  if (Array.isArray(parsedUnknown)) {
    for (const entry of parsedUnknown) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      if (Array.isArray(obj.questions)) {
        const subHint = obj.subject
          ? normalizeImportedSubject(obj.subject, obj.standard)
          : undefined;
        const setIdHint = typeof obj.examSetId === 'string'
          ? obj.examSetId
          : typeof obj.id === 'string' && obj.title
          ? obj.id
          : undefined;
        if (typeof obj.id === 'string' && obj.title) {
          collectExamSet(obj);
        } else {
          for (const q of obj.questions) {
            if (q && typeof q === 'object') {
              rawQuestionEntries.push({
                item: q as Record<string, unknown>,
                inheritedSubject: subHint,
                inheritedExamSetId: setIdHint,
              });
            }
          }
        }
      } else {
        rawQuestionEntries.push({ item: obj });
      }
    }
  } else if (parsedUnknown && typeof parsedUnknown === 'object') {
    const root = parsedUnknown as Record<string, unknown>;

    // Extract NIETS top-level "exam" metadata and "answer_key"
    const examMeta =
      root.exam && typeof root.exam === 'object' && !Array.isArray(root.exam)
        ? (root.exam as Record<string, unknown>)
        : undefined;
    const rootYearHint = String(
      examMeta?.academic_year_be ?? examMeta?.year ?? root.academic_year_be ?? root.year ?? ''
    ).trim();
    const rootSubjectHint = examMeta?.subject
      ? normalizeImportedSubject(examMeta.subject)
      : root.subject
      ? normalizeImportedSubject(root.subject)
      : undefined;
    const rootAnswerKey =
      root.answer_key && typeof root.answer_key === 'object' && !Array.isArray(root.answer_key)
        ? (root.answer_key as Record<string, unknown>)
        : undefined;
    const sectionMap: Record<string, string> = {};
    if (examMeta && Array.isArray(examMeta.sections)) {
      examMeta.sections.forEach((sec) => {
        if (sec && typeof sec === 'object') {
          const sc = sec as Record<string, unknown>;
          const sid = String(sc.id || '').trim();
          const stitle = String(sc.title || '').trim();
          if (sid && stitle) sectionMap[sid] = stitle;
        }
      });
    }
    if (examMeta && examMeta.title) {
      const yearStr = String(examMeta.academic_year_be || '2568');
      importedExamSets.push({
        id: options.defaultExamSetId,
        category: 'custom',
        year: yearStr,
        title: `${String(examMeta.title)}${examMeta.academic_year_be ? ` (ปี ${yearStr})` : ''}`,
        description: String(examMeta.source || examMeta.source_file || ''),
      });
    }

    if (Array.isArray(root.examSets)) {
      for (const s of root.examSets) collectExamSet(s);
    }

    const arrayCandidates = root.questions ?? root.items ?? root.data ?? root.exams;
    if (Array.isArray(arrayCandidates)) {
      for (const q of arrayCandidates) {
        if (q && typeof q === 'object') {
          rawQuestionEntries.push({
            item: q as Record<string, unknown>,
            inheritedSubject: rootSubjectHint,
            inheritedSectionMap: sectionMap,
            inheritedAnswerKey: rootAnswerKey,
            inheritedYearHint: rootYearHint,
          });
        }
      }
    } else if (root.subjects && typeof root.subjects === 'object') {
      for (const [key, val] of Object.entries(root.subjects as Record<string, unknown>)) {
        if (Array.isArray(val)) {
          const sub = normalizeImportedSubject(key);
          for (const q of val) {
            if (q && typeof q === 'object') {
              rawQuestionEntries.push({ item: q as Record<string, unknown>, inheritedSubject: sub });
            }
          }
        }
      }
    } else {
      // Check subject-keyed object: { thai: [...], math: [...], sci: [...], eng: [...] }
      let foundGroupedSubjects = false;
      for (const [key, val] of Object.entries(root)) {
        if (
          Array.isArray(val) &&
          ['thai', 'math', 'sci', 'eng', 'ภาษาไทย', 'คณิตศาสตร์', 'วิทยาศาสตร์', 'ภาษาอังกฤษ'].includes(
            key.toLowerCase()
          )
        ) {
          foundGroupedSubjects = true;
          const sub = normalizeImportedSubject(key);
          for (const q of val) {
            if (q && typeof q === 'object') {
              rawQuestionEntries.push({ item: q as Record<string, unknown>, inheritedSubject: sub });
            }
          }
        }
      }
      // Single question object
      if (!foundGroupedSubjects && (root.question || root.prompt || root.stem || root.template)) {
        rawQuestionEntries.push({ item: root });
      }
    }
  }

  const existingSetIds = new Set<string>([
    ...(options.existingExamSets || []).map((s) => s.id),
    ...importedExamSets.map((s) => s.id),
  ]);

  const batchTimestamp = Date.now();
  const usedIds = new Set<string>();
  const questions: OnetQuestionData[] = [];
  const warnings: string[] = [];
  let skippedCount = 0;
  let truncatedCount = 0;

  const subjectCounts: Record<'thai' | 'math' | 'sci' | 'eng', number> = {
    thai: 0,
    math: 0,
    sci: 0,
    eng: 0,
  };
  const formatCounts: Record<string, number> = {};

  // Track shared context/stimulus across grouped items (e.g. Conversation 1..3, Reading 3..5, Writing 1..2)
  const normalizeContextGroup = (rawCtx: unknown): string => {
    const clean = String(rawCtx || '').trim();
    if (!clean) return '';
    const colonIdx = clean.indexOf(':');
    const prefix = colonIdx > 0 ? clean.slice(0, colonIdx) : clean;
    return prefix.trim().toLowerCase();
  };

  const stimulusHistoryByGroup = new Map<
    string,
    Array<{ title?: string; body: string }>
  >();
  const fullContextTitleByGroup = new Map<string, string>();

  rawQuestionEntries.forEach(
    (
      { item, inheritedSubject, inheritedExamSetId, inheritedSectionMap, inheritedAnswerKey, inheritedYearHint },
      idx
    ) => {
      if (options.maxQuestions && options.maxQuestions > 0 && questions.length >= options.maxQuestions) {
        truncatedCount += 1;
        return;
      }

      const qType = normalizeImportedQuestionType(item.type ?? item.format ?? item.questionType, item);
      const subject = normalizeImportedSubject(
        item.subject ?? inheritedSubject,
        item.standard,
        inheritedSubject || 'math'
      );

      const itemNumRaw = Number(item.itemNumber ?? item.no ?? item.number);
      const itemNumber = Number.isFinite(itemNumRaw) && itemNumRaw > 0 ? itemNumRaw : undefined;
      const fallbackAnswer =
        itemNumber !== undefined && inheritedAnswerKey
          ? inheritedAnswerKey[String(itemNumber)]
          : undefined;

      // Context & Stimulus group resolution
      const rawContext = String(item.context || '').trim();
      const contextGroupKey = normalizeContextGroup(rawContext);
      if (rawContext && contextGroupKey) {
        const prevFull = fullContextTitleByGroup.get(contextGroupKey) || '';
        if (rawContext.length > prevFull.length) {
          fullContextTitleByGroup.set(contextGroupKey, rawContext);
        }
      }
      const resolvedContextLabel = contextGroupKey
        ? fullContextTitleByGroup.get(contextGroupKey) || rawContext
        : rawContext;

      const ownStimulus = String(item.stimulus ?? '').trim();
      const ownStimulusTitle = String(item.stimulus_title ?? item.stimulusTitle ?? '').trim();

      if (ownStimulus && contextGroupKey) {
        const list = stimulusHistoryByGroup.get(contextGroupKey) || [];
        const alreadyStored = list.some((s) => s.body === ownStimulus);
        if (!alreadyStored) {
          list.push({ title: ownStimulusTitle || undefined, body: ownStimulus });
          stimulusHistoryByGroup.set(contextGroupKey, list);
        }
      }

      const effectiveStimuli = ownStimulus
        ? contextGroupKey
          ? stimulusHistoryByGroup.get(contextGroupKey) || [{ title: ownStimulusTitle || undefined, body: ownStimulus }]
          : [{ title: ownStimulusTitle || undefined, body: ownStimulus }]
        : contextGroupKey
        ? stimulusHistoryByGroup.get(contextGroupKey) || []
        : [];

      const rawCoreQuestion = String(
        item.question ?? item.prompt ?? item.stem ?? item.title ?? item.text ?? item.template ?? ''
      ).trim();
      const directions = String(item.directions || '').trim();
      const questionImage = extractImageString(
        item.questionImage ?? item.image ?? item.imageUrl ?? item.img ?? item.questionImg
      );

      if (!rawCoreQuestion && !questionImage && effectiveStimuli.length === 0 && qType !== 'subjective_essay') {
        skippedCount += 1;
        warnings.push(`ข้ามรายการลำดับที่ ${idx + 1} เนื่องจากไม่มีข้อความคำถามหรือรูปภาพ`);
        return;
      }

      // Build complete self-contained prompt when context/stimulus/directions are present
      const promptSegments: string[] = [];
      if (resolvedContextLabel) {
        promptSegments.push(`[${resolvedContextLabel}]`);
      }
      if (ownStimulusTitle && !ownStimulus) {
        promptSegments.push(ownStimulusTitle);
      }
      if (effectiveStimuli.length > 0) {
        // Show the item's own stimulus if provided, OR all accumulated stimuli in the group (e.g. News Report + Fact Sheet for Q18-19)
        const blocksToShow =
          ownStimulus && effectiveStimuli.length > 1
            ? effectiveStimuli.filter((s) => s.body === ownStimulus)
            : effectiveStimuli;
        blocksToShow.forEach((st) => {
          promptSegments.push(st.title ? `${st.title}:\n${st.body}` : st.body);
        });
      }
      if (directions) {
        promptSegments.push(directions);
      }
      if (rawCoreQuestion) {
        promptSegments.push(rawCoreQuestion);
      }
      const composedPrompt = promptSegments.join('\n\n');

      const rawItemSetId = String(item.examSetId || inheritedExamSetId || '').trim();
      let targetExamSetId = options.defaultExamSetId;
      if (options.respectItemExamSetId) {
        if (rawItemSetId && existingSetIds.has(rawItemSetId)) {
          targetExamSetId = rawItemSetId;
        } else if (
          item.category === 'real_onet' &&
          String(item.year || '').trim() === '2568' &&
          existingSetIds.has('SET-REAL-2568')
        ) {
          targetExamSetId = 'SET-REAL-2568';
        } else if (
          item.category === 'real_onet' &&
          String(item.year || '').trim() === '2567' &&
          existingSetIds.has('SET-REAL-2567')
        ) {
          targetExamSetId = 'SET-REAL-2567';
        } else if (
          item.category === 'real_onet' &&
          String(item.year || '').trim() === '2566' &&
          existingSetIds.has('SET-REAL-2566')
        ) {
          targetExamSetId = 'SET-REAL-2566';
        }
      }

      let idCandidate = String(item.id || '').trim() || `Q-JSON-${batchTimestamp}-${idx + 1}`;
      if (usedIds.has(idCandidate)) {
        idCandidate = `${idCandidate}-${idx + 1}`;
      }
      usedIds.add(idCandidate);

      const sectionId = String(item.section || '').trim();
      const sectionTitle =
        (sectionId && inheritedSectionMap?.[sectionId]) || sectionId || undefined;
      const standardFallback = sectionTitle
        ? `O-NET (${sectionTitle})`
        : 'มาตรฐาน O-NET ม.3';

      const noteStr = String(item.note || '').trim();
      const explicitExplanation = String(
        item.explanation ?? item.rationale ?? item.solution ?? ''
      ).trim();
      const combinedExplanation = [explicitExplanation, noteStr]
        .filter(Boolean)
        .join(' • ');

      const base: OnetQuestionData = {
        id: idCandidate,
        subject,
        examSetId: targetExamSetId,
        type: qType,
        standard: String(item.standard ?? item.indicator ?? standardFallback),
        difficultyTarget: String(item.difficultyTarget ?? item.difficulty ?? 'ปานกลาง'),
        itemNumber,
        ...(sectionTitle ? { sectionTitle } : {}),
        question:
          composedPrompt ||
          (questionImage
            ? 'พิจารณารูปภาพต่อไปนี้แล้วตอบคำถามให้ถูกต้อง'
            : 'อ่านบทความที่กำหนดให้ แล้วเขียนย่อความ (ข้อ 30.1) และแสดงความคิดเห็น (ข้อ 30.2)'),
        ...(questionImage ? { questionImage } : {}),
        explanation: combinedExplanation || 'ตรวจสอบคำตอบตามมาตรฐานตัวชี้วัด',
      };

      const itemWithFallbackAnswer =
        item.answer === undefined && item.correctAnswer === undefined && fallbackAnswer !== undefined
          ? { ...item, answer: fallbackAnswer }
          : item;

      const itemYearHint = String(item.year ?? item.academic_year_be ?? inheritedYearHint ?? '').trim();
      const isEng2568Item =
        subject === 'eng' &&
        (targetExamSetId === 'SET-REAL-2568' || itemYearHint === '2568' || itemYearHint === '68');
      const fallbackItemMaxScore = isEng2568Item ? 3.125 : 1;

      const isEngInstructionSequenceDropdown =
        qType === 'ordering' &&
        subject === 'eng' &&
        (Array.isArray(item.instructions) ||
          String(item.answer_format || '').trim() === 'sequence_of_instruction_letters');

      let resolvedType = qType;

      if (isEngInstructionSequenceDropdown) {
        resolvedType = 'dropdown';
        base.type = 'dropdown';
        const rawInstructions = Array.isArray(item.instructions)
          ? item.instructions
              .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
              .map((e, eIdx) => ({
                key: String(e.key ?? e.label ?? e.id ?? String.fromCharCode(65 + eIdx))
                  .trim()
                  .toUpperCase(),
                text: String(e.text ?? e.statement ?? e.content ?? '').trim(),
              }))
          : undefined;
        const rawSeq = Array.isArray(itemWithFallbackAnswer.answer)
          ? itemWithFallbackAnswer.answer.map((x) => String(x || '').trim().toUpperCase())
          : undefined;
        const specQ10 = buildEng2568Q10DropdownSpec(rawInstructions, rawSeq);
        if (specQ10.instructionsTextBlock) {
          base.question = `${base.question}\n\n${specQ10.instructionsTextBlock}`;
        }
        base.template = specQ10.template;
        base.blanks = specQ10.blanks;
        base.maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : fallbackItemMaxScore;
      } else if (qType === 'mc') {
        const { options: opts, optionImages } = extractOptionsAndImages(item);
        base.options = opts;
        if (optionImages) {
          base.optionImages = optionImages;
        }
        base.correctAnswer = normalizeMcCorrectAnswer(itemWithFallbackAnswer, opts);
        base.maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : fallbackItemMaxScore;
      } else if (qType === 'numeric') {
        const ans =
          itemWithFallbackAnswer.numericAnswer ??
          itemWithFallbackAnswer.answer ??
          itemWithFallbackAnswer.correctAnswer ??
          itemWithFallbackAnswer.correct;
        base.numericAnswer = ans !== undefined && ans !== null ? String(ans).trim() : '0';
        const tol = Number(item.numericTolerance ?? item.tolerance ?? 0);
        base.numericTolerance = Number.isFinite(tol) ? tol : 0;
        base.maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : fallbackItemMaxScore;
      } else if (qType === 'true_false') {
        base.trueFalseItems = normalizeTrueFalseItems(item);
        base.maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : fallbackItemMaxScore;
      } else if (qType === 'ordering') {
        base.orderItems = normalizeOrderingItems(itemWithFallbackAnswer, fallbackAnswer);
        base.maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : fallbackItemMaxScore;
      } else if (qType === 'complex_mc') {
        base.complexOptions = normalizeComplexOptions(itemWithFallbackAnswer);
        base.maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : fallbackItemMaxScore;
      } else if (qType === 'subjective_essay') {
        const parts = normalizeEssayParts(item);
        base.essayParts = parts;
        const sumMax = parts.reduce((acc, p) => acc + (p.maxScore || 0), 0);
        base.maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : sumMax || 30;
      } else if (qType === 'dnd') {
        const rawPairs = (item.pairs ?? item.matchingPairs) as Array<Record<string, unknown>> | undefined;
        base.pairs = Array.isArray(rawPairs)
          ? rawPairs.map((p, pIdx) => ({
              id: String(p.id || `p${pIdx + 1}`),
              left: String(p.left ?? p.prompt ?? p.term ?? ''),
              right: String(p.right ?? p.match ?? p.answer ?? ''),
            }))
          : [];
        base.maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : fallbackItemMaxScore;
      } else if (qType === 'dropdown') {
        base.template = String(item.template ?? composedPrompt);
        const rawBlanks = item.blanks as Array<Record<string, unknown>> | undefined;
        base.blanks = Array.isArray(rawBlanks)
          ? rawBlanks.map((b, bIdx) => ({
              id: String(b.id || `b${bIdx + 1}`),
              options: Array.isArray(b.options)
                ? b.options.map((x) => String(x))
                : Array.isArray(b.choices)
                ? b.choices.map((x) => String(x))
                : [],
              correct: String(b.correct ?? b.answer ?? ''),
            }))
          : [];
        base.maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : fallbackItemMaxScore;
      }

      // Detect whether this question requires uploading image(s) for question stem or options
      const allPromptLower = `${directions}\n${rawCoreQuestion}\n${effectiveStimuli
        .map((s) => s.body)
        .join('\n')}\n${noteStr}`.toLowerCase();
      const optionTexts = base.options || [];
      const optionsArePicturePlaceholders =
        optionTexts.length > 0 &&
        optionTexts.every((opt) =>
          /^(picture|image|photo|fig(?:ure)?|รูปที่|ภาพที่)\s*\d+$/i.test(String(opt || '').trim())
        );
      const asksToPickPicture =
        /which\s+of\s+the\s+following\s+pictures|ภาพใดต่อไปนี้|รูปใดต่อไปนี้/i.test(allPromptLower);

      const detectedNeedsOptionImages =
        Boolean(item.needsOptionImages) ||
        (base.type === 'mc' && (optionsArePicturePlaceholders || asksToPickPicture));

      const hasChartOrVisualStimulus =
        /look\s+at\s+the\s+pictures?|six\s+pictures|shows\s+six\s+pictures|the\s+chart\s+illustrates|bar\s+chart|pie\s+chart|line\s+graph|following\s+diagram|แผนภูมิต่อไปนี้|กราฟต่อไปนี้|ดูภาพต่อไปนี้|พิจารณารูปภาพ/i.test(
          allPromptLower
        );

      const detectedNeedsQuestionImage =
        Boolean(item.needsQuestionImage) ||
        (!detectedNeedsOptionImages && hasChartOrVisualStimulus);

      if (detectedNeedsOptionImages) {
        base.needsOptionImages = true;
        base.imageRequirementNote =
          String(item.imageRequirementNote || '').trim() ||
          'ข้อนี้ตัวเลือกเป็นรูปภาพ (Picture 1–4) กรุณาอัปโหลดรูปภาพทั้ง 4 ตัวเลือก';
      } else if (detectedNeedsQuestionImage) {
        base.needsQuestionImage = true;
        if (contextGroupKey) {
          base.imageGroupKey = contextGroupKey;
        }
        const isChart = /chart|graph|แผนภูมิ|กราฟ/i.test(allPromptLower);
        base.imageRequirementNote =
          String(item.imageRequirementNote || '').trim() ||
          (isChart
            ? `ข้อนี้ต้องใส่รูปกราฟ/แผนภูมิประกอบโจทย์ (${resolvedContextLabel || 'Chart'})`
            : 'ข้อนี้ต้องใส่รูปภาพประกอบคำถาม (เช่น รูปขั้นตอน (1)–(6) จากข้อสอบต้นฉบับ)');
      }

      questions.push(base);
      subjectCounts[subject] += 1;
      formatCounts[resolvedType] = (formatCounts[resolvedType] || 0) + 1;
    }
  );

  if (truncatedCount > 0 && options.maxQuestions) {
    warnings.unshift(
      `ไฟล์ JSON มีข้อสอบเกินขีดจำกัด ${options.maxQuestions} ข้อ ระบบจึงนำเข้าเฉพาะ ${options.maxQuestions} ข้อแรก (ตัดออก ${truncatedCount} ข้อ)`
    );
  }

  return {
    questions,
    examSets: importedExamSets,
    skippedCount,
    truncatedCount,
    warnings,
    subjectCounts,
    formatCounts,
  };
}

export function buildOnet2568JsonTemplate(sampleQuestions: OnetQuestionData[]): string {
  return JSON.stringify(
    {
      examSetId: 'SET-TEACHER-PRACTICE',
      note: 'แม่แบบไฟล์ JSON สำหรับนำเข้าข้อสอบเอง (สูงสุด 40 ข้อ) รองรับทั้งคำถาม/ตัวเลือกแบบข้อความ และใส่รูปภาพ (questionImage / optionImages) ภายหลังได้',
      questions: sampleQuestions.map((q) => ({
        subject: q.subject,
        examSetId: q.examSetId,
        type: q.type,
        standard: q.standard,
        difficultyTarget: q.difficultyTarget,
        itemNumber: q.itemNumber,
        maxScore: q.maxScore,
        question: q.question,
        ...(q.questionImage ? { questionImage: q.questionImage } : {}),
        ...(q.options ? { options: q.options, correctAnswer: q.correctAnswer ?? 0 } : {}),
        ...(q.optionImages ? { optionImages: q.optionImages } : {}),
        ...(q.numericAnswer !== undefined
          ? { numericAnswer: q.numericAnswer, numericTolerance: q.numericTolerance ?? 0 }
          : {}),
        ...(q.trueFalseItems ? { trueFalseItems: q.trueFalseItems } : {}),
        ...(q.orderItems ? { orderItems: q.orderItems } : {}),
        ...(q.complexOptions ? { complexOptions: q.complexOptions } : {}),
        ...(q.essayParts ? { essayParts: q.essayParts } : {}),
        ...(q.pairs ? { pairs: q.pairs } : {}),
        ...(q.template ? { template: q.template, blanks: q.blanks } : {}),
        explanation: q.explanation,
      })),
    },
    null,
    2
  );
}

export function formatImportSummaryText(res: JsonQuestionParseResult): string {
  const formatParts = Object.entries(res.formatCounts).map(
    ([type, count]) => `${getQuestionTypeLabel(type, true)} ${count}`
  );
  return (
    `ไทย ${res.subjectCounts.thai} • คณิต ${res.subjectCounts.math} • ` +
    `วิทย์ ${res.subjectCounts.sci} • อังกฤษ ${res.subjectCounts.eng}` +
    (formatParts.length > 0 ? ` (${formatParts.join(', ')})` : '')
  );
}
