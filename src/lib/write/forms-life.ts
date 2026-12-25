// noda - Write: tasks from daily life. See prompts.ts.
import type { Form } from './prompts';

export const LIFE_FORMS: Form[] = [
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
    id: 'thanks',
    group: 'people',
    goals: ['Say what you thank them for.', 'Say what it changed for you.', 'Keep it short and warm.'],
    outline: ['What they did', 'Why it mattered', 'What you wish or offer'],
    phrases: ['thanks again for', 'it meant a lot', "let's catch up"],
    prompts: [
      { id: 'thanks-gift', title: 'Thank someone for a gift', situation: 'A friend gave you something you really use. Thank them.' },
      { id: 'congrats', title: 'Congratulate a friend', situation: 'A friend got a new job. Send them a message.' },
      { id: 'thanks-stay', title: 'Thank your host', situation: 'You stayed at a friend\'s home for two nights. Thank them.' },
    ],
  },
  {
    id: 'sorry',
    group: 'people',
    goals: ['Say sorry for one clear thing.', 'Do not make excuses.', 'Say how you will fix it.'],
    outline: ['What you are sorry for', 'What happened', 'How you make it right'],
    phrases: ['sorry I missed', 'I should have', 'let me make it up to you'],
    prompts: [
      { id: 'sorry-birthday', title: 'You forgot a birthday', situation: 'You forgot a close friend\'s birthday. Message them two days later.' },
      { id: 'sorry-late', title: 'You came very late', situation: 'Your friend waited 40 minutes for you yesterday. Say sorry.' },
      { id: 'sorry-broke', title: 'You broke something', situation: 'You borrowed something from a friend and broke it. Tell them.' },
    ],
  },
  {
    id: 'family',
    group: 'people',
    goals: ['Say the news or the question first.', 'Give one detail.', 'Ask something back.'],
    outline: ['Your news or question', 'One detail', 'Your question for them'],
    phrases: ['just so you know', 'how is it going with', 'talk soon'],
    prompts: [
      { id: 'family-visit', title: 'Tell your family you are coming', situation: 'Tell your family when you come home for the holiday and how long you stay.' },
      { id: 'family-gift', title: 'Plan a gift together', situation: 'Ask your brother or sister to buy a gift for your parents with you.' },
      { id: 'check-in', title: 'Check on a friend', situation: 'A friend has been sick this week. Ask how they are and offer help.' },
    ],
  },
  {
    id: 'complain',
    group: 'services',
    channel: 'email',
    goals: ['Say what is wrong in the first line.', 'Give the date and the facts.', 'Say what you want them to do.'],
    outline: ['The problem', 'The facts', 'What you want'],
    phrases: ['I am writing about', 'it still does not', 'could you send me'],
    prompts: [
      { id: 'refund', title: 'Ask for a refund', situation: 'You bought something online and it does not work. Write to the shop.', facts: ['Headphones, bought last week', 'The left side has no sound', 'You charged them twice', 'You want your money back'] },
      { id: 'late-parcel', title: 'A parcel that did not come', situation: 'Your parcel is late. Write to the shop.', facts: ['Ordered 12 days ago', 'The page says "delivered"', 'Your neighbors do not have it', 'You need it before Friday'] },
      { id: 'internet-down', title: 'Your home internet is slow', situation: 'Write to your internet company.', facts: ['Slow every evening since Sunday', 'You restarted the router', 'You work from home', 'You want someone to come'] },
      { id: 'wrong-charge', title: 'A charge you do not know', situation: 'You see a wrong charge from the gym. Write to them.', facts: ['You left the gym in October', 'They took money again in November', 'You have the email that says you left', 'You want it back'] },
    ],
  },
  {
    id: 'arrange',
    group: 'services',
    channel: 'email',
    goals: ['Say what you need.', 'Give two times that work for you.', 'Ask one clear question.'],
    outline: ['What you need', 'Times or details', 'Your question'],
    phrases: ['I would like to', 'either day works', 'do I need to bring'],
    prompts: [
      { id: 'landlord-repair', title: 'Ask for a repair at home', situation: 'Something at home is broken. Write to your landlord.', facts: ['Water drips under the kitchen sink', 'Started two days ago', 'You put a bucket there', 'You are home after 6 pm'] },
      { id: 'move-doctor', title: 'Move a doctor visit', situation: 'You cannot come to your doctor visit. Write to the clinic.', facts: ['Visit on Tuesday at 9', 'You have to work', 'Thursday or Friday morning is fine', 'It is a yearly check'] },
      { id: 'hotel', title: 'Ask a hotel something', situation: 'You booked a hotel. Write to ask about your arrival.', facts: ['Two nights from 14 March', 'Your flight lands at 11 pm', 'You want a quiet room', 'You ask about breakfast'] },
      { id: 'class', title: 'Ask about a class', situation: 'You want to join a class near you. Write to ask about it.', facts: ['An evening swimming class', 'You are a beginner', 'You are free on Monday and Wednesday', 'You want to try it once first'] },
    ],
  },
];
