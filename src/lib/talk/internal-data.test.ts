import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { findInternalData as server } from '../../../functions/src/shared/safety/internal-data';
import { findInternalData as client } from './internal-data';
import { INTERNAL_DATA_CASES } from './internal-data-fixture';

// The code below the header comment must match line for line.
const body = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8').replace(/^(\/\/.*\n)+/, '');

describe('findInternalData', () => {
  it('client and server copies are the same code', () => {
    expect(body('src/shared/safety/internal-data.ts')).toBe(body('functions/src/shared/safety/internal-data.ts'));
  });

  it.each(INTERNAL_DATA_CASES)('%s', (text, found) => {
    expect(client(text)).toEqual(found);
    expect(server(text)).toEqual(found);
  });
});
