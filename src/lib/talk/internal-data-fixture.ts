// One table of cases for every copy of findInternalData (navi client, navi functions,
// and noda from PLAN-explain.md P4). Copy this file as is when another app needs it.

export const INTERNAL_DATA_CASES: readonly [text: string, found: readonly string[]][] = [
  ['Our deploy is slow and reviews take long.', []],
  ['The box at 10.20.3.4 times out', ['an IP address']],
  ['role arn:aws:iam::123456789012:role/pay', ['an ARN with an account id']],
  ['account 123456789012 has a bad SCP', ['a 12-digit account id']],
  ['key AKIAABCDEFGHIJKLMNOP leaked', ['an access key']],
  ['call pay-core.svc.internal now', ['an internal host name']],
  ['host ip-10-0-1-23 is down', ['a server host name']],
  ['ask minh@bank.com', ['an email address']],
  ['upgrade next@16.0.1 and node@18.x', []],
  // Cards: Luhn-valid numbers in one run or in groups; a random 16 digits is a long number.
  ['card 4111 1111 1111 1111 failed', ['a card number']],
  ['card 4111-1111-1111-1111 failed', ['a card number']],
  ['pan 5555555555554444 declined', ['a card number']],
  ['amex 3782 822463 10005', ['a card number']],
  ['ref 1234567890123456 failed', ['a long account number']],
  // A number at the end of a sentence still counts.
  ['Payment failed for card 4111 1111 1111 1111.', ['a card number']],
  ['The SCP is on account 123456789012.', ['a 12-digit account id']],
  ['Customer 9704123456. Call +84 912 345 678.', ['a long account number', 'a phone number']],
  // Account and customer numbers: 10 or more digits.
  ['account 0123456789 is locked', ['a phone number']],
  ['account 9704123456 is locked', ['a long account number']],
  ['customer 12345678901 called', ['a long account number']],
  // Phones.
  ['call +84 912 345 678', ['a phone number']],
  ['call +84912345678', ['a phone number']],
  ['call +1-555-123-4567', ['a phone number']],
  ['call 0912 345 678', ['a phone number']],
  ['call (555) 123-4567', ['a phone number']],
  // Pasted text: non-breaking and zero-width spaces, full-width digits; a 19-digit card in 5 groups.
  ['card 4111\u00a01111\u00a01111\u00a01111', ['a card number']],
  ['call +84\u00a0912\u200b345 678', ['a phone number']],
  ['card \uff14\uff11\uff11\uff11 1111 1111 1111', ['a card number']],
  ['card 6011 0009 9013 9424 009', ['a card number']],
  // Stricter on purpose: an epoch time in ms looks like an account number.
  ['at 1796171650209 the pod restarted', ['a long account number']],
  // Safe: versions, dates, times, short numbers, durations, ports.
  ['upgrade from 2.13.9 to 2.14.0, 500 errors', []],
  ['on 2026-12-02 at 10:05, p95 went to 2000 ms', []],
  ['3% of 120000 payments failed in 40 minutes', []],
  ['port 8443 and pool 100/100 after v42', []],
  ['arn:aws:s3:::bucket', []],
  ['errors went +120000 in an hour', []],
];
