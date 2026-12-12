import { ParsedQuestion } from './parseQuestions';

export interface QuestionRow {
  quiz_id: string;
  question_text: string;
  options: string[];
  correct_answer_index: number;
  time_limit: number;
  created_at: string;
}

/**
 * Turns parsed questions into rows for the `questions` table.
 *
 * The game reads questions back ordered by `created_at`. A batch insert would give
 * every row the same timestamp (Postgres `now()` is the transaction time), leaving the
 * order undefined, so each row gets its own timestamp one millisecond apart.
 */
export function buildQuestionRows(
  questions: ParsedQuestion[],
  quizId: string,
  now: number = Date.now()
): QuestionRow[] {
  const base = now - questions.length;
  return questions.map((question, index) => ({
    quiz_id: quizId,
    question_text: question.question_text,
    options: question.options,
    correct_answer_index: question.correct_answer_index,
    time_limit: question.time_limit,
    created_at: new Date(base + index).toISOString(),
  }));
}
