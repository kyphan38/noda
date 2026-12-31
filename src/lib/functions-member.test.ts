import { describe, expect, it } from 'vitest';

import { mayUse } from '../../functions/src/lib/member';

const db = (...emails: string[]) => ({
  doc: (path: string) => ({ get: async () => ({ exists: emails.some((e) => path === `members/${e}`) }) }),
});
const caller = (uid: string, email?: string, verified = true) => ({ uid, token: { email, email_verified: verified } });

describe('who may call the functions', () => {
  it('lets the owner in by uid', async () => {
    expect(await mayUse(db(), caller('owner'), ' owner ')).toBe(true);
  });

  it('lets a member in by verified email', async () => {
    expect(await mayUse(db('a@x.test'), caller('u2', 'a@x.test'), 'owner')).toBe(true);
    expect(await mayUse(db('a@x.test'), caller('u2', 'A@X.test'), 'owner')).toBe(true);
  });

  it('keeps everyone else out', async () => {
    expect(await mayUse(db('a@x.test'), caller('u3', 'b@x.test'), 'owner')).toBe(false);
    expect(await mayUse(db('a@x.test'), caller('u3', 'a@x.test', false), 'owner')).toBe(false);
    expect(await mayUse(db('a@x.test'), caller('u3'), 'owner')).toBe(false);
    expect(await mayUse(db(), caller('', undefined), '')).toBe(false);
  });
});
