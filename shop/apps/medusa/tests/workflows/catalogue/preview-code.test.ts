import { CodeInput } from '@minomarkt/shared/shapes/answers';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { encryptText } from '../../../src/modules/system/settings/cipher.ts';
import {
    checkPreviewCode,
    makePreviewCode,
} from '../../../src/workflows/catalogue/preview-code.ts';

const { readEnvironment } = vi.hoisted(() => ({ readEnvironment: vi.fn() }));

vi.mock('../../../src/environment.ts', () => ({ readEnvironment }));

const HOUR_MS = 60 * 60 * 1000;

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-05T12:00:00.000Z') });
    readEnvironment.mockReturnValue({ SETTINGS_KEY: 'invented'.repeat(4) });
});

afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
});

it('names the one product it was made for', () => {
    const code = makePreviewCode('prod_one');
    expect(CodeInput.safeParse({ code }).success).toBe(true);
    expect(checkPreviewCode(code)).toBe('prod_one');
    expect(checkPreviewCode(makePreviewCode('prod_two'))).toBe('prod_two');
});

it('works for one hour', () => {
    const code = makePreviewCode('prod_one');
    vi.advanceTimersByTime(HOUR_MS - 1);
    expect(checkPreviewCode(code)).toBe('prod_one');
    vi.advanceTimersByTime(1);
    expect(checkPreviewCode(code)).toBeNull();
});

it('refuses a code that was changed', () => {
    const code = makePreviewCode('prod_one');
    const middle = code.length - 10;
    const other = code[middle] === 'A' ? 'B' : 'A';
    expect(
        checkPreviewCode(code.slice(0, middle) + other + code.slice(middle + 1)),
    ).toBeNull();
    expect(checkPreviewCode('')).toBeNull();
    expect(checkPreviewCode('invented')).toBeNull();
});

it('refuses a code of another shop and a stored key', () => {
    const code = makePreviewCode('prod_one');
    const stored = encryptText('invented key');
    expect(checkPreviewCode(stored)).toBeNull();
    readEnvironment.mockReturnValue({ SETTINGS_KEY: 'another!'.repeat(4) });
    expect(checkPreviewCode(code)).toBeNull();
});
