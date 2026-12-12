# How to run a quiz

A short guide for the host. No login, no coding. You only need the questions
and a screen everyone can see.

- Host page: https://quiz-game-zvz6.vercel.app/host/create
- Player page: https://quiz-game-zvz6.vercel.app/play

---

## 1. Write your questions

Write them in any notes app, like this:

```
Question 1. Who was Baqum?
A. Commander
B. Carpenter
C. Mason
Answer: C
```

Rules, kept simple:

- Leave one empty line between two questions.
- The question can be in Hindi, Urdu and English. Put each one on its own line.
- Give 2, 3 or 4 options. Not more than 4.
- Mark the answer as `Answer: C`, or write the answer itself: `Answer: Mason`.
- True/false: write `A. True` and `B. False`, or just write the sentence and
  `Answer: True`.
- Every question gets 15 seconds. To give one question more time, add a line
  `Time: 30` under it.

## 2. Open the host page

Go to the host page and paste everything into the big box.

## 3. Check what you see on the right

Each question appears as a card, exactly as players will see it. The correct
answer is marked in green.

- Red box at the top = a question was skipped. It tells you what is wrong.
  Fix that question in the box on the left.
- Yellow box = the question works, but check it. For example, the answer
  letter and the answer words do not match.

## 4. Start the game

1. Press **Create session**.
2. A 6-digit PIN appears on your screen. Show it to the room.
3. Players open the player page on their phones, type the PIN and their name.
4. Their names appear on your screen as they join.
5. When everyone is in, press **Start**.

**Share the PIN only when you are ready to play.** If you share it earlier,
people join early, and if they close the page they cannot use the same name
again.

## 5. During the quiz

- Each question shows on your screen with a timer.
- The timer must finish. There is no skip button.
- After the timer, the scores appear. Press **Next Question**.
- After the last question, press **View Final Results**.

## 6. At the end

The top three appear on a podium. Press **View Detailed Scorecard** to see
how every player did.

---

## If something goes wrong

**The Start button is grey.** No one has joined yet. Start works after at
least one player is in.

**A player says "Nickname already taken".** Someone used that name in this
game, or they joined earlier and closed the page. Ask them to use a slightly
different name.

**Someone's phone closed by mistake.** They open the player page again and
join with the same PIN and the same name. Their points are safe.

**I closed the host page by mistake.** Open the same host link again (the one
with the long number in the address). The quiz and the PIN are saved. If you
cannot find the link, just paste the questions again and make a new session
with a new PIN.

**I want to use the same questions next week.** They stay in the box on the
host page in your own browser. Open the host page, check they are still
there, and press Create session for a fresh PIN.

**Nothing loads at all.** The database may be sleeping. Open
https://quiz-game-zvz6.vercel.app/api/keepalive — it should say `{"ok":true}`.
If it says something else, the Supabase project needs to be restored from its
dashboard.
