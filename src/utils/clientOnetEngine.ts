import {
  buildMissingOnetQuestionsForYear,
  createStarterQuestionForFormat,
  getNietsSourcesByYear,
  getOnetOfficialSpecForYear,
  ONET_66_68_OFFICIAL_CONTENT,
  PRACTICE_EXAM_QUESTION_COUNT,
  type OnetQuestionType,
} from './onet2568Spec';

export interface ClientMcQuestion {
  subject: string;
  standard: string;
  difficultyTarget: string;
  sourceLabel?: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export interface ClientStudioQuestion {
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

export interface CuratedExamJsonItem extends ClientMcQuestion {
  category: 'real_onet' | 'pre_onet';
  year: string;
  keywords: string[];
}

const SUBJECT_NAMES: Record<string, string> = {
  math: 'คณิตศาสตร์',
  sci: 'วิทยาศาสตร์',
  thai: 'ภาษาไทย',
  eng: 'ภาษาอังกฤษ',
};

export function getApiUrl(endpoint: string): string {
  const configuredBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
  if (configuredBase) {
    return `${configuredBase}${endpoint}`;
  }
  return endpoint;
}

export function isStaticGitHubPagesHost(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.location.hostname.endsWith('github.io') &&
    !(import.meta.env.VITE_API_BASE_URL || '').trim()
  );
}

export async function safeFetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      throw new Error(
        `ไม่สามารถเชื่อมต่อข้อมูลได้ (HTTP ${res.status} — ได้รับ ${contentType || 'HTML/Unknown'} แทน JSON) หากใช้งานบน GitHub Pages กรุณาใช้ "โหมดฟรี 100%" หรือตั้งค่า VITE_API_BASE_URL ชี้ไปยัง Backend Server (เช่น Render, Railway, Cloud Run)`
      );
    }
    throw new Error(
      `รูปแบบการตอบกลับไม่ถูกต้อง: คาดหวัง JSON แต่ได้รับ ${contentType || 'HTML'} (HTTP ${res.status})`
    );
  }

  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `เกิดข้อผิดพลาดจากเซิร์ฟเวอร์ (HTTP ${res.status})`);
  }
  return data;
}

export function filterAndAnalyzeExams(
  bank: CuratedExamJsonItem[],
  params: {
    subject: string;
    examCategory?: 'all' | 'real_onet' | 'pre_onet';
    year: string;
    topic: string;
    count: number;
  }
): {
  analysisSummary: string;
  blueprintTrends: string[];
  sources: Array<{ title: string; uri: string }>;
  questions: ClientStudioQuestion[];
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

  const normalizedBank: Array<CuratedExamJsonItem & Partial<ClientStudioQuestion>> = bank
    .filter((b) => {
      const yr = String(b.year);
      if (effectiveCategory === 'real_onet') {
        return b.category === 'real_onet' && ['2566', '2567', '2568'].includes(yr);
      }
      if (effectiveCategory === 'pre_onet') {
        return b.category === 'pre_onet' && yr === '2569';
      }
      return (
        (b.category === 'real_onet' && ['2566', '2567', '2568'].includes(yr)) ||
        (b.category === 'pre_onet' && yr === '2569')
      );
    })
    .map((b) => ({
      ...b,
      type: 'mc',
    }));

  // Include authentic official formats for 2568, 2567, and Pre O-NET 2569
  const allCandidateEnrich: Array<{
    year: '2569' | '2568' | '2567';
    setId: string;
    category: 'real_onet' | 'pre_onet';
  }> = [
    { year: '2569', setId: 'SET-PRE-2569', category: 'pre_onet' },
    { year: '2568', setId: 'SET-REAL-2568', category: 'real_onet' },
    { year: '2567', setId: 'SET-REAL-2567', category: 'real_onet' },
  ];

  const targetYearsToEnrich = allCandidateEnrich.filter((entry) => {
    if (effectiveCategory !== 'all' && entry.category !== effectiveCategory) return false;
    if (effectiveYear === '2566-2569') return true;
    return entry.year === effectiveYear;
  });

  for (const { year: yr, setId, category } of targetYearsToEnrich) {
    const pdfRef = getNietsSourcesByYear(yr === '2567' ? '2567' : '2568', params.subject)[0];
    const officialPool = buildMissingOnetQuestionsForYear([], setId, yr, [
      params.subject as 'thai' | 'math' | 'sci' | 'eng',
    ]).sort((a, b) => (a.type !== 'mc' ? 0 : 1) - (b.type !== 'mc' ? 0 : 1));

    officialPool.forEach((oq) => {
      if (!normalizedBank.some((b) => b.question === oq.question && b.year === yr)) {
        normalizedBank.push({
          subject: oq.subject,
          category,
          year: yr,
          sourceLabel:
            yr === '2569'
              ? `แนวข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน 66–68)`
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
        } as CuratedExamJsonItem & ClientStudioQuestion);
      }
    });
  }

  let matched = normalizedBank.filter((item) => {
    if (item.subject !== params.subject) return false;
    if (effectiveYear !== '2566-2569' && item.year !== effectiveYear) return false;
    return true;
  });

  if (topicClean) {
    const topicFiltered = matched.filter(
      (item) =>
        item.question.toLowerCase().includes(topicClean) ||
        item.standard.toLowerCase().includes(topicClean) ||
        (Array.isArray(item.keywords) &&
          item.keywords.some((k) => k.toLowerCase().includes(topicClean)))
    );
    if (topicFiltered.length > 0) {
      matched = topicFiltered;
    }
  }

  if (matched.length < params.count) {
    const fallbackSameSubject = normalizedBank.filter(
      (item) => item.subject === params.subject && !matched.includes(item)
    );
    matched = [...matched, ...fallbackSameSubject];
  }

  const selected: ClientStudioQuestion[] = matched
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
  const nietsSources = getNietsSourcesByYear(
    effectiveYear === '2566-2569' || effectiveYear === '2569' ? 'all' : specYear,
    params.subject
  );
  const primaryNiets = nietsSources[0];

  const yearDesc =
    effectiveYear === '2566-2569'
      ? 'ข้อสอบจริง O-NET ปี 2566–2568 และแนว Pre O-NET ปี 2569'
      : effectiveYear === '2569'
      ? 'แนวข้อสอบ Pre O-NET ปีการศึกษา 2569 (อ้างอิงมาตรฐาน O-NET 66–68)'
      : `ข้อสอบจริง O-NET สทศ. ปีการศึกษา ${effectiveYear}`;

  const analysisSummary =
    `การวิเคราะห์คลังข้อสอบ O-NET ม.3 วิชา${subjectLabel} (${yearDesc}) อ้างอิงมาตรฐาน/ตัวชี้วัดจากเอกสาร สทศ. (${primaryNiets?.fileName || 'สทศ.'}) ` +
    `พบข้อสอบตรงเงื่อนไข ${selected.length} ข้อ${params.topic ? ` โดยเน้นหัวข้อ "${params.topic}"` : ''} ` +
    `โครงสร้าง${effectiveYear === '2569' ? ' Pre O-NET 2569' : `ปี ${specYear}`} วิชา${subjectLabel}: ${officialSpec ? officialSpec.summaryText : ''} ` +
    `ตัวชี้วัดหลักที่ออกสอบคือ ${topStandards.slice(0, 2).join(' และ ')} สามารถเปิดดูต้นฉบับ PDF ของ สทศ. ปี 67–68 ด้านขวามือได้ทันที`;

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
    ...nietsSources.map((s) => ({
      title: s.title,
      uri: s.uri,
    })),
    {
      title: 'คลังข้อสอบ O-NET ม.3 อย่างเป็นทางการ (สทศ. NIETS)',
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

function genMathMc(standard: string, difficulty: string, topicHint: string): ClientStudioQuestion {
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

function genSciMc(standard: string, difficulty: string, topicHint: string): ClientStudioQuestion {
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

  const picked = pickRandom([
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

function genThaiOrEngMc(
  subject: 'thai' | 'eng',
  standard: string,
  difficulty: string,
  topicHint: string,
  index: number
): ClientStudioQuestion {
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
  const chosen = (matching.length > 0 ? matching : pool)[index % (matching.length > 0 ? matching.length : pool.length)];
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

function genDndQuestion(subject: string, standard: string, difficulty: string, index: number): ClientStudioQuestion {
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
        exp: 'โครงสร้างประโยคหลัก 4 รูปแบบที่ออกสอบใน O-NET ภาษาอังกฤษ ม.3 ปี 66–68',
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

function genDropdownQuestion(subject: string, standard: string, difficulty: string, index: number): ClientStudioQuestion {
  const presets: Record<string, Array<{ q: string; template: string; blanks: Array<{ id: string; options: string[]; correct: string }>; exp: string }>> = {
    math: [
      {
        q: 'เลือกค่าที่ถูกต้องเติมลงในช่องว่างเพื่อหาปริมาตรทรงกระบอกรัศมี 7 ซม. สูง 10 ซม. (π ≈ 22/7)',
        template: 'สูตรปริมาตรทรงกระบอกคือ [blank1] เมื่อแทนค่าจะได้ปริมาตรเท่ากับ [blank2] ลูกบาศก์เซนติเมตร',
        blanks: [
          { id: 'blank1', options: ['πr²h', '(1/3)πr²h', '2πrh'], correct: 'πr²h' },
          { id: 'blank2', options: ['440', '1,540', '513'], correct: '1,540' },
        ],
        exp: 'ปริมาตรทรงกระบอก = (22/7) × 7 × 7 × 10 = 1,540 ลบ.ซม. (ต่างจากกรวยที่มี 1/3)',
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
        exp: 'If-Clause Type 1 ใช้ studies กับประธานเอกพจน์ Malee และผลสอบ "ถูกประกาศ" ใช้ Future Passive (will be announced)',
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

// โหมด 1: สร้างข้อสอบโหมด "ข้อสอบจริง & Pre O-NET 69" — ยึดจำนวนข้อและรูปแบบตามข้อสอบจริงของแต่ละปีเท่านั้น
export function generateRealYearExamSetClient(params: {
  subject: 'thai' | 'math' | 'sci' | 'eng';
  year: '2569' | '2568' | '2567' | '2566';
  difficulty?: string;
}): {
  note: string;
  sourcePdf?: { title: string; uri: string };
  questions: ClientStudioQuestion[];
} {
  const subjectLabel = SUBJECT_NAMES[params.subject] || 'คณิตศาสตร์';
  const spec = getOnetOfficialSpecForYear(params.year, params.subject);
  const targetSetId = params.year === '2569' ? 'SET-PRE-2569' : `SET-REAL-${params.year}`;
  const pdfRef = getNietsSourcesByYear(params.year === '2567' ? '2567' : '2568', params.subject)[0];
  const rawList = buildMissingOnetQuestionsForYear(
    [],
    targetSetId,
    params.year,
    [params.subject]
  );

  const questions: ClientStudioQuestion[] = rawList.map((q) => ({
    subject: q.subject,
    type: q.type as OnetQuestionType,
    standard: q.standard,
    difficultyTarget: params.difficulty || q.difficultyTarget || 'ปานกลาง',
    sourceLabel:
      params.year === '2569'
        ? 'ข้อสอบ Pre O-NET ปี 2569 (อ้างอิงมาตรฐาน O-NET 66–68)'
        : `ข้อสอบจริง O-NET ${params.year} (${pdfRef?.fileName || 'สทศ.'})`,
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

  const yearDisplay =
    params.year === '2569'
      ? 'Pre O-NET ปีการศึกษา 2569 (อ้างอิงมาตรฐาน 66–68)'
      : `ข้อสอบจริง O-NET ปีการศึกษา ${params.year}`;

  return {
    note: `สร้างชุด${yearDisplay} วิชา${subjectLabel} ครบ ${questions.length} ข้อตามจำนวนข้อและรูปแบบจริง (${spec?.summaryText || ''})`,
    sourcePdf: pdfRef ? { title: pdfRef.title, uri: pdfRef.uri } : undefined,
    questions,
  };
}

// โหมด 2: ครูเลือกสร้างข้อสอบเอง (ไม่ใช่ข้อสอบ O-NET จริง) — ตั้งค่าชุดละ 20 ข้อสำหรับโหมดฝึกฝนนักเรียน
export function generateCustomOnet66to68Client(params: {
  subject: string;
  standard: string;
  questionType: OnetQuestionType | 'mixed_practice';
  difficulty: string;
  count?: number;
  topicHint: string;
  referenceYear?: string;
}): {
  blueprintNote: string;
  questions: ClientStudioQuestion[];
} {
  const subjectLabel = SUBJECT_NAMES[params.subject] || 'คณิตศาสตร์';
  const normSub = (
    params.subject === 'sci' || params.subject === 'thai' || params.subject === 'eng'
      ? params.subject
      : 'math'
  ) as 'thai' | 'math' | 'sci' | 'eng';

  const allowedContent = ONET_66_68_OFFICIAL_CONTENT[normSub];
  const matchedTopic =
    allowedContent.find((c) => c.standard === params.standard) || allowedContent[0];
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
  const targetCount = PRACTICE_EXAM_QUESTION_COUNT;

  const questions: ClientStudioQuestion[] = [];

  for (let i = 0; i < targetCount; i++) {
    let slotType: OnetQuestionType;
    if (params.questionType === 'mixed_practice') {
      slotType = i < 14 ? 'mc' : i < 17 ? 'dnd' : 'dropdown';
    } else {
      slotType = params.questionType;
    }

    // Rotate standards on mixed_practice after the selected standard for rich variety across 20 items
    const slotStandard =
      params.questionType === 'mixed_practice' && i >= 6
        ? allowedContent[i % allowedContent.length].standard
        : safeStandard;

    let qItem: ClientStudioQuestion;
    if (slotType === 'dnd') {
      qItem = genDndQuestion(normSub, slotStandard, params.difficulty, i);
    } else if (slotType === 'dropdown') {
      qItem = genDropdownQuestion(normSub, slotStandard, params.difficulty, i);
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
        difficultyTarget: params.difficulty,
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
      qItem = genMathMc(slotStandard, params.difficulty, params.topicHint);
    } else if (normSub === 'sci') {
      qItem = genSciMc(slotStandard, params.difficulty, params.topicHint);
    } else {
      qItem = genThaiOrEngMc(
        normSub === 'eng' ? 'eng' : 'thai',
        slotStandard,
        params.difficulty,
        params.topicHint,
        i
      );
    }

    questions.push({
      ...qItem,
      sourceLabel:
        refYear === '2569'
          ? 'ชุดฝึกฝน 20 ข้อ (ครูสร้างอ้างอิงมาตรฐาน 66–68 / Pre 69)'
          : `ชุดฝึกฝน 20 ข้อ (ครูสร้างจากมาตรฐาน O-NET ปี ${refYear})`,
    });
  }

  const blueprintNote =
    `สร้างข้อสอบชุดฝึกฝนโดยครูจำนวน ${questions.length} ข้อ (ตั้งค่าชุดละ 20 ข้อ • สำหรับโหมดฝึกฝน 40 นาที) ` +
    `อ้างอิงมาตรฐาน O-NET ปี 2566–2568 และ Pre O-NET 2569 (${refYear}) วิชา${subjectLabel} ` +
    `หัวข้อ "${effectiveHint}" (ระดับความยาก "${params.difficulty}")`;

  return {
    blueprintNote,
    questions,
  };
}
