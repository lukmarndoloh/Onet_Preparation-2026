import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  freeExtractPdfQuestions,
  freeGenerateBlueprintQuestions,
  freeSearchOnetExams,
} from './server/freeOnetEngine.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB

const SUBJECT_NAMES: Record<string, string> = {
  math: 'คณิตศาสตร์',
  sci: 'วิทยาศาสตร์',
  thai: 'ภาษาไทย',
  eng: 'ภาษาอังกฤษ',
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('ไม่พบ GEMINI_API_KEY ในระบบ กรุณาตั้งค่าใน Settings > Secrets');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  if (raw.includes('free tier is not available') || raw.includes('PERMISSION_DENIED')) {
    return 'โปรเจกต์ Google Cloud ปัจจุบันไม่รองรับ Gemini API แบบฟรี (403 PERMISSION_DENIED) กรุณาใช้ "โหมดฟรี 100%" ด้านบน หรือเปิดใช้งาน Billing / ใช้บัญชีที่รองรับใน Settings';
  }
  return raw;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '25mb' }));

  app.use('/api', (req: Request, res: Response, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // 1. Analyze uploaded O-NET / Pre O-NET Exam PDF and extract structured questions
  app.post('/api/analyze-pdf', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        fileName?: unknown;
        mimeType?: unknown;
        base64Data?: unknown;
        mode?: unknown;
      };

      const fileName = typeof body.fileName === 'string' ? body.fileName.slice(0, 200) : 'exam.pdf';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const base64Data = typeof body.base64Data === 'string' ? body.base64Data.trim() : '';
      const mode = body.mode === 'ai' ? 'ai' : 'free';

      if (mimeType !== 'application/pdf') {
        res.status(400).json({ error: 'รองรับเฉพาะไฟล์ PDF (application/pdf) เท่านั้น' });
        return;
      }

      if (!base64Data || !/^[A-Za-z0-9+/=]+$/.test(base64Data)) {
        res.status(400).json({ error: 'ข้อมูลไฟล์ PDF ไม่ถูกต้องหรือเสียหาย' });
        return;
      }

      const decoded = Buffer.from(base64Data, 'base64');
      if (decoded.byteLength === 0 || decoded.byteLength > MAX_PDF_BYTES) {
        res.status(400).json({ error: 'ขนาดไฟล์ PDF ต้องอยู่ระหว่าง 1 ไบต์ ถึง 15 MB' });
        return;
      }

      if (decoded.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({ error: 'ไฟล์ที่อัปโหลดไม่ใช่ไฟล์ PDF ที่ถูกต้อง' });
        return;
      }

      if (mode === 'free') {
        const freeResult = await freeExtractPdfQuestions(decoded, fileName);
        res.json(freeResult);
        return;
      }

      const ai = getAiClient();

      const pdfPart = {
        inlineData: {
          mimeType: 'application/pdf',
          data: base64Data,
        },
      };

      const qPrompt = `คุณคือผู้เชี่ยวชาญการออกข้อสอบ O-NET ชั้น ม.3
จงอ่านและสกัดข้อสอบปรนัย (4 ตัวเลือก) จากไฟล์ PDF (${fileName}) พร้อมวิเคราะห์ภาพรวมความสอดคล้องกับ O-NET Test Blueprint
ข้อกำหนด:
1. subject ต้องเป็น "math", "sci", "thai", หรือ "eng" เท่านั้น
2. standard ระบุรหัสมาตรฐานตัวชี้วัด O-NET ที่สอดคล้อง (เช่น "ค 1.1 ม.3/1", "ว 2.3 ม.3/8")
3. options ต้องมีครบ 4 ตัวเลือกเสมอ
4. correctAnswer เป็น index ของคำตอบที่ถูก (0, 1, 2, หรือ 3)
5. explanation อธิบายเหตุผลเฉลยสั้นๆ เป็นภาษาไทย
6. summary สรุปการวิเคราะห์เนื้อหา ตัวชี้วัดที่พบ และระดับความยากง่ายของชุดข้อสอบนี้`;

      const qResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: [pdfPart, { text: qPrompt }] },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    subject: { type: Type.STRING },
                    standard: { type: Type.STRING },
                    difficultyTarget: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctAnswer: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['subject', 'standard', 'question', 'options', 'correctAnswer', 'explanation'],
                },
              },
            },
            required: ['summary', 'questions'],
          },
        },
      });

      const qRawText = (qResponse.text ?? '{}').trim();
      const qParsed = JSON.parse(qRawText) as {
        summary?: string;
        questions?: Array<{
          subject?: string;
          standard?: string;
          difficultyTarget?: string;
          question?: string;
          options?: string[];
          correctAnswer?: number;
          explanation?: string;
        }>;
      };

      const validSubjects = new Set(['math', 'sci', 'thai', 'eng']);
      const normalizedQuestions = (qParsed.questions ?? [])
        .map((item) => {
          const opts = Array.isArray(item.options) ? item.options.slice(0, 4).map(String) : [];
          while (opts.length < 4) opts.push(`ตัวเลือก ${opts.length + 1}`);
          const corr =
            typeof item.correctAnswer === 'number' && item.correctAnswer >= 0 && item.correctAnswer <= 3
              ? item.correctAnswer
              : 0;
          return {
            subject: validSubjects.has(String(item.subject)) ? String(item.subject) : 'math',
            standard: String(item.standard || 'มาตรฐาน O-NET ม.3').trim(),
            difficultyTarget: String(item.difficultyTarget || 'ปานกลาง').trim(),
            question: String(item.question || '').trim(),
            options: opts,
            correctAnswer: corr,
            explanation: String(item.explanation || 'เฉลยตามหลักสูตรแกนกลาง').trim(),
          };
        })
        .filter((q) => q.question.length > 0);

      res.json({
        summary: qParsed.summary || 'สกัดและวิเคราะห์ข้อสอบจากไฟล์ PDF เรียบร้อยแล้ว',
        questions: normalizedQuestions,
      });
    } catch (err) {
      res.status(500).json({ error: formatApiErrorMessage(err, 'เกิดข้อผิดพลาดในการวิเคราะห์ไฟล์ PDF') });
    }
  });

  // 2. Search & Analyze O-NET / Pre O-NET Exams (2566-2568 & Pre O-NET 2569) using Google Search Grounding
  app.post('/api/search-onet-exams', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        subject?: unknown;
        examCategory?: unknown;
        year?: unknown;
        topic?: unknown;
        count?: unknown;
        mode?: unknown;
      };

      const subject = typeof body.subject === 'string' && SUBJECT_NAMES[body.subject] ? body.subject : 'math';
      const subjectLabel = SUBJECT_NAMES[subject];
      const examCategory =
        body.examCategory === 'real_onet' || body.examCategory === 'pre_onet' ? body.examCategory : 'all';
      const year = typeof body.year === 'string' ? body.year.trim().slice(0, 20) : '2566-2569';
      const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 200) : '';
      const count = typeof body.count === 'number' ? Math.min(8, Math.max(2, Math.round(body.count))) : 4;
      const mode = body.mode === 'ai' ? 'ai' : 'free';

      if (mode === 'free') {
        const freeResult = freeSearchOnetExams({
          subject,
          examCategory,
          year,
          topic,
          count,
        });
        res.json(freeResult);
        return;
      }

      const categoryLabel =
        examCategory === 'real_onet'
          ? 'ข้อสอบจริง O-NET สทศ.'
          : examCategory === 'pre_onet'
          ? 'ข้อสอบ Pre O-NET'
          : 'ข้อสอบจริง O-NET สทศ. และ Pre O-NET';

      const yearLabel =
        year === '2566-2569'
          ? 'ปีการศึกษา 2566, 2567, 2568 และ Pre O-NET ปี 2569'
          : year === '2569'
          ? 'Pre O-NET ปีการศึกษา 2569 และแนวข้อสอบ Test Blueprint ปี 2569'
          : `ปีการศึกษา ${year}`;

      const ai = getAiClient();

      // Step 1: Google Search Grounding to gather authentic exam questions, trends, and NIETS Test Blueprint info
      const searchPrompt = `ค้นหาข้อมูลจากเว็บไซต์ทางการ (สทศ. NIETS, สพฐ., คลังข้อสอบครูและโรงเรียน) เกี่ยวกับ ${categoryLabel} ระดับชั้น ม.3 วิชา${subjectLabel} ช่วง${yearLabel}${topic ? ` เน้นหัวข้อ "${topic}"` : ''}
กรุณาสรุปเป็นภาษาไทยให้ครบถ้วน:
1. ภาพรวมแนวโน้มการออกข้อสอบ และโครงสร้าง Test Blueprint ม.3 วิชา${subjectLabel} ปี 2566-2569
2. ตัวอย่างข้อสอบจริง / Pre O-NET ที่ค้นพบหรือสอดคล้องกับโครงสร้างข้อสอบ จำนวน ${count} ข้อ พร้อมตัวเลือก 4 ข้อ เฉลย คำอธิบาย และรหัสตัวชี้วัด`;

      const groundedResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: searchPrompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const groundedText = (groundedResponse.text ?? '').trim();
      const rawChunks = groundedResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();
      for (const chunk of rawChunks) {
        const uri = chunk?.web?.uri;
        const title = chunk?.web?.title;
        if (typeof uri === 'string' && uri.startsWith('http') && !seenUris.has(uri)) {
          seenUris.add(uri);
          sources.push({
            title: typeof title === 'string' && title.trim() ? title.trim() : uri,
            uri,
          });
        }
      }

      // Step 2: Structure extracted analysis and exam questions into strict JSON
      const structurePrompt = `จากข้อมูลผลการค้นหาและวิเคราะห์ข้อสอบ O-NET ม.3 วิชา${subjectLabel} (${yearLabel}) ด้านล่างนี้:
---
${groundedText}
---
จงแปลงข้อมูลข้างต้นเป็น JSON ที่มี:
1. analysisSummary: บทวิเคราะห์แนวข้อสอบ ความถี่ของตัวชี้วัด จุดเน้นสำคัญสำหรับปี 2566-2569 และคำแนะนำสำหรับครู (3-5 ประโยค)
2. blueprintTrends: รายการตัวชี้วัดหรือแนวโน้มสำคัญที่พบ 3-5 ข้อ
3. questions: ข้อสอบปรนัย 4 ตัวเลือก จำนวน ${count} ข้อ ที่ตรงตามเนื้อหาและมาตรฐานตัวชี้วัด O-NET ม.3 วิชา${subjectLabel} โดยระบุปี/ประเภทอ้างอิงใน sourceLabel เช่น "O-NET 2567" หรือ "Pre O-NET 2569"`;

      const structuredResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: structurePrompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              analysisSummary: { type: Type.STRING },
              blueprintTrends: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    standard: { type: Type.STRING },
                    difficultyTarget: { type: Type.STRING },
                    sourceLabel: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctAnswer: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['standard', 'question', 'options', 'correctAnswer', 'explanation'],
                },
              },
            },
            required: ['analysisSummary', 'blueprintTrends', 'questions'],
          },
        },
      });

      const structuredText = (structuredResponse.text ?? '{}').trim();
      const parsed = JSON.parse(structuredText) as {
        analysisSummary?: string;
        blueprintTrends?: string[];
        questions?: Array<{
          standard?: string;
          difficultyTarget?: string;
          sourceLabel?: string;
          question?: string;
          options?: string[];
          correctAnswer?: number;
          explanation?: string;
        }>;
      };

      const questions = (parsed.questions ?? [])
        .map((q) => {
          const opts = Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [];
          while (opts.length < 4) opts.push(`ตัวเลือก ${opts.length + 1}`);
          const corr =
            typeof q.correctAnswer === 'number' && q.correctAnswer >= 0 && q.correctAnswer <= 3
              ? q.correctAnswer
              : 0;
          return {
            subject,
            standard: String(q.standard || 'มาตรฐาน O-NET ม.3').trim(),
            difficultyTarget: String(q.difficultyTarget || 'ปานกลาง').trim(),
            sourceLabel: String(q.sourceLabel || yearLabel).trim(),
            question: String(q.question || '').trim(),
            options: opts,
            correctAnswer: corr,
            explanation: String(q.explanation || '').trim(),
          };
        })
        .filter((q) => q.question.length > 0);

      res.json({
        analysisSummary: parsed.analysisSummary || groundedText,
        blueprintTrends: Array.isArray(parsed.blueprintTrends) ? parsed.blueprintTrends : [],
        sources,
        questions,
      });
    } catch (err) {
      res.status(500).json({ error: formatApiErrorMessage(err, 'เกิดข้อผิดพลาดในการค้นหาและวิเคราะห์ข้อสอบ') });
    }
  });

  // 3. Generate new exam questions strictly aligned with O-NET Test Blueprint 2569
  app.post('/api/generate-blueprint-questions', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        subject?: unknown;
        standard?: unknown;
        questionType?: unknown;
        difficulty?: unknown;
        count?: unknown;
        topicHint?: unknown;
        mode?: unknown;
      };

      const subject = typeof body.subject === 'string' && SUBJECT_NAMES[body.subject] ? body.subject : 'math';
      const subjectLabel = SUBJECT_NAMES[subject];
      const standard = typeof body.standard === 'string' && body.standard.trim()
        ? body.standard.trim().slice(0, 200)
        : 'ตามโครงสร้าง O-NET Test Blueprint ปี 2569';
      const questionType =
        body.questionType === 'dnd' || body.questionType === 'dropdown' ? body.questionType : 'mc';
      const difficulty =
        body.difficulty === 'ง่าย' || body.difficulty === 'ยาก' ? body.difficulty : 'ปานกลาง';
      const count = typeof body.count === 'number' ? Math.min(10, Math.max(1, Math.round(body.count))) : 4;
      const topicHint = typeof body.topicHint === 'string' ? body.topicHint.trim().slice(0, 200) : '';
      const mode = body.mode === 'ai' ? 'ai' : 'free';

      if (mode === 'free') {
        const freeResult = freeGenerateBlueprintQuestions({
          subject,
          standard,
          questionType,
          difficulty,
          count,
          topicHint,
        });
        res.json(freeResult);
        return;
      }

      const ai = getAiClient();

      const typeInstruction =
        questionType === 'mc'
          ? 'สร้างเป็นข้อสอบปรนัย 4 ตัวเลือก (type = "mc") โดยระบุ options 4 ข้อ และ correctAnswer เป็นตัวเลข 0-3'
          : questionType === 'dnd'
          ? 'สร้างเป็นข้อสอบลากวางจับคู่ 4 คู่ (type = "dnd") โดยระบุ pairs ที่มี id ("p1".."p4"), left และ right ที่จับคู่กันถูกต้อง'
          : 'สร้างเป็นข้อสอบเลือกเติมคำในช่องว่าง (type = "dropdown") โดยระบุ template ที่มี [blank1] และ [blank2] และระบุ blanks ที่แต่ละ blank มี options 3 ตัวเลือก และ correct เป็นคำตอบที่ถูกต้อง';

      const prompt = `คุณคือผู้ออกข้อสอบระดับชาติ O-NET ชั้นมัธยมศึกษาปีที่ 3 (สทศ.)
จงสร้างข้อสอบใหม่จำนวน ${count} ข้อ ที่อ้างอิงโครงสร้าง **O-NET Test Blueprint ปีการศึกษา 2569**
- กลุ่มสาระ/วิชา: ${subjectLabel} (${subject})
- มาตรฐานและตัวชี้วัดเป้าหมาย: ${standard}
- ระดับความยาก: ${difficulty}
${topicHint ? `- ประเด็น/บริบทที่ต้องการเน้น: ${topicHint}\n` : ''}- รูปแบบข้อสอบ: ${typeInstruction}

ข้อกำหนดคุณภาพข้อสอบ (Test Blueprint 2569):
1. เน้นสมรรถนะการคิดวิเคราะห์ การตีความ และประยุกต์ใช้ในสถานการณ์จริงตามแนวทาง สทศ. ปี 2569
2. ตัวลวง (Distractors) ต้องสมเหตุสมผลและสะท้อนจุดที่นักเรียนมักเข้าใจผิด
3. คำอธิบายเฉลย (explanation) ต้องอธิบายขั้นตอนคิดอย่างชัดเจนพร้อมชี้จุดระวัง
4. ส่งกลับในรูปแบบ JSON ตาม Schema เท่านั้น`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              blueprintNote: {
                type: Type.STRING,
                description: 'คำอธิบายความสอดคล้องของชุดข้อสอบกับ O-NET Test Blueprint ปี 2569',
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    standard: { type: Type.STRING },
                    difficultyTarget: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctAnswer: { type: Type.INTEGER },
                    pairs: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          left: { type: Type.STRING },
                          right: { type: Type.STRING },
                        },
                      },
                    },
                    template: { type: Type.STRING },
                    blanks: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          options: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                          },
                          correct: { type: Type.STRING },
                        },
                      },
                    },
                    explanation: { type: Type.STRING },
                  },
                  required: ['standard', 'question', 'explanation'],
                },
              },
            },
            required: ['blueprintNote', 'questions'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        blueprintNote?: string;
        questions?: Array<{
          standard?: string;
          difficultyTarget?: string;
          question?: string;
          options?: string[];
          correctAnswer?: number;
          pairs?: Array<{ id?: string; left?: string; right?: string }>;
          template?: string;
          blanks?: Array<{ id?: string; options?: string[]; correct?: string }>;
          explanation?: string;
        }>;
      };

      const normalized = (parsed.questions ?? [])
        .map((q) => {
          const base = {
            subject,
            type: questionType,
            standard: String(q.standard || standard).trim(),
            difficultyTarget: difficulty,
            question: String(q.question || '').trim(),
            explanation: String(q.explanation || '').trim(),
          };
          if (questionType === 'mc') {
            const opts = Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [];
            while (opts.length < 4) opts.push(`ตัวเลือก ${opts.length + 1}`);
            const corr =
              typeof q.correctAnswer === 'number' && q.correctAnswer >= 0 && q.correctAnswer <= 3
                ? q.correctAnswer
                : 0;
            return { ...base, options: opts, correctAnswer: corr };
          }
          if (questionType === 'dnd') {
            const pairs = (Array.isArray(q.pairs) ? q.pairs : []).slice(0, 4).map((p, i) => ({
              id: p.id || `p${i + 1}`,
              left: String(p.left || `หัวข้อ ${i + 1}`),
              right: String(p.right || `คำตอบ ${i + 1}`),
            }));
            return { ...base, pairs };
          }
          const blanks = (Array.isArray(q.blanks) ? q.blanks : []).map((b, i) => {
            const opts = Array.isArray(b.options) && b.options.length > 0 ? b.options.map(String) : ['ก', 'ข', 'ค'];
            const correct = b.correct && opts.includes(String(b.correct)) ? String(b.correct) : opts[0];
            return {
              id: b.id || `blank${i + 1}`,
              options: opts,
              correct,
            };
          });
          return {
            ...base,
            template: String(q.template || 'เติมคำในช่องว่าง [blank1] และ [blank2]'),
            blanks,
          };
        })
        .filter((q) => q.question.length > 0);

      res.json({
        blueprintNote: parsed.blueprintNote || `สร้างข้อสอบตามโครงสร้าง O-NET Test Blueprint ปี 2569 (${standard})`,
        questions: normalized,
      });
    } catch (err) {
      res.status(500).json({ error: formatApiErrorMessage(err, 'เกิดข้อผิดพลาดในการสร้างข้อสอบ Blueprint 2569') });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/Onet_Preparation-2026', express.static(distDir));
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
