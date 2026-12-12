'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  DEFAULT_TIME_LIMIT,
  MAX_TIME_LIMIT,
  MIN_TIME_LIMIT,
  parseQuestions,
} from '@/lib/parseQuestions';
import { buildQuestionRows } from '@/lib/questionRows';
import { SAMPLE_QUIZ_TEXT } from '@/lib/sampleQuiz';
import QuestionDraftList from '@/components/Host/QuestionDraftList';

const DRAFT_TEXT_KEY = 'host_draft_text';
const DRAFT_TITLE_KEY = 'host_draft_title';
const DRAFT_TIME_KEY = 'host_draft_time';
const PIN_ATTEMPTS = 5;

const FORMAT_EXAMPLE = `Question 1. Who was Baqum?
A. Commander
B. Carpenter
C. Mason
Answer: C`;

/** Supabase rejects with a plain object, not an Error, so dig the message out of either. */
function errorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }
  return 'Something went wrong while creating the game.';
}

/** Postgres unique-violation: the PIN we picked is already in use by another game. */
function isDuplicatePin(err: unknown): boolean {
  return (
    !!err && typeof err === 'object' && (err as { code?: string }).code === '23505'
  );
}

function randomPin(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/** Reads a saved draft field. Only ever called in the browser. */
function readDraft(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

export default function CreateQuizForm() {
  const router = useRouter();
  // The host's last paste is picked up straight away, so a refresh loses nothing.
  const [text, setText] = useState(() => readDraft(DRAFT_TEXT_KEY));
  const [title, setTitle] = useState(() => readDraft(DRAFT_TITLE_KEY));
  const [defaultTime, setDefaultTime] = useState(() => {
    const saved = Number(readDraft(DRAFT_TIME_KEY));
    return Number.isFinite(saved) && saved >= MIN_TIME_LIMIT ? saved : DEFAULT_TIME_LIMIT;
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(DRAFT_TEXT_KEY, text);
    localStorage.setItem(DRAFT_TITLE_KEY, title);
    localStorage.setItem(DRAFT_TIME_KEY, String(defaultTime));
  }, [text, title, defaultTime]);

  const parsed = useMemo(() => parseQuestions(text, defaultTime), [text, defaultTime]);
  const effectiveTitle = title.trim() || parsed.title?.trim() || 'Quiz';
  const ready = parsed.questions.length > 0;

  const createGame = async () => {
    if (!ready || creating) return;
    setCreating(true);
    setCreateError(null);

    try {
      const { data: quiz, error: quizError } = await supabase
        .from('quizzes')
        .insert({ title: effectiveTitle })
        .select()
        .single();

      if (quizError) throw quizError;

      const { error: questionsError } = await supabase
        .from('questions')
        .insert(buildQuestionRows(parsed.questions, quiz.id));

      if (questionsError) throw questionsError;

      // The PIN is unique in the database, so a clash with a live game means try again.
      let session = null;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < PIN_ATTEMPTS && !session; attempt++) {
        const { data, error } = await supabase
          .from('game_sessions')
          .insert({ quiz_id: quiz.id, pin: randomPin(), status: 'LOBBY' })
          .select()
          .single();

        if (data) {
          session = data;
          break;
        }

        lastError = error;
        if (!isDuplicatePin(error)) break;
      }

      if (!session) throw lastError ?? new Error('Could not create a game PIN.');

      router.push(`/host/${session.id}`);
    } catch (err) {
      setCreateError(errorMessage(err));
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-kahoot-purple text-white">
      <header className="max-w-6xl mx-auto px-4 pt-6 pb-4 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-4xl font-black">Host a quiz</h1>
          <p className="text-purple-200 text-xs md:text-sm mt-1">
            Paste your questions, check the preview, start the game. No sign-in, nothing to
            change in the code.
          </p>
        </div>
        <Link
          href="/"
          className="shrink-0 bg-white/15 hover:bg-white/25 transition-colors rounded-xl px-4 py-2 text-sm font-bold"
        >
          Home
        </Link>
      </header>

      <main className="max-w-6xl mx-auto px-4 pb-32 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: the paste box */}
        <section className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
            <label className="block">
              <span className="block text-xs font-bold uppercase tracking-wider text-purple-200 mb-1">
                Quiz title
              </span>
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={parsed.title ?? 'Islamic History'}
                className="w-full rounded-xl bg-white/10 border border-white/20 px-3 py-2 font-bold placeholder:text-purple-300/60 focus:outline-none focus:ring-2 focus:ring-white/50"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-bold uppercase tracking-wider text-purple-200 mb-1">
                Seconds / question
              </span>
              <input
                type="number"
                min={MIN_TIME_LIMIT}
                max={MAX_TIME_LIMIT}
                value={defaultTime}
                onChange={(event) => setDefaultTime(Number(event.target.value))}
                className="w-full sm:w-32 rounded-xl bg-white/10 border border-white/20 px-3 py-2 font-bold focus:outline-none focus:ring-2 focus:ring-white/50"
              />
            </label>
          </div>

          <label className="block">
            <span className="block text-xs font-bold uppercase tracking-wider text-purple-200 mb-1">
              Your questions
            </span>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              spellCheck={false}
              placeholder={FORMAT_EXAMPLE}
              className="w-full h-[45vh] lg:h-[55vh] rounded-2xl bg-white/10 border border-white/20 px-4 py-3 font-mono text-sm leading-relaxed placeholder:text-purple-300/50 focus:outline-none focus:ring-2 focus:ring-white/50 resize-y"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setText(SAMPLE_QUIZ_TEXT)}
              className="bg-white/15 hover:bg-white/25 transition-colors rounded-xl px-4 py-2 text-sm font-bold"
            >
              Load example
            </button>
            <button
              type="button"
              onClick={() => setText('')}
              disabled={text === ''}
              className="bg-white/15 hover:bg-white/25 transition-colors rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-40"
            >
              Clear
            </button>
            <Link
              href="/questions"
              className="bg-white/15 hover:bg-white/25 transition-colors rounded-xl px-4 py-2 text-sm font-bold"
            >
              Last quiz
            </Link>
          </div>

          <details className="bg-white/10 rounded-2xl px-4 py-3 text-sm">
            <summary className="cursor-pointer font-bold">How to write the questions</summary>
            <div className="mt-3 space-y-2 text-purple-100">
              <p>
                One question per block, a blank line between blocks. The question can run over
                several lines (Hindi, Urdu, English — all of it is shown to players).
              </p>
              <pre className="bg-black/30 rounded-xl p-3 text-xs overflow-x-auto whitespace-pre font-mono">
                {FORMAT_EXAMPLE}
              </pre>
              <ul className="list-disc list-inside space-y-1 text-xs">
                <li>
                  Options are lines starting with <code>A.</code> to <code>D.</code> — two to
                  four of them, because the board shows four colours.
                </li>
                <li>
                  Mark the answer with <code>Answer: B</code>, <code>Ans - b</code> or the
                  answer&apos;s own words, e.g. <code>Answer: Carpenter</code>.
                </li>
                <li>
                  True/false: give <code>A. True</code> and <code>B. False</code>, or just write
                  the statement and <code>Answer: True</code>.
                </li>
                <li>
                  To give one question its own clock, add a line <code>Time: 30</code>.
                </li>
                <li>
                  A first line <code>Title: My quiz</code> names the quiz. Numbering
                  (&quot;Question 1.&quot;) is optional and is not shown to players.
                </li>
              </ul>
            </div>
          </details>
        </section>

        {/* Right: what the players will get */}
        <section className="space-y-3">
          <div
            aria-live="polite"
            className="flex items-baseline justify-between gap-3 bg-white/10 rounded-2xl px-4 py-3"
          >
            <span className="font-black text-lg">
              {ready
                ? `${parsed.questions.length} question${parsed.questions.length === 1 ? '' : 's'} ready`
                : 'No questions yet'}
            </span>
            <span className="text-xs text-purple-200 font-bold">{effectiveTitle}</span>
          </div>

          {parsed.errors.length > 0 && (
            <div className="bg-kahoot-red/20 border border-kahoot-red/50 rounded-2xl p-4">
              <h2 className="font-black text-sm uppercase tracking-wider mb-2">
                {parsed.errors.length} block{parsed.errors.length === 1 ? '' : 's'} skipped
              </h2>
              <ul className="space-y-1.5 text-sm">
                {parsed.errors.map((issue, index) => (
                  <li key={index}>
                    <span className="font-bold">{issue.label}:</span> {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {parsed.warnings.length > 0 && (
            <div className="bg-kahoot-yellow/20 border border-kahoot-yellow/50 rounded-2xl p-4">
              <h2 className="font-black text-sm uppercase tracking-wider mb-2">
                Worth a look
              </h2>
              <ul className="space-y-1.5 text-sm">
                {parsed.warnings.map((issue, index) => (
                  <li key={index}>
                    <span className="font-bold">{issue.label}:</span> {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {ready ? (
            <QuestionDraftList questions={parsed.questions} />
          ) : (
            <p className="bg-white/5 border border-white/10 rounded-2xl p-6 text-sm text-purple-200">
              Paste your questions on the left and they appear here exactly as the players will
              see them, with the correct answer marked.
            </p>
          )}
        </section>
      </main>

      {/* Start bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-[#2d0d5e]/95 backdrop-blur border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="text-xs md:text-sm text-purple-200">
            {createError ? (
              <span className="text-red-300 font-bold">{createError}</span>
            ) : ready ? (
              <>
                <span className="font-bold text-white">{parsed.questions.length}</span>{' '}
                questions · {effectiveTitle}
              </>
            ) : (
              'Add at least one question to start'
            )}
          </div>
          <button
            type="button"
            onClick={createGame}
            disabled={!ready || creating}
            className="kahoot-button bg-kahoot-green px-6 md:px-10 py-3 md:py-4 rounded-2xl text-lg md:text-2xl font-black disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {creating ? 'Setting up…' : 'Create session'}
          </button>
        </div>
      </div>
    </div>
  );
}
