/**
 * Turns free-form pasted quiz text into questions the game can run.
 *
 * The host pastes text in roughly this shape (one blank line between questions):
 *
 *   Question 1. <question, one or more lines in any language>
 *   A. first option
 *   B. second option
 *   Answer: B
 *
 * Everything is tolerant: "Q1)", "1.", "Ans - b", "(C)", "Answer. Ak darwaza"
 * (answer given as text instead of a letter) and True/False blocks all work.
 * Per-question time is set with a "Time: 20" line, otherwise the default is used.
 */

export interface ParsedQuestion {
  question_text: string;
  options: string[];
  correct_answer_index: number;
  time_limit: number;
}

export interface ParseIssue {
  /** Position of the question in the paste, 1-based. 0 for paste-wide issues. */
  number: number;
  /** How the question is identified in messages, e.g. `Question 3`. */
  label: string;
  message: string;
}

export interface ParseResult {
  /** Picked up from a leading "Title: ..." line, if present. */
  title?: string;
  /** Questions that are ready to play, in paste order. */
  questions: ParsedQuestion[];
  /** Blocks that could not be used. They are left out of `questions`. */
  errors: ParseIssue[];
  /** Questions that are usable but look suspicious. */
  warnings: ParseIssue[];
}

export const MIN_OPTIONS = 2;
/** The board shows four colours/shapes, so four is the hard ceiling. */
export const MAX_OPTIONS = 4;
export const DEFAULT_TIME_LIMIT = 15;
export const MIN_TIME_LIMIT = 5;
export const MAX_TIME_LIMIT = 120;

const TITLE_LINE = /^\s*(?:title|quiz title|quiz)\s*[:\-–—]\s*(.+)$/i;
const QUESTION_LINE =
  /^\s*(?:question|ques|que|q|प्रश्न|सवाल|سوال)\s*[.:)#\-–—]?\s*(\d{1,3})\s*[.:)\-–—]?\s*(.*)$/i;
const NUMBERED_LINE = /^\s*(\d{1,3})\s*[.):\-–—]\s*(.+)$/;
const OPTION_LINE = /^\s*\(?([A-Fa-f])\)?\s*[.):\-–—]\s*(.*)$/;
const ANSWER_LINE =
  /^\s*(?:correct answer|right answer|answers|answer|ans|सही जवाब|जवाब|उत्तर|جواب)\s*[.:)\-–—=]*\s*(.*)$/i;
const TIME_LINE =
  /^\s*(?:time limit|time|timer|seconds)\s*[:=\-–—]?\s*(\d{1,4})\s*(?:s|sec|secs|seconds|सेकंड)?\s*$/i;
const ANSWER_LETTER = /^\(?([A-Fa-f])\)?(?:(?:\s*[.):\-–—]\s*|\s+)(.*))?$/;
const TRUE_WORD = /^(?:true|सही|صحیح|درست|t)$/i;
const FALSE_WORD = /^(?:false|ग़लत|गलत|غلط|f)$/i;

interface RawBlock {
  /** 1-based position in the paste. */
  number: number;
  /** Number the host wrote, when they numbered the questions. */
  writtenNumber?: number;
  textLines: string[];
  options: string[];
  answerRaw?: string;
  timeRaw?: number;
  sawDuplicateAnswer: boolean;
}

/** Lower-cases, drops punctuation and collapses spaces so answers can be matched to options. */
function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.,;:!?'"`()[\]{}/\\|–—_*]/g, ' ')
    .replace(/[\u060C\u061B\u061F\u064B-\u065F\u0670\u06D6-\u06ED]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanLine(line: string): string {
  return line
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/\s+$/, '');
}

function isComplete(block: RawBlock): boolean {
  return block.options.length > 0 && block.answerRaw !== undefined;
}

function newBlock(number: number, writtenNumber?: number): RawBlock {
  return {
    number,
    writtenNumber,
    textLines: [],
    options: [],
    sawDuplicateAnswer: false,
  };
}

/** Splits the paste into one raw block per question, keeping paste order. */
function splitIntoBlocks(text: string): { blocks: RawBlock[]; title?: string } {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map(cleanLine);

  const blocks: RawBlock[] = [];
  let current: RawBlock | null = null;
  let title: string | undefined;

  const push = () => {
    if (current) blocks.push(current);
    current = null;
  };

  for (const line of lines) {
    if (line.trim() === '') {
      // A blank line only ends a question that already has options and an answer.
      if (current && isComplete(current)) push();
      continue;
    }

    if (!current && !title) {
      const titleMatch = line.match(TITLE_LINE);
      if (titleMatch) {
        title = titleMatch[1].trim();
        continue;
      }
    }

    const questionMatch = line.match(QUESTION_LINE) ?? line.match(NUMBERED_LINE);
    const startsQuestion =
      questionMatch !== null &&
      // "1. text" only starts a question when we are not already collecting options,
      // so numbered option lists do not get torn apart.
      (QUESTION_LINE.test(line) || !current || current.options.length === 0);

    if (startsQuestion && questionMatch) {
      push();
      current = newBlock(blocks.length + 1, Number(questionMatch[1]));
      const rest = (questionMatch[2] ?? '').trim();
      if (rest) current.textLines.push(rest);
      continue;
    }

    if (!current) {
      current = newBlock(blocks.length + 1);
    }

    const answerMatch = line.match(ANSWER_LINE);
    if (answerMatch) {
      if (current.answerRaw !== undefined) current.sawDuplicateAnswer = true;
      current.answerRaw = answerMatch[1].trim();
      continue;
    }

    const timeMatch = line.match(TIME_LINE);
    if (timeMatch) {
      current.timeRaw = Number(timeMatch[1]);
      continue;
    }

    const optionMatch = line.match(OPTION_LINE);
    if (optionMatch) {
      current.options.push(optionMatch[2].trim());
      continue;
    }

    // Anything else is a continuation: of the answer, of the last option, or of the
    // question itself (question text often runs over several lines/languages).
    if (current.answerRaw !== undefined) {
      current.answerRaw = `${current.answerRaw} ${line.trim()}`.trim();
    } else if (current.options.length > 0) {
      const last = current.options.length - 1;
      current.options[last] = `${current.options[last]} ${line.trim()}`.trim();
    } else {
      current.textLines.push(line.trim());
    }
  }

  push();
  return { blocks, title };
}

/** Finds which option an answer written as text refers to. */
function matchAnswerText(answerText: string, options: string[]): number[] {
  const needle = normalize(answerText);
  if (!needle) return [];

  const haystacks = options.map(normalize);

  const exact = haystacks.flatMap((option, idx) => (option === needle ? [idx] : []));
  if (exact.length > 0) return exact;

  const prefix = haystacks.flatMap((option, idx) =>
    option.startsWith(needle) || needle.startsWith(option) ? [idx] : []
  );
  if (prefix.length > 0) return prefix;

  return haystacks.flatMap((option, idx) => (option.includes(needle) ? [idx] : []));
}

function clampTime(value: number): number {
  return Math.min(MAX_TIME_LIMIT, Math.max(MIN_TIME_LIMIT, Math.round(value)));
}

/**
 * Parses pasted text into questions.
 *
 * @param text raw text, as pasted by the host
 * @param defaultTimeLimit seconds used for questions without a "Time:" line
 */
export function parseQuestions(
  text: string,
  defaultTimeLimit: number = DEFAULT_TIME_LIMIT
): ParseResult {
  const errors: ParseIssue[] = [];
  const warnings: ParseIssue[] = [];
  const questions: ParsedQuestion[] = [];

  if (!text || text.trim() === '') {
    return { questions, errors, warnings };
  }

  const fallbackTime = clampTime(
    Number.isFinite(defaultTimeLimit) ? defaultTimeLimit : DEFAULT_TIME_LIMIT
  );
  const { blocks, title } = splitIntoBlocks(text);

  for (const block of blocks) {
    const label = `Question ${block.writtenNumber ?? block.number}`;
    const fail = (message: string) =>
      errors.push({ number: block.number, label, message });
    const warn = (message: string) =>
      warnings.push({ number: block.number, label, message });

    const questionText = block.textLines.join('\n').trim();
    const options = block.options.map((option) => option.trim()).filter(Boolean);
    const answerRaw = block.answerRaw?.trim() ?? '';

    if (!questionText) {
      fail('No question text was found above the options.');
      continue;
    }

    if (block.sawDuplicateAnswer) {
      warn('More than one answer line was found; the last one was used.');
    }

    // True/False shorthand: a statement plus "Answer: True" and no option lines.
    if (options.length === 0) {
      if (TRUE_WORD.test(answerRaw) || FALSE_WORD.test(answerRaw)) {
        options.push('True', 'False');
      } else {
        fail('No options were found. Write them as lines like "A. first option".');
        continue;
      }
    }

    if (options.length < MIN_OPTIONS) {
      fail(`Only ${options.length} option was found; at least ${MIN_OPTIONS} are needed.`);
      continue;
    }

    if (options.length > MAX_OPTIONS) {
      fail(
        `${options.length} options were found, but the game board shows at most ${MAX_OPTIONS}.`
      );
      continue;
    }

    const seen = new Map<string, number>();
    for (const option of options) {
      const key = normalize(option);
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    for (const [, count] of seen) {
      if (count > 1) {
        warn('Two options are the same, so the answer may be ambiguous for players.');
        break;
      }
    }

    if (!answerRaw) {
      fail('No answer was marked. Add a line like "Answer: B".');
      continue;
    }

    const letterMatch = answerRaw.match(ANSWER_LETTER);
    const letterIndex = letterMatch
      ? letterMatch[1].toUpperCase().charCodeAt(0) - 65
      : -1;
    const answerText = letterMatch ? (letterMatch[2] ?? '').trim() : answerRaw;
    const textMatches = answerText ? matchAnswerText(answerText, options) : [];

    let correctIndex = -1;

    if (textMatches.length === 1) {
      correctIndex = textMatches[0];
      if (letterIndex >= 0 && letterIndex !== correctIndex) {
        warn(
          `The answer letter (${String.fromCharCode(65 + letterIndex)}) and the answer text ` +
            `point to different options; "${options[correctIndex]}" was used.`
        );
      }
    } else if (letterIndex >= 0) {
      correctIndex = letterIndex;
      if (textMatches.length > 1) {
        warn('The answer text matches several options; the answer letter was used.');
      }
    } else if (textMatches.length > 1) {
      fail('The answer matches more than one option, so the correct one is unclear.');
      continue;
    }

    if (correctIndex < 0) {
      fail(`The answer "${answerRaw}" does not match any of the options.`);
      continue;
    }

    if (correctIndex >= options.length) {
      fail(
        `The answer points to option ${String.fromCharCode(65 + correctIndex)}, ` +
          `but there are only ${options.length} options.`
      );
      continue;
    }

    let timeLimit = fallbackTime;
    if (block.timeRaw !== undefined) {
      timeLimit = clampTime(block.timeRaw);
      if (timeLimit !== block.timeRaw) {
        warn(
          `The time limit was adjusted to ${timeLimit}s ` +
            `(allowed: ${MIN_TIME_LIMIT}–${MAX_TIME_LIMIT}s).`
        );
      }
    }

    questions.push({
      question_text: questionText,
      options,
      correct_answer_index: correctIndex,
      time_limit: timeLimit,
    });
  }

  if (questions.length === 0 && errors.length === 0) {
    errors.push({
      number: 0,
      label: 'Paste',
      message: 'No questions were found in the pasted text.',
    });
  }

  return { title, questions, errors, warnings };
}
