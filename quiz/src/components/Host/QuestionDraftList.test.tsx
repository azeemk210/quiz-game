import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import QuestionDraftList from './QuestionDraftList';
import { parseQuestions } from '@/lib/parseQuestions';

function render(text: string) {
  const { questions } = parseQuestions(text);
  return renderToStaticMarkup(<QuestionDraftList questions={questions} />);
}

describe('QuestionDraftList', () => {
  const html = render(`Question 1. बाकूम कौन था?
باقوم کون تھا؟
Who was Baqum?
A. Commander
B. Soldier
C. Carpenter
D. Mason
Answer: D
Time: 25

Question 2. A statement.
A. True
B. False
Answer: B`);

  it('shows one card per question, numbered from one', () => {
    expect(html.match(/Q\.\d+/g)).toEqual(['Q.1', 'Q.2']);
  });

  it('shows every line of the question, in every script', () => {
    expect(html).toContain('बाकूम कौन था?');
    expect(html).toContain('باقوم کون تھا؟');
    expect(html).toContain('Who was Baqum?');
  });

  it('lists the options with their letters', () => {
    for (const option of ['Commander', 'Soldier', 'Carpenter', 'Mason']) {
      expect(html).toContain(option);
    }
    expect(html).toContain('>A<');
    expect(html).toContain('>D<');
  });

  it('marks exactly one option correct per question', () => {
    expect(html.match(/Correct/g)).toHaveLength(2);
  });

  it('shows the per-question time limit', () => {
    expect(html).toContain('25s');
    expect(html).toContain('15s');
  });

  it('renders nothing for an empty list', () => {
    expect(renderToStaticMarkup(<QuestionDraftList questions={[]} />)).toBe(
      '<ol class="space-y-4"></ol>'
    );
  });
});
