# Plan: calm UI for noda

Approved by the owner on 2026-12-27, from the mockup, with no exceptions.
Style: one clear next action per page, words, hairline rows, few boxes.

## Decisions

1. **Places.** Today, Listen, Speak, Write, Review. Review replaces Settings in the
   phone bar. On a phone, Settings is a word at the top right of Today and opens a
   sheet. On a computer, Settings stays at the bottom of the rail.
2. **Review page** (`/review/`). The size of today's review as the one big number,
   Start review, then Mistakes, Words and Progress under "Look back". The daily
   review runs here, not on Today. Old links (`/review/?tab=...`) still work.
3. **Today.** The next skill: its name, the task and one button. The other three are
   rows. No links at the bottom.
4. **Listen and lesson.** The last lesson with Continue comes first. Lesson rows show
   progress as text. A lesson opens in its last tab, on its last line, with the sound
   off. The Continue bar is gone. No box around the transcript. The Player keeps its box.
5. **Speak and Write.** One suggested task first, then the lists. New opens a sheet
   that keeps typed text. A topic shows one set at a time, with Talk as the main button.
   A warm-up is alone on the page: the situation comes with the first question.
6. **Mistakes, Words, Progress.** Rows, one meaning per row. The lesson name is said
   once. Progress leads with the latest score.

## Values

- Column 36rem. Page title 24px/600. h2 14px/500 muted, sentence case, 28px above.
- Big number 52px/600. Main button 48px, full width. Second button 46px, outline.
- Word buttons at least 44px high on a phone. Rows at least 52px.
- Weight 600: page title, big number, main button. 500: open tab, h2, warnings.

## Rules

- A number is shown once per page. A row has one action.
- A sheet keeps typed text when it closes. Closing during an AI call cancels the later
  page change. Close stays visible in long sheets.
- Tab names and page titles match.
- Dictation lines on Mistakes keep their text hidden: seeing it gives the answer.
- No change to data, Cloud Functions, or `src/shared/*`.

## Steps

1. Navigation, Review page, Today.
2. Listen and lesson.
3. Speak, warm-up, Write.
4. Mistakes, Words, Progress.
5. Guide, tests, `ws check noda`, the browser suite, real screens in light and dark.
