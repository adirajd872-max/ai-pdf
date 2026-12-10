import pdfParse from 'pdf-parse';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';

export interface ParsedQuestion {
  orderIndex: number;
  subject: string;
  questionText: string;
  imageUrl?: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  isMultiSelect?: boolean;
  marks: number;
  negativeMarks: number;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  explanation?: string | null;
}

export interface AnswerKeyEntry {
  questionNumber: number;
  correctOption: string;
  explanation?: string;
}

const EXTRACTION_PROMPT = `You are an expert exam question parser for JEE/NEET/competitive CBT exams.
Extract all multiple-choice questions from the provided exam text into a JSON array.
Each item MUST have this exact structure:
{
  "orderIndex": number (1-based),
  "subject": string (e.g. "Physics", "Chemistry", "Mathematics", "Biology", or "General"),
  "questionText": string,
  "optionA": string,
  "optionB": string,
  "optionC": string,
  "optionD": string,
  "correctOption": string ("A", "B", "C", "D", or "" if unknown),
  "isMultiSelect": boolean,
  "difficulty": "EASY" | "MEDIUM" | "HARD",
  "explanation": string or null
}
Return ONLY valid JSON array with no markdown fences or extra commentary.`;

export async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  const data = await pdfParse(buffer);
  return data.text || '';
}

export async function parseQuestionsWithAI(
  rawText: string,
  defaultPositiveMarks = 4,
  defaultNegativeMarks = 1
): Promise<{ questions: ParsedQuestion[]; method: 'gemini' | 'openai' | 'heuristic' }> {
  const trimmed = rawText.slice(0, 60000);

  // 1. Try Gemini if configured
  if (process.env.GEMINI_API_KEY) {
    try {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      const result = await model.generateContent(`${EXTRACTION_PROMPT}\n\nEXAM TEXT:\n${trimmed}`);
      const text = result.response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return {
          questions: normalizeQuestions(parsed, defaultPositiveMarks, defaultNegativeMarks),
          method: 'gemini',
        };
      }
    } catch (err) {
      console.warn('Gemini extraction failed, trying fallback:', err);
    }
  }

  // 2. Try OpenAI if configured
  if (process.env.OPENAI_API_KEY) {
    try {
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: EXTRACTION_PROMPT },
          { role: 'user', content: trimmed },
        ],
        temperature: 0.1,
      });
      const content = (completion.choices[0]?.message?.content || '')
        .replace(/```json|```/g, '')
        .trim();
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return {
          questions: normalizeQuestions(parsed, defaultPositiveMarks, defaultNegativeMarks),
          method: 'openai',
        };
      }
    } catch (err) {
      console.warn('OpenAI extraction failed, trying heuristic:', err);
    }
  }

  // 3. Deterministic heuristic parser fallback (works offline without API keys)
  const heuristic = heuristicParseQuestions(rawText, defaultPositiveMarks, defaultNegativeMarks);
  return { questions: heuristic, method: 'heuristic' };
}

function normalizeQuestions(
  items: Partial<ParsedQuestion>[],
  pos: number,
  neg: number
): ParsedQuestion[] {
  return items.map((q, idx) => ({
    orderIndex: q.orderIndex || idx + 1,
    subject: q.subject || 'General',
    questionText: String(q.questionText || '').trim(),
    imageUrl: q.imageUrl || null,
    optionA: String(q.optionA || 'Option A').trim(),
    optionB: String(q.optionB || 'Option B').trim(),
    optionC: String(q.optionC || 'Option C').trim(),
    optionD: String(q.optionD || 'Option D').trim(),
    correctOption: String(q.correctOption || 'A')
      .toUpperCase()
      .replace(/[^A-D,]/g, '') || 'A',
    isMultiSelect: Boolean(q.isMultiSelect),
    marks: typeof q.marks === 'number' ? q.marks : pos,
    negativeMarks: typeof q.negativeMarks === 'number' ? q.negativeMarks : neg,
    difficulty:
      q.difficulty === 'EASY' || q.difficulty === 'HARD' ? q.difficulty : 'MEDIUM',
    explanation: q.explanation || null,
  }));
}

export function heuristicParseQuestions(
  rawText: string,
  pos = 4,
  neg = 1
): ParsedQuestion[] {
  const blocks = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n(?=(?:Q\.?\s*\d+|Question\s*\d+|\d+\s*[.)]))/i)
    .map((b) => b.trim())
    .filter((b) => b.length > 15);

  const results: ParsedQuestion[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const optAMatch = block.match(/(?:^|\n|\s)(?:\(?A\)?[.)]|\bA\.)\s*(.+?)(?=(?:\n|\s)(?:\(?B\)?[.)]|\bB\.))/is);
    const optBMatch = block.match(/(?:^|\n|\s)(?:\(?B\)?[.)]|\bB\.)\s*(.+?)(?=(?:\n|\s)(?:\(?C\)?[.)]|\bC\.))/is);
    const optCMatch = block.match(/(?:^|\n|\s)(?:\(?C\)?[.)]|\bC\.)\s*(.+?)(?=(?:\n|\s)(?:\(?D\)?[.)]|\bD\.))/is);
    const optDMatch = block.match(/(?:^|\n|\s)(?:\(?D\)?[.)]|\bD\.)\s*(.+?)(?=(?:\n\s*(?:Answer|Ans|Correct)\s*[:\-]|$))/is);

    if (!optAMatch || !optBMatch) continue;

    const qTextEnd = optAMatch.index ?? block.length;
    const questionText = block
      .slice(0, qTextEnd)
      .replace(/^(?:Q\.?\s*\d+|Question\s*\d+|\d+)\s*[.):\-]?\s*/i, '')
      .trim();

    const ansMatch = block.match(/(?:Answer|Ans|Correct(?:\s*Option)?)\s*[:\-]\s*\(?([A-D](?:\s*,\s*[A-D])*)\)?/i);

    results.push({
      orderIndex: results.length + 1,
      subject: 'General',
      questionText: questionText || `Question ${results.length + 1}`,
      optionA: optAMatch[1].trim(),
      optionB: optBMatch[1].trim(),
      optionC: optCMatch ? optCMatch[1].trim() : 'Option C',
      optionD: optDMatch ? optDMatch[1].trim() : 'Option D',
      correctOption: ansMatch ? ansMatch[1].toUpperCase().replace(/\s+/g, '') : 'A',
      isMultiSelect: ansMatch ? ansMatch[1].includes(',') : false,
      marks: pos,
      negativeMarks: neg,
      difficulty: 'MEDIUM',
      explanation: null,
    });
  }

  return results;
}

/**
 * Parses an uploaded Answer Key file (PDF, CSV, or XLSX) into questionNumber -> correctOption.
 */
export async function parseAnswerKeyFile(
  buffer: Buffer,
  filename: string
): Promise<AnswerKeyEntry[]> {
  const lower = filename.toLowerCase();
  const entries: AnswerKeyEntry[] = [];

  if (lower.endsWith('.csv')) {
    const csvText = buffer.toString('utf-8');
    const parsed = Papa.parse<Record<string, string>>(csvText, {
      header: true,
      skipEmptyLines: true,
    });
    for (const row of parsed.data) {
      const qNum = Number(row.questionNumber || row.question || row.qno || row['Q.No'] || row['Question'] || Object.values(row)[0]);
      const ans = String(row.correctOption || row.answer || row.ans || row['Answer'] || Object.values(row)[1] || '').toUpperCase().trim();
      if (!Number.isNaN(qNum) && ans) {
        entries.push({
          questionNumber: qNum,
          correctOption: ans.replace(/[^A-D,]/g, ''),
          explanation: row.explanation || undefined,
        });
      }
    }
    return entries;
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const wb = XLSX.read(buffer, { type: 'buffer' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
    for (const row of rows) {
      const vals = Object.values(row);
      const qNum = Number(row.questionNumber ?? row.Question ?? row.QNo ?? vals[0]);
      const ans = String(row.correctOption ?? row.Answer ?? row.Ans ?? vals[1] ?? '')
        .toUpperCase()
        .trim();
      if (!Number.isNaN(qNum) && ans) {
        entries.push({
          questionNumber: qNum,
          correctOption: ans.replace(/[^A-D,]/g, ''),
          explanation: row.Explanation ? String(row.Explanation) : undefined,
        });
      }
    }
    return entries;
  }

  // PDF fallback
  const text = await extractTextFromPdfBuffer(buffer);
  const matches = text.matchAll(/(?:Q\.?\s*)?(\d+)\s*[:\-.)\s]+\(?([A-D](?:\s*,\s*[A-D])*)\)?/gi);
  for (const m of matches) {
    entries.push({
      questionNumber: Number(m[1]),
      correctOption: m[2].toUpperCase().replace(/\s+/g, ''),
    });
  }
  return entries;
}

/**
 * Parses a bulk CSV of questions directly into ParsedQuestion[].
 */
export function parseBulkQuestionsCsv(
  csvText: string,
  defaultPos = 4,
  defaultNeg = 1
): ParsedQuestion[] {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  return parsed.data
    .filter((r) => r.questionText || r.question)
    .map((r, idx) => ({
      orderIndex: idx + 1,
      subject: (r.subject || 'General').trim(),
      questionText: (r.questionText || r.question || '').trim(),
      imageUrl: r.imageUrl || null,
      optionA: (r.optionA || r.a || 'Option A').trim(),
      optionB: (r.optionB || r.b || 'Option B').trim(),
      optionC: (r.optionC || r.c || 'Option C').trim(),
      optionD: (r.optionD || r.d || 'Option D').trim(),
      correctOption: (r.correctOption || r.answer || 'A').toUpperCase().replace(/[^A-D,]/g, '') || 'A',
      isMultiSelect: (r.correctOption || r.answer || '').includes(','),
      marks: Number(r.marks) || defaultPos,
      negativeMarks: Number(r.negativeMarks) || defaultNeg,
      difficulty:
        r.difficulty?.toUpperCase() === 'EASY'
          ? 'EASY'
          : r.difficulty?.toUpperCase() === 'HARD'
          ? 'HARD'
          : 'MEDIUM',
      explanation: r.explanation || null,
    }));
}
