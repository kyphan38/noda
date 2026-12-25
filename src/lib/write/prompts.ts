// noda - Write: built-in tasks. A form (say you are late, a bug ticket...) holds the goals,
// the outline and useful phrases; its prompts are different situations for the same form.
// Every text here goes through findSmells in a test.
import type { WriteChannel, WriteHelp, Writing } from './types';

export type WriteGroup = 'daily' | 'messages' | 'tech';
export const WRITE_GROUPS: { id: WriteGroup; label: string }[] = [
  { id: 'daily', label: 'Daily life' },
  { id: 'messages', label: 'Slack and email' },
  { id: 'tech', label: 'PR, ticket, incident' },
];

export const HELP_LEVELS: { id: WriteHelp; label: string }[] = [
  { id: 1, label: 'Small steps' },
  { id: 2, label: 'Three parts' },
  { id: 3, label: 'Whole text' },
  { id: 4, label: 'Free' },
];

type Form = {
  id: string;
  group: WriteGroup;
  channel?: WriteChannel;
  goals: string[];
  outline: [string, string, string];
  phrases: string[];
  prompts: { id: string; title: string; situation: string; facts?: string[] }[];
};

export type WritePrompt = Form['prompts'][number] & Pick<Form, 'group' | 'channel' | 'goals' | 'outline' | 'phrases'> & { form: string };

const FORMS: Form[] = [
  {
    id: 'story',
    group: 'daily',
    goals: ['Say when and where it happened.', 'Give one real detail, like a name or a number.', 'Say how you felt.'],
    outline: ['When and where', 'What happened', 'How it ended'],
    phrases: ['it turned out that', 'in the end', 'I ended up'],
    prompts: [
      { id: 'annoyed', title: 'Something small that annoyed you', situation: 'Tell a friend about one small thing that annoyed you this week.' },
      { id: 'good-moment', title: 'A good moment today', situation: 'Tell a friend about one nice moment from today, even a tiny one.' },
      { id: 'went-wrong', title: 'A plan that went wrong', situation: 'Tell a friend about a time when you had a plan and it did not work out.' },
      { id: 'helped', title: 'Somebody helped you', situation: 'Tell a friend about a time when someone helped you.' },
    ],
  },
  {
    id: 'opinion',
    group: 'daily',
    goals: ['Say what you think in the first sentence.', 'Give one reason from your own life.', 'Say when you would change your mind.'],
    outline: ['What you think', 'Why, with an example', 'When it is different'],
    phrases: ["I'd rather", 'it depends on', 'to be fair'],
    prompts: [
      { id: 'office-home', title: 'Office or home?', situation: 'A friend asks where you work better, at the office or at home. Answer.' },
      { id: 'phone-dinner', title: 'Phones at dinner', situation: 'Your family uses phones during dinner. Say what you think about it.' },
      { id: 'worth-money', title: 'Worth the money', situation: 'Tell a friend about something you bought. Was it worth the money?' },
    ],
  },
  {
    id: 'describe',
    group: 'daily',
    goals: ['Pick one place, person or thing, not many.', 'Use two details a stranger could picture.', 'Say why it matters to you.'],
    outline: ['What or who it is', 'Two details', 'Why you like it'],
    phrases: ['the first thing you notice', 'it reminds me of', "I can't imagine"],
    prompts: [
      { id: 'cafe', title: 'A place you go to often', situation: 'Describe a place near your home that you go to often.' },
      { id: 'dish', title: 'Food you miss', situation: 'Describe a dish you miss when you are away from home.' },
      { id: 'friend', title: 'An old friend', situation: 'Describe a friend you have known for a long time.' },
    ],
  },
  {
    id: 'invite',
    group: 'daily',
    goals: ['Say what, when and where.', 'Make it easy to say no.', 'End with one clear question.'],
    outline: ['What you want to do', 'Time and place', 'Your question'],
    phrases: ['are you up for', 'no worries if not', 'let me know by'],
    prompts: [
      { id: 'weekend', title: 'Plans for the weekend', situation: 'Message a friend to do something together this weekend.' },
      { id: 'move-dinner', title: 'Move a dinner', situation: 'You cannot make dinner with a friend on Friday. Message them and offer another day.' },
      { id: 'visit', title: 'Visit a friend', situation: 'You will be in the city of an old friend next month. Ask if you can meet.' },
      { id: 'neighbor', title: 'Ask your neighbor', situation: 'You are away for a week. Ask your neighbor to water your plants.' },
    ],
  },
  {
    id: 'slack-late',
    group: 'messages',
    channel: 'slack',
    goals: ['Put the new date first.', 'Give the reason in one line.', 'Say what you do next.'],
    outline: ['The new date', 'Why', 'What you do now'],
    phrases: ['running late on', 'I should have it by', "I'll post an update"],
    prompts: [
      { id: 'late-migration', title: 'Your work is late', situation: 'Tell your team on Slack that your task will be late.', facts: ['Move the build cache to a new server', 'Planned for today, now Thursday', 'The copy took 9 hours, not 3', 'Old cache still works'] },
      { id: 'late-review', title: 'A review you did not do', situation: 'You promised a review and did not do it. Message your teammate on Slack.', facts: ['Review of the login change', 'Promised yesterday', 'You were on call all day', 'You can do it at 2 pm'] },
      { id: 'late-meeting', title: 'You will miss a meeting', situation: 'Tell your team on Slack that you will miss a meeting.', facts: ['Planning meeting at 10', 'You have a doctor visit', 'Back at 11:30', 'Your notes are in the ticket'] },
    ],
  },
  {
    id: 'slack-help',
    group: 'messages',
    channel: 'slack',
    goals: ['Say what you want in the first line.', 'Say what you already tried.', 'Ask one question they can answer fast.'],
    outline: ['What you need', 'What you tried', 'Your question'],
    phrases: ["I'm stuck on", 'so far I tried', 'do you know who'],
    prompts: [
      { id: 'help-access', title: 'Ask for access', situation: 'Ask another team on Slack for access to something you need.', facts: ['Read access to the staging logs', 'You are looking for slow requests', 'The access page shows an error', 'You need it before Wednesday'] },
      { id: 'help-build', title: 'Ask about a broken build', situation: 'A build fails and you do not know why. Ask a teammate on Slack.', facts: ['Fails only on the main branch', 'Started after lunch', 'You cleared the cache', 'The error says "disk full"'] },
      { id: 'help-old-script', title: 'Ask about an old script', situation: 'You found an old script and want to delete it. Ask the person who wrote it on Slack.', facts: ['A cleanup script from 2023', 'It still runs every night', 'Nobody reads the result', 'You want to delete it on Friday'] },
    ],
  },
  {
    id: 'decline',
    group: 'messages',
    channel: 'slack',
    goals: ['Say no clearly, early in the message.', 'Give a real reason.', 'Offer one other way.'],
    outline: ['Your answer', 'The reason', 'What you can do instead'],
    phrases: ["I can't take this on", 'what I can do is', 'would it help if'],
    prompts: [
      { id: 'no-friday', title: 'Say no to a Friday deploy', situation: 'A developer wants to deploy late on Friday. Say no on Slack.', facts: ['They ask for 5 pm on Friday', 'Two people are away', 'Rollback takes 40 minutes', 'Monday at 9 is free'] },
      { id: 'no-extra', title: 'Say no to extra work', situation: 'A colleague asks you to take one more task this week. Say no on Slack.', facts: ['They need a new dashboard', 'You finish an upgrade this week', 'You are free from Tuesday', 'There is an old dashboard they could copy'] },
      { id: 'no-admin', title: 'Say no to admin rights', situation: 'A developer asks for admin rights in production. Say no on Slack.', facts: ['They want to read one setting', 'Admin rights need a review', 'You can read it for them now', 'A read-only role exists'] },
    ],
  },
  {
    id: 'email-request',
    group: 'messages',
    channel: 'email',
    goals: ['Say what you need in the first two sentences.', 'Give a date.', 'Say what happens if nothing changes.'],
    outline: ['What you need and by when', 'Why it matters', 'The next step'],
    phrases: ['could you please', 'we need this by', 'if that does not work'],
    prompts: [
      { id: 'mail-vendor', title: 'Ask a vendor to fix a bill', situation: 'Write an email to a vendor about a wrong bill.', facts: ['The October bill is too high', 'It counts 60 users, you have 45', 'You pay on the 5th', 'You need a new bill'] },
      { id: 'mail-window', title: 'Ask for downtime', situation: 'Write an email to another team to agree on a time for downtime.', facts: ['Database upgrade', '20 minutes of downtime', 'You suggest Sunday at 6 am', 'The old version ends in March'] },
    ],
  },
  {
    id: 'email-news',
    group: 'messages',
    channel: 'email',
    goals: ['Put the change in the first sentence.', 'Say what the reader has to do.', 'Say who can answer questions.'],
    outline: ['What changes and when', 'What they need to do', 'Where to ask'],
    phrases: ['starting on', 'you do not need to', 'if something breaks'],
    prompts: [
      { id: 'mail-vpn', title: 'Tell people about a new tool', situation: 'Write an email to the whole office about a new VPN app.', facts: ['The old app stops on 1 December', 'Installing takes 5 minutes', 'Same password as before', 'Help desk opens at 8'] },
      { id: 'mail-manager', title: 'A weekly update to your manager', situation: 'Write a short email to your manager about your week.', facts: ['Backups now run every hour', 'One restore test failed', 'You fix that next week', 'You need a decision about storage cost'] },
    ],
  },
  {
    id: 'pr',
    group: 'tech',
    channel: 'pr',
    goals: ['Say what changed in one line.', 'Say why, with the real problem.', 'Say how you tested it.'],
    outline: ['What changed', 'Why', 'How you tested it'],
    phrases: ['this change', 'before this,', 'to test it, I'],
    prompts: [
      { id: 'pr-retry', title: 'PR: retry failed uploads', situation: 'Write the description of a pull request.', facts: ['Uploads now try 3 times', 'About 2% failed on slow networks', 'Tested with the network cut for 5 seconds', 'No change to the API'] },
      { id: 'pr-image', title: 'PR: a smaller Docker image', situation: 'Write the description of a pull request.', facts: ['Image goes from 1.2 GB to 300 MB', 'Deploys waited 4 minutes to download it', 'Build tools are now left out', 'Staging has run it since Monday'] },
      { id: 'pr-alert', title: 'PR: remove a noisy alert', situation: 'Write the description of a pull request.', facts: ['Removes the CPU alert', 'It rang 31 times last month', 'Nobody had to act on it', 'The slow response alert stays'] },
    ],
  },
  {
    id: 'bug',
    group: 'tech',
    channel: 'ticket',
    goals: ['Say what you saw and what you expected.', 'Give the steps to see it.', 'Say who it hurts.'],
    outline: ['The problem', 'Steps', 'Who it hurts'],
    phrases: ['it should', 'instead, it', 'this happens when'],
    prompts: [
      { id: 'bug-export', title: 'Bug: empty export', situation: 'Write a bug ticket for the team that owns the reports page.', facts: ['The CSV export is empty', 'Only for dates before July', 'The page itself shows the rows', 'Finance needs it every Monday'] },
      { id: 'bug-login', title: 'Bug: logged out too often', situation: 'Write a bug ticket for the team that owns the login.', facts: ['Logged out after 5 minutes', 'Should be 8 hours', 'Only in Safari', 'Started with the last release'] },
      { id: 'bug-disk', title: 'Bug: logs fill the disk', situation: 'Write a bug ticket for the team that owns a service.', facts: ['The service writes 20 GB of logs a day', 'It prints every request twice', 'The disk was full on Tuesday', 'You deleted old logs by hand'] },
    ],
  },
  {
    id: 'task',
    group: 'tech',
    channel: 'ticket',
    goals: ['Say what is needed and why.', 'Say what done looks like.', 'Leave out what is not needed now.'],
    outline: ['What is needed', 'Why now', 'What done looks like'],
    phrases: ['we need to', 'this is done when', 'not part of this'],
    prompts: [
      { id: 'task-backup', title: 'Ticket: test the backups', situation: 'Write a ticket for a teammate.', facts: ['Nobody has tested a restore this year', 'Restore one database to a test server', 'Write down how long it takes', 'An audit comes in February'] },
      { id: 'task-upgrade', title: 'Ticket: upgrade the cluster', situation: 'Write a ticket for a teammate.', facts: ['Kubernetes is two versions behind', 'Support ends in 8 weeks', 'Start with staging', 'Production is a separate ticket'] },
      { id: 'task-certs', title: 'Ticket: certificate reminders', situation: 'Write a ticket for a teammate.', facts: ['A certificate ran out last week', 'The site was down for 25 minutes', 'Send a warning 30 days before', 'There are 14 certificates'] },
    ],
  },
  {
    id: 'incident-now',
    group: 'tech',
    channel: 'incident',
    goals: ['Start with what users see.', 'Say what you are doing now.', 'Give the time of the next update.'],
    outline: ['What is broken, for whom', 'What you are doing', 'Next update'],
    phrases: ['users cannot', 'we are looking into', 'next update at'],
    prompts: [
      { id: 'inc-payments', title: 'Incident: payments fail', situation: 'Payments are failing now. Write an update for the whole company.', facts: ['About 1 in 5 payments fails', 'Since 14:10', 'You are rolling back the last release', 'Next update at 15:00'] },
      { id: 'inc-slow', title: 'Incident: the site is slow', situation: 'The site is slow now and you do not know why. Write an update.', facts: ['Pages take 10 seconds', 'Only for users in Asia', 'No release today', 'Two people are checking the network'] },
      { id: 'inc-email', title: 'Incident: emails are stuck', situation: 'Emails to customers are not going out. Write an update.', facts: ['4,000 emails are waiting', 'None are lost', 'The mail provider has a problem', 'You check again in 30 minutes'] },
    ],
  },
  {
    id: 'incident-over',
    group: 'tech',
    channel: 'incident',
    goals: ['Say it is over and how long it took.', 'Give the cause in plain words.', 'Say one thing you will change.'],
    outline: ['It is fixed, how long it lasted', 'The cause', 'What you will change'],
    phrases: ['it was caused by', 'it is back to normal', 'to stop this from'],
    prompts: [
      { id: 'over-release', title: 'After an incident: a bad release', situation: 'The problem is fixed. Write the last update.', facts: ['Payments failed for 42 minutes', 'A setting was missing in the new release', 'Rolled back at 14:52', 'You will add a check before each deploy'] },
      { id: 'over-disk', title: 'After an incident: a full disk', situation: 'The problem is fixed. Write the last update.', facts: ['Search was down for 18 minutes', 'A disk was full of old files', 'You deleted them', 'You will add an alert at 80%'] },
    ],
  },
];

export const WRITE_PROMPTS: WritePrompt[] = FORMS.flatMap(({ id, prompts, ...form }) => prompts.map((p) => ({ ...p, ...form, form: id })));

export const findPrompt = (id: string | undefined): WritePrompt | undefined => WRITE_PROMPTS.find((p) => p.id === id);

/** A task from the learner's own line: a plain outline that fits most messages, and no phrases. */
export const ownTask = (topic: string, id: string, group: WriteGroup): WritePrompt => ({
  id,
  form: 'own',
  group,
  title: topic,
  situation: 'Your own topic.',
  goals: ['Say the main thing first.', 'Give one real detail.', 'Leave out what the reader does not need.'],
  outline: ['The main thing', 'One detail or the reason', 'What comes next, or how it ended'],
  phrases: [],
});

/** The task of a piece: a built-in one, or the learner's own topic. */
export const taskOf = (w: Pick<Writing, 'promptId' | 'topic' | 'kind'>): WritePrompt | undefined =>
  findPrompt(w.promptId) ?? (w.topic && w.promptId ? ownTask(w.topic, w.promptId, w.kind === 'daily' ? 'daily' : 'messages') : undefined);

/**
 * The task as one text: kept on the piece and sent with the check. For one small part it
 * says so, with the end of what is already there, so the check does not ask for the rest.
 */
export function promptTextOf(p: WritePrompt, step?: number, prior = ''): string {
  const task = [`${p.title}. ${p.situation}`, ...(p.facts ? [`Facts: ${p.facts.join('; ')}.`] : [])].join(' ');
  if (step === undefined) return task;
  const before = prior ? ` Already written: "${prior.slice(-250)}"` : '';
  return `${task} This is only part ${step + 1} of ${p.outline.length}: ${p.outline[step]}. One or two sentences are enough; the other parts are not missing.${before}`;
}

/** Parts go on one line in a chat, and on their own lines in an email, a PR or a ticket. */
export const joinParts = (parts: readonly string[], channel?: WriteChannel) =>
  parts.map((t) => t.trim()).filter(Boolean).join(channel === undefined || channel === 'slack' ? ' ' : '\n');
