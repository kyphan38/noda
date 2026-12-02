// Signs of real company or customer data in text the learner sends to AI.
// The learner works at a bank: internal names, card and account numbers must never
// leave their machine. Copied from navi/functions/src/internalData.ts; the same code as
// src/lib/talk/internal-data.ts in this app (src/lib/talk/internal-data.test.ts keeps them equal).

/** Luhn checksum, the check digit rule of card numbers. */
function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/** What was found, as short phrases for the UI. Empty when the text looks safe. */
export function findInternalData(raw: string): string[] {
  // Pasted text can hold full-width digits and non-breaking or zero-width spaces.
  const text = raw.normalize('NFKC').replace(/[\s\u200b-\u200d\u2060]+/g, ' ');
  const found: string[] = [];
  if (/\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(text)) found.push('an IP address');
  if (/arn:aws[a-z-]*:[a-z0-9-]*:[a-z0-9-]*:\d{12}:/i.test(text)) found.push('an ARN with an account id');
  else if (/(?<![\d.])\d{12}(?!\d|\.\d)/.test(text)) found.push('a 12-digit account id');
  if (/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/.test(text)) found.push('an access key');
  if (/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:internal|local|corp|lan|intra)\b/i.test(text)) found.push('an internal host name');
  if (/\bip-\d{1,3}-\d{1,3}-\d{1,3}-\d{1,3}\b/i.test(text)) found.push('a server host name');
  // The domain ends in letters, so "next@16.0.1" (a package version) is not an email.
  if (/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/i.test(text)) found.push('an email address');

  // Card numbers: 13-19 digits in one run, or in groups split by spaces or dashes.
  const cardRuns = [...text.matchAll(/(?<![\d.-])(?:\d{13,19}|\d{4}[ -]\d{4,6}[ -]\d{4,5}(?:[ -]\d{1,4}){0,2})(?!\d|[.-]\d)/g)].map((m) => m[0].replace(/\D/g, ''));
  const cards = new Set(cardRuns.filter((d) => d.length >= 13 && d.length <= 19 && luhn(d)));
  if (cards.size) found.push('a card number');

  // Other runs of 10+ digits: account or customer numbers (12 digits is reported above).
  // A local phone number (0 then 9-10 digits) counts as a phone, not an account.
  let phone = false;
  let long = false;
  for (const m of text.matchAll(/(?<![\d.+])\d{10,}(?!\d|\.\d)/g)) {
    const d = m[0];
    if (d.length === 12 || cards.has(d)) continue;
    if (/^0[1-9]\d{8,9}$/.test(d)) phone = true;
    else long = true;
  }
  if (long) found.push('a long account number');

  if (
    // International: at least 8 digits, so "+120000 errors" is not a phone.
    [...text.matchAll(/(?<![\w+])\+\d{1,3}[ -]?\(?\d{1,4}\)?(?:[ -]?\d{2,4}){2,4}(?!\d|\.\d)/g)].some((m) => m[0].replace(/\D/g, '').length >= 8) ||
    /(?<![\d.])0\d{2,3}[ -]\d{3}[ -]\d{3,4}(?!\d|\.\d)/.test(text) ||
    /\(\d{3}\) ?\d{3}-\d{4}\b/.test(text)
  ) {
    phone = true;
  }
  if (phone) found.push('a phone number');
  return found;
}
