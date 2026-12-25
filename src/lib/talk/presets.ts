// noda - Talk: built-in topics, from work and DevOps to everyday life. Phrases and
// situations are made by the talkTopic function on first open.

export const TALK_CATEGORIES = ['Work', 'DevOps, SRE', 'Explain it simply', 'Daily life', 'Friends', 'Family', 'Travel'] as const;
export type TalkCategory = (typeof TALK_CATEGORIES)[number];

export type TalkPreset = { id: string; category: TalkCategory; title: string; description: string };

export const TALK_PRESETS: TalkPreset[] = [
  { id: 'incident', category: 'DevOps, SRE', title: 'Production incident', description: 'Report an outage on a call: impact, cause, the fix and next steps.' },
  { id: 'on-call', category: 'DevOps, SRE', title: 'On-call handover', description: 'Hand over alerts, open issues and risks to the next on-call person.' },
  { id: 'postmortem', category: 'DevOps, SRE', title: 'Postmortem meeting', description: 'Walk through a timeline, root cause and action items without blame.' },
  { id: 'pipeline', category: 'DevOps, SRE', title: 'Broken CI/CD pipeline', description: 'Explain why builds or deploys fail and what you are doing about it.' },
  { id: 'standup', category: 'Work', title: 'Daily standup', description: 'Say what you did, what you do today and what blocks you.' },
  { id: 'change', category: 'DevOps, SRE', title: 'Plan a risky change', description: 'Propose an infra change, its risks, rollback plan and timing.' },
  { id: 'dev-request', category: 'DevOps, SRE', title: 'Requests from developers', description: 'Answer, push back on or plan requests for access, environments or tools.' },
  { id: 'one-on-one', category: 'Work', title: '1:1 with your manager', description: 'Talk about your work, blockers, growth and feedback.' },
  { id: 'interview', category: 'Work', title: 'Job interview', description: 'Introduce yourself and explain past systems, tools and choices.' },
  { id: 'planning', category: 'Work', title: 'Sprint planning', description: 'Say how big a task is, what comes first and what will not fit.' },
  { id: 'demo', category: 'Work', title: 'Show your work in a demo', description: 'Show what you built, why it helps and answer questions.' },
  { id: 'disagree-work', category: 'Work', title: 'Disagree in a meeting', description: 'Share another view on a plan, give a reason and agree on a next step.' },
  { id: 'feedback', category: 'Work', title: 'Give and get feedback', description: 'Tell a teammate what went well and what to change, and take the same from them.' },
  { id: 'raise', category: 'Work', title: 'Talk about your salary', description: 'Ask for a raise with examples and answer hard questions.' },
  { id: 'new-job', category: 'Work', title: 'First week in a new team', description: 'Introduce yourself, ask how things work and who does what.' },

  { id: 'alerts', category: 'DevOps, SRE', title: 'Too many alerts', description: 'Talk about noisy alerts, which ones matter and what to turn off.' },
  { id: 'slow-service', category: 'DevOps, SRE', title: 'A slow service', description: 'Go through graphs and logs with a teammate to find why a service is slow.' },
  { id: 'k8s', category: 'DevOps, SRE', title: 'Kubernetes problems', description: 'Talk about pods that restart, memory limits and nodes with no space.' },
  { id: 'terraform', category: 'DevOps, SRE', title: 'Terraform review', description: 'Go through a plan, manual changes and what could be deleted.' },
  { id: 'release', category: 'DevOps, SRE', title: 'Release day', description: 'Decide to go or wait, watch the first users and roll back if needed.' },
  { id: 'slo', category: 'DevOps, SRE', title: 'Agree on an SLO', description: 'Agree with a team how reliable a service must be and what happens when it is not.' },
  { id: 'capacity', category: 'DevOps, SRE', title: 'Get ready for more traffic', description: 'Plan for a big sale: load tests, limits and who is on call.' },
  { id: 'cloud-cost', category: 'DevOps, SRE', title: 'Cut the cloud bill', description: 'Find what costs the most and agree on what to turn off or make smaller.' },
  { id: 'migration', category: 'DevOps, SRE', title: 'Move to a new platform', description: 'Plan a move step by step: who goes first, the risks and the way back.' },
  { id: 'db-restore', category: 'DevOps, SRE', title: 'Restore a database', description: 'Talk through a restore test: how long it takes and what data you could lose.' },
  { id: 'security-fix', category: 'DevOps, SRE', title: 'An urgent security fix', description: 'Agree on what to patch first, how fast and who must know.' },
  { id: 'access-secrets', category: 'DevOps, SRE', title: 'Access and secrets', description: 'Talk about who can see production, old keys and a leaked password.' },
  { id: 'monitoring', category: 'DevOps, SRE', title: 'Choose a monitoring tool', description: 'Compare two tools, their cost and how the team would move.' },
  { id: 'design-review', category: 'DevOps, SRE', title: 'System design review', description: 'Present a design, answer hard questions and explain what you gave up.' },
  { id: 'devops-interview', category: 'DevOps, SRE', title: 'DevOps interview: technical part', description: 'Explain how you would debug, deploy and scale a system.' },
  { id: 'ai-ops', category: 'DevOps, SRE', title: 'AI tools in operations', description: 'Talk about using AI for alerts and scripts, and where a person must check.' },

  // Explain infra to people outside DevOps (navi links here with #preset=).
  { id: 'explain-dev-qe', category: 'Explain it simply', title: 'Explain infra to Dev & QE', description: 'Explain an infra, CI or AWS issue to app devs or QE clearly without deep ops jargon.' },
  { id: 'explain-pm', category: 'Explain it simply', title: 'Explain risks and delays to PM', description: 'Give a PM timeline impact, options and next update without getting lost in tech details.' },
  { id: 'explain-business', category: 'Explain it simply', title: 'Explain an outage to Business & Ops', description: 'Tell bankers, ops or business leads what happened to customers, money and next steps.' },
  { id: 'explain-exec-audit', category: 'Explain it simply', title: 'Explain a change or risk to Managers', description: 'Present blast radius, safety controls and rollback plans calmly to leads or auditors.' },
  { id: 'explain-qe', category: 'Explain it simply', title: 'Explain a broken test environment to QE', description: 'Say why tests fail, if it is the app or the environment, and when they can test again.' },
  { id: 'explain-dev', category: 'Explain it simply', title: 'Explain a platform change to developers', description: 'Say what changes in their deploys, what they must do and by when.' },
  { id: 'explain-vendor', category: 'Explain it simply', title: 'Explain a problem to a vendor', description: 'Describe what fails, show it is on their side and agree on a date for a fix.' },
  { id: 'explain-stakeholders', category: 'Explain it simply', title: 'Update stakeholders on a project', description: 'Say if you are on track, what changed and what you need them to decide.' },
  { id: 'explain-finance', category: 'Explain it simply', title: 'Explain the cloud bill to Finance', description: 'Say why the cost went up, what is worth it and how you will cut it.' },
  { id: 'explain-support', category: 'Explain it simply', title: 'Help Customer Support during an outage', description: 'Tell them what customers see, what to answer and when you update them.' },
  { id: 'explain-sales', category: 'Explain it simply', title: 'Explain limits to Sales', description: 'Say what the system can do for a new customer and what must not be promised.' },
  { id: 'explain-client', category: 'Explain it simply', title: 'Talk to a client after an outage', description: 'Say sorry, say what happened in plain words and what you will change.' },
  { id: 'explain-security', category: 'Explain it simply', title: 'Answer a security team', description: 'Say who has access, how you protect the data and what you still need to fix.' },
  { id: 'explain-job', category: 'Explain it simply', title: 'Explain your job to anyone', description: 'Say what DevOps and SRE do, with an example from everyday life.' },

  { id: 'doctor', category: 'Daily life', title: 'At the doctor', description: 'Describe how you feel, answer questions and ask about treatment.' },
  { id: 'return-item', category: 'Daily life', title: 'Return something you bought', description: 'Explain the problem with an item and ask for a refund or swap.' },
  { id: 'restaurant', category: 'Daily life', title: 'Eating out', description: 'Book a table, order, ask about dishes and sort out a wrong order.' },
  { id: 'landlord', category: 'Daily life', title: 'Talk to your landlord', description: 'Report a repair, ask about rent and agree on a time.' },
  { id: 'phone-plan', category: 'Daily life', title: 'Call customer service', description: 'Fix a bill, change a plan or cancel a service on the phone.' },

  { id: 'small-talk', category: 'Friends', title: 'Small talk', description: 'Weekend, weather, news and casual chat with someone you know a little.' },
  { id: 'catch-up', category: 'Friends', title: 'Catch up with a friend', description: 'Share what is new in your life and ask about theirs.' },
  { id: 'weekend-plans', category: 'Friends', title: 'Make weekend plans', description: 'Suggest plans, agree on a time and place, or say no nicely.' },
  { id: 'new-people', category: 'Friends', title: 'Meet new people', description: 'Introduce yourself at a party or event and keep the talk going.' },
  { id: 'disagree-friend', category: 'Friends', title: 'Disagree with a friend', description: 'Share a different opinion kindly and find a middle ground.' },

  { id: 'family-plans', category: 'Family', title: 'Plan with your partner', description: 'Talk about money, chores, holidays or a big decision at home.' },
  { id: 'family-dinner', category: 'Family', title: 'Family dinner', description: 'Talk about your day, share news and ask about everyone else.' },
  { id: 'kids-school', category: 'Family', title: 'Meet a teacher', description: 'Ask how your child is doing and talk about worries at school.' },

  { id: 'airport', category: 'Travel', title: 'Airport problems', description: 'Check in, handle a delay, a missed flight or lost bag.' },
  { id: 'hotel', category: 'Travel', title: 'Hotel check-in and complaints', description: 'Check in, ask for things and complain politely about your room.' },
  { id: 'directions', category: 'Travel', title: 'Ask for help in a new city', description: 'Ask for directions, tickets and local tips.' },
];

/** Firestore id of a preset topic: one copy per level. */
export function presetTopicId(presetId: string, level: string): string {
  return `${presetId}-${level.toLowerCase()}`;
}

/** "Surprise me": any topic from any category. */
export function randomPreset(random: () => number = Math.random): TalkPreset {
  return TALK_PRESETS[Math.floor(random() * TALK_PRESETS.length)];
}

export const isExplainPreset = (id?: string): boolean => !!id && id.startsWith('explain-');
