# -*- coding: utf-8 -*-
"""Draws the host guide (HOSTING.md) as phone-friendly PNGs.

Run it after changing the steps, from anywhere:

    pip install pillow
    python quiz/docs/make-guide-png.py

It overwrites host-steps.png and host-troubleshooting.png next to itself.
Fonts are taken from the system; Windows and most Linux boxes are covered.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT_DIR = Path(__file__).resolve().parent

W = 1080
MARGIN = 56
PURPLE = (70, 23, 143)
DARK = (26, 26, 46)
MUTED = (104, 104, 134)
GREEN = (38, 137, 12)
RED = (226, 27, 60)
YELLOW = (190, 140, 0)
CARD = (245, 242, 252)
WHITE = (255, 255, 255)

FONT_CANDIDATES = {
    "regular": [
        "C:/Windows/Fonts/segoeui.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
    ],
    "bold": [
        "C:/Windows/Fonts/segoeuib.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
    ],
    "mono": [
        "C:/Windows/Fonts/consola.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
        "/System/Library/Fonts/Menlo.ttc",
    ],
}


def font(kind, size):
    for path in FONT_CANDIDATES[kind]:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    sys.exit(f"No {kind} font found. Add one to FONT_CANDIDATES.")


TITLE = font("bold", 60)
SUB = font("regular", 30)
H = font("bold", 42)
BODY = font("regular", 34)
BODYB = font("bold", 34)
SMALL = font("regular", 28)
MONO = font("mono", 29)
BADGE = font("bold", 40)


def wrap(draw, text, fnt, max_w):
    words, lines, line = text.split(), [], ""
    for word in words:
        trial = (line + " " + word).strip()
        if draw.textlength(trial, font=fnt) <= max_w:
            line = trial
        else:
            if line:
                lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


class Sheet:
    def __init__(self, title, subtitle):
        self.img = Image.new("RGB", (W, 5200), WHITE)
        self.d = ImageDraw.Draw(self.img)
        self.d.rectangle([0, 0, W, 190], fill=PURPLE)
        self.d.text((MARGIN, 48), title, font=TITLE, fill=WHITE)
        self.d.text((MARGIN, 122), subtitle, font=SUB, fill=(205, 190, 240))
        self.y = 240

    def step(self, number, heading):
        d = self.d
        cx, cy, r = MARGIN + 28, self.y + 26, 28
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=PURPLE)
        w = d.textlength(str(number), font=BADGE)
        d.text((cx - w / 2, cy - 27), str(number), font=BADGE, fill=WHITE)
        d.text((MARGIN + 76, self.y - 2), heading, font=H, fill=DARK)
        self.y += 66

    def line(self, text, fnt=BODY, colour=DARK, indent=76, bullet=None, gap=10):
        d = self.d
        x = MARGIN + indent
        if bullet:
            d.ellipse([x, self.y + 15, x + 12, self.y + 27], fill=bullet)
            x += 28
        for ln in wrap(d, text, fnt, W - x - MARGIN):
            d.text((x, self.y), ln, font=fnt, fill=colour)
            self.y += fnt.size + 12
        self.y += gap

    def code(self, lines):
        d = self.d
        x = MARGIN + 76
        height = len(lines) * 40 + 36
        d.rounded_rectangle([x, self.y, W - MARGIN, self.y + height], 18, fill=CARD)
        yy = self.y + 18
        for ln in lines:
            d.text((x + 24, yy), ln, font=MONO, fill=PURPLE)
            yy += 40
        self.y += height + 22

    def gap(self, n=18):
        self.y += n

    def footer(self, left, right):
        d = self.d
        self.y += 10
        d.rounded_rectangle([MARGIN, self.y, W - MARGIN, self.y + 130], 20, fill=CARD)
        d.text((MARGIN + 28, self.y + 22), left, font=SMALL, fill=PURPLE)
        d.text((MARGIN + 28, self.y + 68), right, font=SMALL, fill=PURPLE)
        self.y += 150

    def save(self, name):
        out = self.img.crop((0, 0, W, min(self.y + 40, self.img.height)))
        path = OUT_DIR / name
        out.save(path, "PNG", optimize=True)
        print(path, out.size)


# ---------------------------------------------------------------- sheet 1
s = Sheet("How to run the quiz", "quiz-game-zvz6.vercel.app/host/create")

s.step(1, "Write your questions")
s.line("Use any notes app. Leave one empty line between two questions.")
s.code([
    "Question 1. Who was Baqum?",
    "A. Commander",
    "B. Carpenter",
    "C. Mason",
    "Answer: C",
])
s.line("2 to 4 options. Hindi, Urdu and English all work.", bullet=PURPLE)
s.line('Mark the answer as "Answer: C", or write it out: "Answer: Mason".', bullet=PURPLE)
s.line('True/false: write A. True and B. False.', bullet=PURPLE)
s.line('Each question gets 15 seconds. For more, add a line "Time: 30".', bullet=PURPLE)
s.gap()

s.step(2, "Paste them in")
s.line("Open the host page and paste everything into the big box.")
s.gap()

s.step(3, "Check the preview")
s.line("On a laptop it is on the right. On a phone, scroll down.", fnt=SMALL, colour=MUTED)
s.line("Green = the correct answer.", bullet=GREEN)
s.line("Red = that question was skipped. It tells you what to fix.", bullet=RED)
s.line("Yellow = it works, but give it a second look.", bullet=YELLOW)
s.gap()

s.step(4, "Create the session")
s.line('Press "Create session". A 6-digit PIN appears. Show it to the room.')
s.line("Players open the player page, type the PIN and their name.")
s.line("Share the PIN only when you are ready to play.", fnt=BODYB, colour=RED)
s.gap()

s.step(5, "Start")
s.line('Names appear as people join. Then press "Start".')
s.line("Start stays grey until at least one player has joined.", fnt=SMALL, colour=MUTED)
s.gap()

s.step(6, "Run it, then finish")
s.line("The timer runs out on its own. There is no skip button.")
s.line('Scores appear. Press "Next Question".')
s.line('After the last one press "View Final Results" for the podium.')
s.gap()

s.footer("Host:     quiz-game-zvz6.vercel.app/host/create",
         "Players:  quiz-game-zvz6.vercel.app/play")
s.save("host-steps.png")

# ---------------------------------------------------------------- sheet 2
t = Sheet("If something goes wrong", "Quick answers for the host")

t.step("!", "The Start button is grey")
t.line("Nobody has joined yet. It works once one player is in.")
t.gap()

t.step("!", '"Nickname already taken"')
t.line("That name is used in this game. Ask them to change it slightly.")
t.gap()

t.step("!", "A player's phone closed")
t.line("They open the player page again, same PIN, same name. Their points are safe.")
t.gap()

t.step("!", "I closed the host page")
t.line("Open the same host link again. The quiz and the PIN are saved.")
t.line("If the link is lost, paste the questions again for a new PIN.")
t.gap()

t.step("!", "Same questions next week")
t.line("They stay in the box on the host page in your browser.")
t.line('Open it, check they are there, press "Create session" for a new PIN.')
t.gap()

t.step("!", "Nothing loads at all")
t.line("The database may be asleep. Open this link:")
t.line("quiz-game-zvz6.vercel.app/api/keepalive", fnt=BODYB, colour=PURPLE)
t.line('It should say {"ok":true}. If not, the Supabase project needs restoring.')
t.gap()

t.footer("Host:     quiz-game-zvz6.vercel.app/host/create",
         "Players:  quiz-game-zvz6.vercel.app/play")
t.save("host-troubleshooting.png")
