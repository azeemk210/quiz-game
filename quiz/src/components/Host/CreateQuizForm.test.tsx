// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

/** Records what the page sends to Supabase and answers like the real tables would. */
const inserted: Record<string, unknown[]> = {};
let failOn: string | null = null;
/** Errors to answer with first, per table, before the insert is allowed to succeed. */
const queuedErrors: Record<string, { code?: string; message: string }[]> = {};

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from(table: string) {
      return {
        insert(payload: unknown) {
          inserted[table] = [...(inserted[table] ?? []), payload];
          const error =
            queuedErrors[table]?.shift() ??
            (failOn === table ? { message: `${table} exploded` } : null);
          const result = {
            data: error ? null : { id: `${table}-id` },
            error,
          };
          return {
            ...result,
            select: () => ({ single: async () => result }),
            then: (resolve: (value: typeof result) => void) => resolve(result),
          };
        },
      };
    },
  },
}));

// Imported after the mocks so the component picks them up.
const { default: CreateQuizForm } = await import('./CreateQuizForm');
const { SAMPLE_QUIZ_TEXT } = await import('@/lib/sampleQuiz');

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

let container: HTMLDivElement;
let root: Root;

function mount() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(<CreateQuizForm />);
  });
}

/** Types into a textarea/input the way a host would, so React sees the change. */
function setFieldValue(field: HTMLTextAreaElement | HTMLInputElement, value: string) {
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')!.set!;
  act(() => {
    setter.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function textarea() {
  return container.querySelector('textarea')!;
}

function buttonLabelled(label: string) {
  return [...container.querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === label
  )!;
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  push.mockClear();
  failOn = null;
  for (const key of Object.keys(inserted)) delete inserted[key];
  for (const key of Object.keys(queuedErrors)) delete queuedErrors[key];
  mount();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('CreateQuizForm', () => {
  it('starts empty, with the start button switched off', () => {
    expect(container.textContent).toContain('No questions yet');
    expect(buttonLabelled('Create session').disabled).toBe(true);
  });

  it('previews the questions as they are pasted', () => {
    setFieldValue(
      textarea(),
      `Question 1. Who was Baqum?
A. Commander
B. Mason
Answer: B`
    );

    expect(container.textContent).toContain('1 question ready');
    expect(container.textContent).toContain('Who was Baqum?');
    expect(container.textContent).toContain('Mason');
    expect(buttonLabelled('Create session').disabled).toBe(false);
  });

  it('updates the preview when the paste changes', () => {
    setFieldValue(
      textarea(),
      `Question 1. First?
A. Yes
B. No
Answer: A`
    );
    expect(container.textContent).toContain('First?');

    setFieldValue(
      textarea(),
      `Question 1. Second?
A. Yes
B. No
Answer: B`
    );
    expect(container.textContent).toContain('Second?');
    expect(container.textContent).not.toContain('First?');
  });

  it('loads the bundled example with one click', () => {
    act(() => {
      buttonLabelled('Load example').click();
    });

    expect(container.textContent).toContain('17 questions ready');
    expect(textarea().value).toBe(SAMPLE_QUIZ_TEXT);
  });

  it('explains blocks it had to skip, and still offers the rest', () => {
    setFieldValue(
      textarea(),
      `Question 1. Fine?
A. Yes
B. No
Answer: A

Question 2. Broken?
A. Only one option
Answer: A`
    );

    expect(container.textContent).toContain('1 block skipped');
    expect(container.textContent).toContain('Question 2');
    expect(container.textContent).toContain('1 question ready');
    expect(buttonLabelled('Create session').disabled).toBe(false);
  });

  it('applies the host\'s default seconds to the questions', () => {
    const secondsInput = container.querySelector<HTMLInputElement>('input[type="number"]')!;
    setFieldValue(secondsInput, '30');
    setFieldValue(
      textarea(),
      `Question 1. Who?
A. Him
B. Her
Answer: A`
    );

    expect(container.textContent).toContain('30s');
  });

  it('keeps the draft so a refresh loses nothing', () => {
    setFieldValue(
      textarea(),
      `Question 1. Kept?
A. Yes
B. No
Answer: A`
    );

    act(() => root.unmount());
    container.remove();
    mount();

    expect(textarea().value).toContain('Kept?');
    expect(container.textContent).toContain('1 question ready');
  });

  it('saves the quiz, the questions and the session, then opens the game', async () => {
    act(() => {
      buttonLabelled('Load example').click();
    });

    await act(async () => {
      buttonLabelled('Create session').click();
    });

    expect(inserted.quizzes).toEqual([{ title: 'Islamic History' }]);

    const questionRows = inserted.questions[0] as Record<string, unknown>[];
    expect(questionRows).toHaveLength(17);
    expect(questionRows[0]).toMatchObject({
      quiz_id: 'quizzes-id',
      correct_answer_index: 0,
      time_limit: 15,
    });
    expect(questionRows[0].question_text).toContain('Umm al-Hind');
    expect(new Set(questionRows.map((row) => row.created_at)).size).toBe(17);

    const session = inserted.game_sessions[0] as Record<string, unknown>;
    expect(session).toMatchObject({ quiz_id: 'quizzes-id', status: 'LOBBY' });
    expect(String(session.pin)).toMatch(/^\d{6}$/);

    expect(push).toHaveBeenCalledWith('/host/game_sessions-id');
  });

  it('uses the title the host typed over the one in the paste', async () => {
    act(() => {
      buttonLabelled('Load example').click();
    });
    setFieldValue(container.querySelector<HTMLInputElement>('input[type="text"]')!, 'Round 2');

    await act(async () => {
      buttonLabelled('Create session').click();
    });

    expect(inserted.quizzes).toEqual([{ title: 'Round 2' }]);
  });

  it('picks another PIN when the first one is already taken', async () => {
    queuedErrors.game_sessions = [{ code: '23505', message: 'duplicate key value' }];
    act(() => {
      buttonLabelled('Load example').click();
    });

    await act(async () => {
      buttonLabelled('Create session').click();
    });

    expect(inserted.game_sessions).toHaveLength(2);
    const pins = (inserted.game_sessions as Record<string, unknown>[]).map((row) => row.pin);
    expect(new Set(pins).size).toBe(2);
    expect(push).toHaveBeenCalledWith('/host/game_sessions-id');
  });

  it('gives up at once when the session fails for some other reason', async () => {
    queuedErrors.game_sessions = [
      { code: '42501', message: 'permission denied' },
      { code: '42501', message: 'permission denied' },
    ];
    act(() => {
      buttonLabelled('Load example').click();
    });

    await act(async () => {
      buttonLabelled('Create session').click();
    });

    expect(inserted.game_sessions).toHaveLength(1);
    expect(push).not.toHaveBeenCalled();
    expect(container.textContent).toContain('permission denied');
  });

  it('shows the reason when saving fails, and does not leave the host hanging', async () => {
    failOn = 'questions';
    act(() => {
      buttonLabelled('Load example').click();
    });

    await act(async () => {
      buttonLabelled('Create session').click();
    });

    expect(push).not.toHaveBeenCalled();
    expect(container.textContent).toContain('questions exploded');
    expect(buttonLabelled('Create session').disabled).toBe(false);
  });
});
