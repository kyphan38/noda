import { Back, Heading, PageHead } from '@/components/ui/heading';

// noda - In-app guide. Plain English, one block per feature.
// Keep it in sync when a feature changes.

type Block = { title: string; lines: string[] };

const BLOCKS: Block[] = [
  {
    title: 'Layout',
    lines: [
      'noda opens on Today. The other places are Listen (your lessons), Speak, Write and Review.',
      'On a computer they are at the left. On a phone they are in the bar at the bottom.',
      'The bottom bar hides while a lesson or a topic is open, to give you more room. Go back to see it.',
      'Each page puts one thing to do next at the top. The rest is a list under it.',
      'Settings is at the bottom left on a computer, and at the top right of Today on a phone. It has the theme, background music, export all data (.json), this Guide, and log out.',
    ],
  },
  {
    title: 'Today',
    lines: [
      'One row for each skill, each with something short to do. Tap a row to start it.',
      'The dots are the days you practiced that skill in the last 7 days, up to 4.',
      'The button is for the skill you practiced least this week. Skills done today wait for tomorrow.',
      'A lesson counts after a minute of playing or 3 finished lines. A talk counts from the first answer. Learn and drills count when a set or a round is done.',
      'The streak counts days with any skill. Up to 2 missed days in 7 do not break it.',
      'When something waits for review, the review row shows how much. Mistakes, Words and Progress are in Review.',
    ],
  },
  {
    title: 'Lessons',
    lines: [
      'On Listen, tap New, then New lesson. Drop an audio or video file and its .srt subtitles. Several files at once make several lessons.',
      'With .srt subtitles, noda can suggest a short English title (and fills it in automatically for generic names like Download_9 or video 2).',
      'Or paste a YouTube link. The video needs English subtitles from the channel (auto captions do not count). Then drop the .srt for it.',
      'The last lesson you did not finish is at the top. A lesson opens where you stopped, and waits for you to press play. Recent has the lessons before it.',
      'Listen again: up to 3 lessons you did half or more of, then left for a week.',
    ],
  },
  {
    title: 'Library',
    lines: [
      'Listen shows all your lessons and how long each one is. Search finds them by name.',
      'Filter by progress (not started, in progress, need dictation, need shadowing, done) or length, and sort by Name, Newest, Recent, Shortest, Longest or Progress.',
      'Make folders with New, then New folder. On a computer, drag lessons into them.',
      'More, on a lesson or a folder, has Rename and Delete. On a lesson, More also has Suggest name to propose a title from its subtitles or audio.',
      'Rename, next to Library, opens a list to rename several lessons at once (generic names are picked first).',
      'In a lesson, Listen (top left) goes back to the list.',
    ],
  },
  {
    title: 'Listen',
    lines: [
      'Play the lesson and read along. Tap a line to play it.',
      'Under the tabs, pick how to listen. Full plays to the end. Line by line stops after each line: Again plays it once more, Next goes on.',
      'Each tab (Listen, Shadowing, Dictation) keeps its own way and its own repeat count. When you change tab, you stay on the same line.',
      'Double click a word (or tap it twice) to see its IPA and a simple meaning in that sentence. One click still plays the line.',
      'It is off at first: open Options on the player and turn on Word meanings. It works in all three tabs; in Dictation, on a line you typed right.',
      'Keep, on that card, brings the word back in Review. Only what you keep comes back, not every word you look up.',
    ],
  },
  {
    title: 'Vietnamese',
    lines: [
      'VI on the player (or T) turns Vietnamese on or off. It is off at first, and noda remembers your choice.',
      'On: each line shows its meaning under it as you reach it. Tap any line to see that one. Off: all of them hide.',
      'Just need one line? Press T, read it, press T again.',
      'Works in Listen, Shadowing and Dictation. In Dictation, a line shows it only after you type it right.',
      'One AI call translates up to 20 lines and saves them, so seeing them again is instant and free. With VI off, no call is made.',
      'In focus mode, the Vietnamese line shows under the caption.',
    ],
  },
  {
    title: 'Background music',
    lines: [
      'Soft music can play behind a lesson in Listen, Shadowing and Dictation. It is off at first.',
      'Turn it on in Settings, or with Music in Options on the player. Settings also has the track and the volume.',
      'Pick a group (piano, cinematic, chill, mine) and a track to start from. When a track ends, the next one in the group plays.',
      'In mine, add a track adds your own audio file (up to 30MB). It plays as loud as the others and is on all your devices. Tap delete twice to remove it.',
      'The music gets a little quieter while the lesson plays, so the voice stays clear.',
      'It stops while the speaking check records you, and when you leave the lesson. Talk never has music.',
    ],
  },
  {
    title: 'Shadowing',
    lines: [
      'Listen to a line, then say it out loud with the speaker.',
      'Three ways, under the tabs. Line by line: stops after each line. With pauses: leaves time to say the line, then goes on by itself. Full: no stop, you speak along with the speaker.',
      'In Line by line, Again plays the line once more. Next (or Enter) marks it done and plays the next one. Only Next counts for the % done, as noda cannot know if you spoke.',
      'H hides the captions so you only listen.',
      'Double click a word (or tap it twice) to see its IPA and meaning.',
      'Sounds (the sound-wave icon on the player) shows how a line sounds: stressed syllables, linked words, pauses. Auto analyzes the next lines too.',
      'Got it folds a sound you know into one line, in every lesson. For a small word like to (tuh), it covers that word everywhere; other sounds, like wanna, only the same words. Tap the line to see them, and Show again to take one back. A known sound also returns by itself after you miss it in two speaking checks in a row.',
      'The speaking check splits the lesson into short parts. Record each one to get a score and up to 3 things to fix next. The speaker icon plays the original part again; tap a sentence or a fix to hear only that sentence. It plays at the speed of the lesson.',
      'The score is 60% words and 40% stress and tone. Speaking much slower or faster than the speaker takes away up to 15%. Good starts at 75, Great at 88. Sounds, like 2/6 sounds, are counted apart and only for lines you analyzed with Sounds. An AI listens, so a small change between two tries can be chance.',
      'Under Details: every wrong word, the sounds, stress and tone, your time next to the speaker, and your scores for that part.',
    ],
  },
  {
    title: 'Dictation',
    lines: [
      'Listen to a line and type what you hear. A right letter appears, a wrong one shakes.',
      'Tab (or Hint on the phone) shows the next letter.',
      'Again (or Control) plays the line again. Next (or Enter) goes on once the line is right.',
      'After 2 misses on a line (mistakes or hints), it plays again at 0.8x. The next line is back to your speed. A letter or word left out is one miss: the letters after it do not count until you fix it.',
      'Three ways, under the tabs: Sentences, Gaps and Paragraphs. noda remembers your choice.',
      'Gaps: type only the small, fast words (to, the, and, it\'s, can\'t...), numbers and your own hard words (a word you got wrong or used a hint on in 2 tries, in any lesson); the other words are already there. A line with none hides its longest word. Backspace skips over the given words. A line done in gaps counts as done.',
      'Paragraphs: play a part of about 5 sentences, write it all in one box, then Check to see the missed words and your %. Control plays the part again. Practice only, not saved.',
    ],
  },
  {
    title: 'Speak',
    lines: [
      'Learn useful phrases for a topic, then speak them with an AI partner. Everything is in English.',
      'Topics cover work, DevOps and SRE, explaining things to other teams, daily life, friends, family and travel. Speak shows one to start with; Another topic shows a different one. Or pick a category and your level (B1, B2, C1) and tap a topic. New makes your own; what you typed stays if you close it. A new topic takes up to a minute to make, then it is saved.',
      'Each topic has 4 sets of 10 phrases. A topic shows one set at a time and how many phrases you learned. Tap a phrase for its example, and to play, keep or hide it.',
      'Learn a set: read the cards (tap to hear), match phrases to meanings, then fill the blanks and say each phrase from its meaning. Everything is in English.',
      'A wrong answer comes back a few items later. The set is done when nothing is wrong.',
      'Leave Learn halfway (in Match or Recall) and it goes on where you stopped next time, even on another device. Start over begins the set again.',
      'Speaking uses your browser (Chrome or Edge). If the mic does not work, type the answer.',
      'Talk: each talk is one situation with a few facts to use, so you never have to make up a story. 8 answers. Tap the mic (or Space) to answer, tap again to send.',
      'While recording, Cancel or Esc drops the take. When the time runs out the mic stops and keeps what you said: tap to send it, or cancel.',
      'On a phone the talk is one column and the buttons stay at the bottom; on a computer it is two columns (the talk left, your review right) with keys: Space answer, Enter next, R answer again, 1-3 versions, Esc cancel.',
      'You know when it ends: the last turn says "Last answer" so you can close the talk (thanks, next step, goodbye). Reach the goal early and you can keep going or End now.',
      'Each talk has a goal: use 2 (B1), 3 (B2) or 4 (C1) set phrases. At the end: Accuracy, Fluency and Phrases, each Strong, Good or Keep practicing, with the real numbers. No 0-100 score: it would come from AI judgment that changes from run to run.',
      'If the connection drops, the answer is sent again once by itself; if it still fails, Send again uses the same recording.',
      'The review opens on Natural (the way people really say it). Correct is your own words with the mistakes fixed, Level up has richer words. Explain the mistakes shows why.',
      'On iPhone, Recall and saying again use Gemini to hear you (the browser cannot there). You always see what was heard, or why nothing was.',
      'Stuck? opens all hints in one place: Ideas (what to talk about), Phrases (from the set), Time to think (ways to pause) and My idea (type it simply, get word groups). Never a full answer.',
      'The partner talks like a real person: a mood that fits the situation, feelings, short spoken replies, and the time of day. If you say something wrong, they say it back the right way, like people do, without stopping the talk. Short or hesitant answers get a kind push or a "No rush".',
      'They remember you: after each talk, a few facts you shared (plans, team, dates) are kept for that topic, and come up next time. The topic page shows them; Forget clears them.',
      'It is a conversation, not an interview: sometimes the other person shares something and waits for you to react, and once they ask you to ask them something. Ask them anything; they answer first.',
      'After each answer: your words with the mistakes marked. Say them the right way first, then Show answer. After that, answer again in your own words, or tap the mic and say the Natural version.',
      'I said it right hides a fix when the speech-to-text heard you wrong.',
      'Before the first answer, choose Show my mistakes after each answer or at the end. Once per talk the other person may disagree or misunderstand you (marked a surprise).',
      'At the end: phrases used, words per answer, words per minute, what to learn first and all your answers.',
      'Cancel (or Esc) drops the answer you are recording or that is being checked. Answer again throws away the last answer and asks the same line. End talk jumps to the summary.',
      'Leave a talk halfway and it goes on where you stopped next time, with no new AI call. New talk starts a fresh situation.',
      'Notes at the end (made once per talk): one thing to work on, phrases you could have used, better words, and Say it better: your weakest answers again, the natural way, from a short idea.',
      'Your fixes go into a mistake bank by type (verb tense, a/an/the...). A new talk starts with a short warm-up on your top types. 5 right in a row, on different days, and a type is done.',
      'A phrase you use in another talk without seeing it on the list counts as yours (Active).',
      'Got stuck in a real talk? Tap New in Speak and type what you wanted to say in the box, in any language. Practice these makes a topic where you have to say those things.',
      'Voices: Google Chirp 3 HD when it is on in the project, otherwise your browser voice. Each line is made once and kept.',
      'Drills (at the bottom of Speak): 60 · 45 · 30 asks one question 3 times with less time each round; compare words, speed, uh/um, and how many points of your first answer you kept.',
      'Read and retell: paste a Slack thread, a PR or an article, read it, hide it, then tell it. You see which key points you covered and a natural retell.',
      'Time Capsule: the same one-minute talk once a month, kept as audio. Play old months to hear your progress.',
      'My idea: type it in simple words and get 2-3 word groups to build the answer with. Never a full answer.',
      'Work topics like incidents and standups expect the main point first (BLUF); the interview expects Situation, Task, Action, Result (STAR). Long answers get a short note on order.',
      'Export to Anki (under the phrases) downloads the phrases you do not own yet, ready for /anki-import.',
      'Stuck for a second? Time to think shows natural ways to pause instead of uh or um. The summary counts your uh/um per answer.',
      'Keep the phrases that fit you. They go to your words, so they come back in Review. The list at the bottom of Words shows how far each one is in Speak.',
      'Busy day? Turn on Short talk before the first answer: 3 answers instead of 8.',
      'Talk this again (at the end) does the same situation again, then shows last time and now side by side.',
      'Meeting prep: when you make your own topic, Add your notes (an agenda, a ticket, what happened). The talk is built from your facts, and the notes stay on screen while you talk.',
      'Your topic, details and notes are checked before Make topic, and again on the server: an IP, an internal host, an account id, a card or long account number, a phone or an email blocks it until you remove it.',
      'Explain topics (in Work): explain infra to Dev & QE, risks to a PM, an outage to Business & Ops, or a change to managers and auditors. The partner is not from DevOps and stops you when a tech word gets in the way. The review checks that your first sentence says the impact for them, and marks a tech word they would not know.',
      'From navi: speak in noda › on the explain page opens Talk with that topic marked, or with a new topic form filled from your rewrite. Sign in first if asked; the link waits.',
    ],
  },
  {
    title: 'Lesson progress',
    lines: [
      'Listen shows how much of a lesson is done in Dictation and in Shadowing.',
      'Reset (in More) clears the progress of the current tab. Undo works for a few seconds.',
      'Finish the last line of a tab and its results open once; Results (in More) shows them again. Dictation: how many lines were right first time, and the words to hear again with the wrong letter marked. Shadowing: the main sounds of the lines you analyzed with Sounds, and the speaking check. Tap a row to go to its line.',
      'Results keep your first try of each line. Lines you finished before December 29, 2026 have none. Paragraphs are not counted.',
      'When both are done, noda offers to move the lesson to Trash, or to speak about it.',
      'Speak about it (in More) has two tabs. Retell: tell what you heard from memory, text hidden. A long lesson is cut into parts; pick one by its time.',
      'Talk: makes a Talk topic from the lesson (once; later it just opens). The talk is about the clip, and set 1 holds phrases from the lines you missed in dictation and the words you looked up. Make a new one after more practice. The clip text is under "The clip", closed at the start.',
    ],
  },
  {
    title: 'Review',
    lines: [
      'The big number is what waits today. Start review: a short daily review. Hear and write up to 6 dictation lines you missed (a line missed in the last 12 hours waits), think about up to 4 of your words, then fix up to 4 of your Talk mistakes. Skip moves on, and Review (top left) stops; what you did is saved. When it ends, you see how many lines and words were right.',
      'A line you write right comes back after 1, 3, 7 and 21 days. Right each time, and it leaves for good. If you needed a second try or the text, it starts again tomorrow. A new miss in Dictation also starts it again.',
      'After a wrong try you see the words you got right; the missed ones stay blank.',
      'Speaking and writing mistakes show a different example each time. One right answer a day counts, and 5 in a row finish that type.',
      'Under it are Mistakes, Words and Progress. Mistakes: your speaking and writing mistakes by type, and the dictation lines you wrote wrong most often, by lesson. Show all or only one kind.',
      'Tap a dictation line to hear it and write it again. Control plays it again. Right, and it waits for its next review day. A YouTube line plays in a small video, without captions.',
      'Progress: your speaking-check score by day, the sound habits that keep going wrong (for example elision · /t/), the words said wrong most, and this week\'s talks (minutes, words per minute).',
      'Under it are the last 12 weeks, one point a week. Talk mistakes per 100 words counts wrong grammar, wrong words and word-for-word Vietnamese, not English that is only less natural. A talk answer shows at most 3 fixes, so the real number can be higher. Weeks with under 100 words have no point.',
      'Dictation right first time shows after 3 weeks with at least 10 new lines each; Gaps have their own chart. Both count from December 29, 2026.',
      'Speaking checks from before December 29, 2026 are scored again with the new rules, so old scores look lower.',
    ],
  },
  {
    title: 'Words',
    lines: [
      'Words you want to use, not a list to learn by heart. They come from Keep on a word card, from the [Vietnamese] words in your writing, and from phrases you keep in Speak.',
      'Each review asks for something else. Remember: the sentence where you met it, with a gap. Decide: three new sentences, tap the ones where the word fits. Use: a small situation, and one sentence of your own. Bring back: another situation, and only the meaning, so the word has to come from you.',
      'The steps come after 1, 3, 7 and 21 days. A miss comes back tomorrow with another question; two in a row go one step back. After 4 misses noda asks if the word is worth keeping. A word that needs more than 4 reviews gets new sentences and situations, so you cannot answer from memory.',
      'Your own sentence is checked for one thing: does the word work there? You get a hint and fix it yourself once before an example is shown. noda does not rewrite your sentence.',
      'Use a word by yourself in Write or Speak and it goes one step up, once a day. It does not count when the word was on the screen, for example in the task, in a hint or in what the partner said.',
      'You learn up to 30 at a time. Drop the ones you do not need. Worth keeping? shows words you looked up or kept in Speak before.',
      'Tap a word on the page for its meaning, the words it goes with, the word it is mixed up with, and your own sentences.',
    ],
  },
  {
    title: 'Write',
    lines: [
      'Short texts for daily life and work. Twelve categories: life (friends, shops) and work (team chat, code review, incidents, on-call). The text you did not finish is at the top. Pick a task, or tap New to type your own topic in one line. Check my own text (in New) is for something you are really about to send.',
      'Start with Small steps: a task has 3 parts, and each part is only 1 or 2 sentences. A question says what to write in each part. Check and fix one part, then go to the next.',
      'Then Three parts (three small boxes, one check), Whole text (one box) and Free (only the situation, hints on a tap). noda offers another one when the last pieces were easy or hard. The English level is the one from Speak.',
      'Write alone first: nothing is suggested while you type. Don\'t know a word? Write it in Vietnamese inside [ ], like: My laptop is [bị kẹt]. The check gives you the English word (stuck). When you finish, that word goes to your words.',
      'The question is right above the box. Goals, phrases and your most common mistake are under the button. The check looks for that mistake first.',
      'From Three parts on, you read your text once more and tick the goals before the check. It may also point out words that sound like AI.',
      'The check marks at most 6 places. Fix each sentence yourself first. When a longer part does not sound right, the box opens without it, so you can say it in another way. Show the answer gives it; then you write that sentence once from memory.',
      'You can fix a sentence in your own way, with other words. noda reads your new sentence: Yours works too, or one thing left to fix in it. Keep mine is always there.',
      'Finished texts stay in Done, at the bottom of Write. Tap one to read it again, with What to remember under it: your mistakes, the new words, and what people often say.',
      'Goals: after your fixes you see what the text had to do, each Done or Missing, with a question to help you add it. It also tells you when a day, name or number is not the one in the task. In Small steps the goals are for all 3 parts together: you see them from part 1, and the check on them comes with part 3.',
      'The last version is yours to change. It may ask for a detail only you know; you can add it to the text or leave it. noda never writes the whole text for you.',
      'Write it again comes up when you needed the answer for half of the mistakes or more. You start from an empty box, then see both versions.',
      'Mistakes from writing go to the same list as the ones from Speak, and come back in Review. Delete removes the text with all its parts. Start over also deletes it, then opens the same task from part 1. The mistakes stay in your list.',
      'Drafts are saved while you type. My text stays on this device until you check it. Take out names of people and customers yourself: noda finds only things like emails, phone and card numbers.',
    ],
  },
  {
    title: 'Trash',
    lines: ['Deleted lessons go to Trash, at the bottom of Listen. Restore them, or remove them for good.'],
  },
  {
    title: 'Shortcuts',
    lines: [
      'For a keyboard. Keys for a lesson work when you are not typing.',
      'Space: play or pause.',
      '← and →: back or forward 5 seconds.',
      'Control: play the current line again.',
      'L or R: change how many times a line repeats.',
      '⌘1, ⌘2, ⌘3 (Ctrl on Windows): Listen, Shadowing, Dictation.',
      'H: hide or show captions (Listen and Shadowing).',
      'T: Vietnamese on or off.',
      'A: open or close Sounds (Shadowing, captions shown).',
      'Line by line, Enter: play the next line. In Shadowing it also marks the line done.',
      'Dictation box, Tab: show the next letter.',
      'Dictation box, Control: play the line again.',
      'Dictation box, Enter: next line, once this one is right.',
      'Paragraph box, Control: play the part again.',
      'Review typing box, Enter: check. Control: play again.',
      'Talk (computer), Space: start your answer, press again to send. Esc: cancel it.',
      'Talk review, Enter: next. R: answer again. 1, 2, 3: switch versions.',
      'Esc: close a window or menu, or cancel a rename.',
    ],
  },
];

export default function GuidePage() {
  return (
    <main className="h-dvh overflow-y-auto overflow-x-hidden overscroll-x-none">
      <div className="mx-auto w-full max-w-[38.5rem] space-y-8 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-10 md:pt-12">
        <PageHead title="Guide" back={<Back to="Today" href="/today/" />} />

        {BLOCKS.map((b) => (
          <section key={b.title} className="space-y-2">
            <Heading>{b.title}</Heading>
            <ul className="space-y-2">
              {b.lines.map((line) => (
                <li key={line} className="text-[15px] leading-relaxed text-gray-300">
                  {line}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
