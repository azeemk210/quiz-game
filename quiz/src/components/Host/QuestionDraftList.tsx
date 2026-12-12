'use client';

import { ParsedQuestion } from '@/lib/parseQuestions';

interface QuestionDraftListProps {
  questions: ParsedQuestion[];
}

const LETTERS = ['A', 'B', 'C', 'D'];

/** Read-only preview of the questions as the parser understood them. */
export default function QuestionDraftList({ questions }: QuestionDraftListProps) {
  return (
    <ol className="space-y-4">
      {questions.map((question, index) => (
        <li
          key={index}
          className="bg-white text-gray-900 rounded-2xl shadow-lg overflow-hidden"
        >
          <div className="bg-kahoot-purple px-4 py-2 flex items-center justify-between">
            <span className="text-white font-black text-xs uppercase tracking-widest">
              Q.{index + 1}
            </span>
            <span className="text-purple-200 text-xs font-bold">
              ⏱ {question.time_limit}s
            </span>
          </div>

          <div className="px-4 pt-3 pb-2 border-b border-gray-100">
            {question.question_text.split('\n').map((line, lineIndex) => (
              <p
                key={lineIndex}
                className={
                  lineIndex === 0
                    ? 'text-sm font-black leading-snug'
                    : 'text-xs font-semibold text-gray-500 leading-snug mt-0.5'
                }
              >
                {line}
              </p>
            ))}
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3">
            {question.options.map((option, optionIndex) => {
              const isCorrect = optionIndex === question.correct_answer_index;
              return (
                <li
                  key={optionIndex}
                  className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-xs font-bold ${
                    isCorrect
                      ? 'border-kahoot-green bg-green-50 text-green-900'
                      : 'border-gray-200 bg-gray-50 text-gray-600'
                  }`}
                >
                  <span
                    className={`w-5 h-5 shrink-0 rounded-md flex items-center justify-center text-[10px] font-black text-white ${
                      isCorrect ? 'bg-kahoot-green' : 'bg-gray-400'
                    }`}
                  >
                    {LETTERS[optionIndex] ?? optionIndex + 1}
                  </span>
                  <span className="leading-snug break-words">{option}</span>
                  {isCorrect && (
                    <span className="ml-auto text-[10px] uppercase tracking-wider text-green-700">
                      Correct
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}
