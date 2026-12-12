import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIME_LIMIT,
  MAX_TIME_LIMIT,
  MIN_TIME_LIMIT,
  parseQuestions,
} from './parseQuestions';
import { SAMPLE_QUIZ_TEXT } from './sampleQuiz';

describe('parseQuestions - the basic shape', () => {
  it('reads a plain multiple-choice block', () => {
    const result = parseQuestions(`Question 1. Who was Baqum?
A. Commander
B. Soldier
C. Carpenter
D. Mason
Answer: D`);

    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.questions).toEqual([
      {
        question_text: 'Who was Baqum?',
        options: ['Commander', 'Soldier', 'Carpenter', 'Mason'],
        correct_answer_index: 3,
        time_limit: DEFAULT_TIME_LIMIT,
      },
    ]);
  });

  it('keeps every line of a multi-language question, in order', () => {
    const result = parseQuestions(`Question 1. बाकूम कौन था?
باقوم کون تھا؟
Who was Baqum?
A. Carpenter
B. Mason
Answer: B`);

    expect(result.questions[0].question_text).toBe(
      'बाकूम कौन था?\nباقوم کون تھا؟\nWho was Baqum?'
    );
  });

  it('drops the "Question N." marker from the text the players see', () => {
    const result = parseQuestions(`Question 7. What is Bab al-Safa?
A. A door
B. A fort
Answer: A`);

    expect(result.questions[0].question_text).toBe('What is Bab al-Safa?');
  });

  it('separates questions on a blank line and keeps paste order', () => {
    const result = parseQuestions(`Question 1. First?
A. One
B. Two
Answer: A

Question 2. Second?
A. Three
B. Four
Answer: B`);

    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].question_text).toBe('First?');
    expect(result.questions[1].question_text).toBe('Second?');
    expect(result.questions[1].correct_answer_index).toBe(1);
  });

  it('reads a title line and leaves it out of the questions', () => {
    const result = parseQuestions(`Title: Seerah round 2

Question 1. Who?
A. Him
B. Her
Answer: A`);

    expect(result.title).toBe('Seerah round 2');
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0].question_text).toBe('Who?');
  });
});

describe('parseQuestions - formats a host might actually paste', () => {
  it('accepts questions numbered without the word "Question"', () => {
    const result = parseQuestions(`1. Who?
A) Him
B) Her
Ans: B

2. Where?
A) Makkah
B) Taif
Ans: A`);

    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].correct_answer_index).toBe(1);
    expect(result.questions[1].correct_answer_index).toBe(0);
  });

  it('accepts questions with no numbering at all', () => {
    const result = parseQuestions(`Who was Baqum?
A. Carpenter
B. Mason
Answer: B

What is Bab al-Safa?
A. A door
B. A fort
Answer: A`);

    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].question_text).toBe('Who was Baqum?');
    expect(result.questions[1].question_text).toBe('What is Bab al-Safa?');
  });

  it('accepts the various ways of writing the answer', () => {
    const variants = [
      'Answer: B',
      'Answer B',
      'Answer. B',
      'Ans - b',
      'ans: (B)',
      'Answer: B. Mason',
      'Correct answer: B',
      'Answer - Mason',
      'जवाब: B',
    ];

    for (const answerLine of variants) {
      const result = parseQuestions(`Question 1. Who?
A. Carpenter
B. Mason
${answerLine}`);

      expect(result.errors, `answer line: ${answerLine}`).toEqual([]);
      expect(result.questions[0]?.correct_answer_index, `answer line: ${answerLine}`).toBe(1);
    }
  });

  it('accepts option letters written as "A)", "(A)" or "A -"', () => {
    const result = parseQuestions(`Question 1. Who?
(A) Carpenter
B) Mason
c - Soldier
Answer: C`);

    expect(result.errors).toEqual([]);
    expect(result.questions[0].options).toEqual(['Carpenter', 'Mason', 'Soldier']);
    expect(result.questions[0].correct_answer_index).toBe(2);
  });

  it('matches an answer given as text instead of a letter', () => {
    const result = parseQuestions(`Question 7. What is Bab al-Safa?
A. Ak paharh
B. Ak Imarat
C. Ak Qila
D. Ak darwaza
Answer. Ak darwaza`);

    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.questions[0].correct_answer_index).toBe(3);
  });

  it('matches answer text against a longer bilingual option', () => {
    const result = parseQuestions(`Question 1. Whose kunyah is "Umm al-Hind"?
A. Ammi Khadeeja (RZ) / امی خدیجہؓ
B. Ammi Ayesha (RZ) / امی عائشہؓ
Answer: Ammi khadeeja`);

    expect(result.errors).toEqual([]);
    expect(result.questions[0].correct_answer_index).toBe(0);
  });

  it('survives Windows line endings, stray spaces and invisible characters', () => {
    const result = parseQuestions(
      'Question 1. Who?  \r\nA. Carpenter\u00a0\r\nB. Mason\r\n\u200bAnswer: B\r\n'
    );

    expect(result.errors).toEqual([]);
    expect(result.questions[0].options).toEqual(['Carpenter', 'Mason']);
    expect(result.questions[0].correct_answer_index).toBe(1);
  });

  it('joins an option that wrapped onto the next line', () => {
    const result = parseQuestions(`Question 1. Who?
A. Hazrat Khalid bin Waleed
the commander
B. Hazrat Abu Ubaida
Answer: A`);

    expect(result.questions[0].options).toEqual([
      'Hazrat Khalid bin Waleed the commander',
      'Hazrat Abu Ubaida',
    ]);
  });

  it('joins an answer that wrapped onto the next line', () => {
    const result = parseQuestions(`Question 1. Who?
A. Hazrat Umar
B. Hazrat Usman
Answer. B. Hazrat
Usman`);

    expect(result.errors).toEqual([]);
    expect(result.questions[0].correct_answer_index).toBe(1);
  });
});

describe('parseQuestions - true/false questions', () => {
  it('reads a true/false block written with options', () => {
    const result = parseQuestions(`Question 13. Didn't our Prophet resolve the dispute?
A. True
B. False
Answer: B`);

    expect(result.questions[0].options).toEqual(['True', 'False']);
    expect(result.questions[0].correct_answer_index).toBe(1);
  });

  it('fills in True/False when the host writes only the statement and the answer', () => {
    const result = parseQuestions(`Question 15. Ghar-e-Hira is 6 km away from Makkah.
Answer: True`);

    expect(result.errors).toEqual([]);
    expect(result.questions[0].options).toEqual(['True', 'False']);
    expect(result.questions[0].correct_answer_index).toBe(0);
  });

  it('fills in True/False for a false statement', () => {
    const result = parseQuestions(`Question 14. Many people in Makkah followed the religion of Ibrahim.
Answer: False`);

    expect(result.questions[0].correct_answer_index).toBe(1);
  });

  it('matches bilingual True/False option text', () => {
    const result = parseQuestions(`Question 1. A statement.
A. True / सही
B. False / ग़लत
Answer: False`);

    expect(result.questions[0].correct_answer_index).toBe(1);
  });
});

describe('parseQuestions - time limits', () => {
  it('uses the default given by the host', () => {
    const result = parseQuestions(
      `Question 1. Who?
A. Him
B. Her
Answer: A`,
      30
    );

    expect(result.questions[0].time_limit).toBe(30);
  });

  it('lets a question override the default', () => {
    const result = parseQuestions(
      `Question 1. Who?
A. Him
B. Her
Answer: A
Time: 45`,
      20
    );

    expect(result.questions[0].time_limit).toBe(45);
  });

  it('clamps an out-of-range time and says so', () => {
    const result = parseQuestions(`Question 1. Who?
A. Him
B. Her
Answer: A
Time: 999`);

    expect(result.questions[0].time_limit).toBe(MAX_TIME_LIMIT);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].label).toBe('Question 1');
  });

  it('clamps a default that is too small', () => {
    const result = parseQuestions(
      `Question 1. Who?
A. Him
B. Her
Answer: A`,
      1
    );

    expect(result.questions[0].time_limit).toBe(MIN_TIME_LIMIT);
  });
});

describe('parseQuestions - problems the host needs to hear about', () => {
  it('returns nothing for empty input, and no complaints', () => {
    for (const empty of ['', '   ', '\n\n']) {
      const result = parseQuestions(empty);
      expect(result.questions).toEqual([]);
      expect(result.errors).toEqual([]);
    }
  });

  it('reports a question with no options', () => {
    const result = parseQuestions(`Question 1. Who was Baqum?
He was a builder.`);

    expect(result.questions).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].label).toBe('Question 1');
    expect(result.errors[0].message).toMatch(/no options/i);
  });

  it('reports a question with a single option', () => {
    const result = parseQuestions(`Question 1. Who?
A. Only one
Answer: A`);

    expect(result.questions).toEqual([]);
    expect(result.errors[0].message).toMatch(/at least 2/i);
  });

  it('reports more than four options, because the board shows four', () => {
    const result = parseQuestions(`Question 1. Who?
A. One
B. Two
C. Three
D. Four
E. Five
Answer: A`);

    expect(result.questions).toEqual([]);
    expect(result.errors[0].message).toMatch(/at most 4/i);
  });

  it('reports a missing answer', () => {
    const result = parseQuestions(`Question 1. Who?
A. Him
B. Her`);

    expect(result.questions).toEqual([]);
    expect(result.errors[0].message).toMatch(/no answer was marked/i);
  });

  it('reports an answer that matches nothing', () => {
    const result = parseQuestions(`Question 1. Who?
A. Him
B. Her
Answer: Somebody else`);

    expect(result.questions).toEqual([]);
    expect(result.errors[0].message).toMatch(/does not match/i);
  });

  it('reports an answer letter that is past the last option', () => {
    const result = parseQuestions(`Question 1. Who?
A. Him
B. Her
Answer: D`);

    expect(result.questions).toEqual([]);
    expect(result.errors[0].message).toMatch(/only 2 options/i);
  });

  it('reports an answer text that fits two options at once', () => {
    const result = parseQuestions(`Question 1. Who?
A. Hazrat Umar
B. Hazrat Umar
Answer: Hazrat Umar`);

    expect(result.questions).toEqual([]);
    expect(result.errors.some((e) => /more than one option/i.test(e.message))).toBe(true);
  });

  it('keeps the good questions when one block is broken', () => {
    const result = parseQuestions(`Question 1. Fine?
A. Yes
B. No
Answer: A

Question 2. Broken?
A. Only one option
Answer: A

Question 3. Also fine?
A. Yes
B. No
Answer: B`);

    expect(result.questions).toHaveLength(2);
    expect(result.questions.map((q) => q.question_text)).toEqual(['Fine?', 'Also fine?']);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].label).toBe('Question 2');
  });

  it('says so when the text holds nothing resembling a question', () => {
    const result = parseQuestions('just some notes');
    expect(result.questions).toEqual([]);
    expect(result.errors).toHaveLength(1);
  });

  it('warns when the answer letter and the answer text disagree, and trusts the text', () => {
    const result = parseQuestions(`Question 11. Which tribe?
A. Banu Kureza
B. Banu Taim
C. Banu Aas
D. Banu Hashim
Ans. A Banu Taim`);

    expect(result.errors).toEqual([]);
    expect(result.questions[0].correct_answer_index).toBe(1);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toMatch(/different options/i);
  });

  it('warns when two options are identical', () => {
    const result = parseQuestions(`Question 10. Which Caliph?
A. Hazrat Abu Bakr
B. Hazrat Usman
C. Hazrat Ali
D. Hazrat Usman
Answer: B`);

    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(1);
    expect(result.warnings.some((w) => /same/i.test(w.message))).toBe(true);
  });

  it('warns when a question has two answer lines and uses the last', () => {
    const result = parseQuestions(`Question 1. Who?
A. Him
B. Her
Answer: A
Answer: B`);

    expect(result.questions[0].correct_answer_index).toBe(1);
    expect(result.warnings.some((w) => /more than one answer/i.test(w.message))).toBe(true);
  });

  it('numbers issues by the number the host wrote', () => {
    const result = parseQuestions(`Question 8. Who?
A. Him`);

    expect(result.errors[0].label).toBe('Question 8');
  });
});

describe('parseQuestions - the bundled example', () => {
  it('parses the example quiz completely and cleanly', () => {
    const result = parseQuestions(SAMPLE_QUIZ_TEXT);

    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.title).toBe('Islamic History');
    expect(result.questions).toHaveLength(17);

    for (const question of result.questions) {
      expect(question.question_text.length).toBeGreaterThan(0);
      expect(question.options.length).toBeGreaterThanOrEqual(2);
      expect(question.options.length).toBeLessThanOrEqual(4);
      expect(question.correct_answer_index).toBeGreaterThanOrEqual(0);
      expect(question.correct_answer_index).toBeLessThan(question.options.length);
      expect(question.time_limit).toBe(DEFAULT_TIME_LIMIT);
    }

    expect(result.questions.map((q) => q.correct_answer_index)).toEqual([
      0, 2, 3, 3, 3, 2, 3, 1, 2, 1, 1, 2, 1, 1, 0, 0, 0,
    ]);
  });
});

describe('parseQuestions - a real, messy paste', () => {
  // Copied as-is from a WhatsApp message: mixed scripts on one line, trailing
  // spaces, "Ans."/"Answer." both used, an answer with no letter, a duplicate
  // option and a letter that disagrees with the text.
  const messyPaste = `Question 1उम्मुल हिंन्द किन की कुन्नीयत हैं? 
 اُمُّ الہِند کِن کی کُنیت ہے؟
 Whose kunyah is "Umm al-Hind"?
A. Ammi khadeeja 
B. Ammi Ayesha 
C. Mariyam As
D. Bibi Fatima Rz
Answer A. Ammi khadeeja 

Question 7. बाबुस्सफा क्या हैं? 
                                             بابُ الصفا کیا ہے؟
What is Bab al-Safa?
A. Ak paharh 
B. Ak Imarat 
C. Ak Qila 
D. Ak darwaza 
Answer. Ak darwaza 

Question 10. 
Which Caliphate was given the Title of Ghani? کس خلیفہ کو غنی کا خطاب دیا گیا؟ 
A. Hazrat Abu Bakr RZ 
B. Hazrat Usman RZ 
C. Hazrat Ali RZ 
D. Hazrat Umar RZ
Ans.B. Hazrat Usman RZ 

Question 11. Hazrat Abu Bakr RZ belonged to which Tribe? حضرت ابوبکر رضی اللہ عنہ کا تعلق کس قبیلے سے تھا؟ 
A. Banu Kureza
B. Banu Taim
C. Banu Aas
D. Banu Hashim
Ans.A Banu Taim

Question 15. غار حرا مکہ سے 6 دور ہے؟
ग़ार ए हिरा मक्के से 6 दूर है?
A. True 
B. False 
Answer. A. True`;

  it('parses every question in the paste', () => {
    const result = parseQuestions(messyPaste);

    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(5);
  });

  it('gets the answers right', () => {
    const result = parseQuestions(messyPaste);

    expect(result.questions.map((q) => q.correct_answer_index)).toEqual([0, 3, 1, 1, 0]);
  });

  it('keeps the question numbers the host wrote in its messages', () => {
    const result = parseQuestions(messyPaste);

    // "Question 1उम्मुल..." has no separator after the number, and still parses.
    expect(result.questions[0].question_text).toMatch(/^उम्मुल हिंन्द/);
    expect(result.warnings.map((w) => w.label)).toEqual(['Question 11']);
  });

  it('trims the options', () => {
    const result = parseQuestions(messyPaste);

    expect(result.questions[0].options).toEqual([
      'Ammi khadeeja',
      'Ammi Ayesha',
      'Mariyam As',
      'Bibi Fatima Rz',
    ]);
  });
});
