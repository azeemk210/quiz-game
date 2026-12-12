import { describe, expect, it } from 'vitest';
import { buildQuestionRows } from './questionRows';
import { parseQuestions } from './parseQuestions';
import { SAMPLE_QUIZ_TEXT } from './sampleQuiz';

const questions = parseQuestions(SAMPLE_QUIZ_TEXT).questions;

describe('buildQuestionRows', () => {
  it('attaches the quiz id to every row', () => {
    const rows = buildQuestionRows(questions, 'quiz-123');

    expect(rows).toHaveLength(questions.length);
    expect(rows.every((row) => row.quiz_id === 'quiz-123')).toBe(true);
  });

  it('carries the question across unchanged', () => {
    const rows = buildQuestionRows(questions, 'quiz-123');

    rows.forEach((row, index) => {
      expect(row.question_text).toBe(questions[index].question_text);
      expect(row.options).toEqual(questions[index].options);
      expect(row.correct_answer_index).toBe(questions[index].correct_answer_index);
      expect(row.time_limit).toBe(questions[index].time_limit);
    });
  });

  it('gives each row its own timestamp so the pasted order survives a read-back', () => {
    const rows = buildQuestionRows(questions, 'quiz-123');
    const stamps = rows.map((row) => row.created_at);

    expect(new Set(stamps).size).toBe(stamps.length);
    expect([...stamps].sort()).toEqual(stamps);
  });

  it('keeps every timestamp at or before now', () => {
    const now = Date.UTC(2026, 0, 2, 3, 4, 5);
    const rows = buildQuestionRows(questions, 'quiz-123', now);

    for (const row of rows) {
      expect(new Date(row.created_at).getTime()).toBeLessThanOrEqual(now);
    }
  });

  it('handles an empty list', () => {
    expect(buildQuestionRows([], 'quiz-123')).toEqual([]);
  });
});
