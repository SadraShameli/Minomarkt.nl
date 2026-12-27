import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { CodeInput } from '@minomarkt/shared/shapes/answers';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PACKAGE_TYPE } from '~/lib/hidden-products';
import { readProblem } from '~/lib/problem';
import { encryptText } from '~/modules/system/settings/cipher';
import {
    checkPreviewCode,
    makePreviewCode,
    readPreviewAddress,
} from '~/workflows/catalogue/preview-code';

const { readEnvironment } = vi.hoisted(() => ({ readEnvironment: vi.fn() }));

vi.mock('~/environment', () => ({ readEnvironment }));

const HOUR_MS = 60 * 60 * 1000;

function scopeWith(products: readonly object[]): MedusaContainer {
    const services: Readonly<Record<string, unknown>> = {
        [ContainerRegistrationKeys.QUERY]: {
            graph: async () => ({ data: products }),
        },
        [Modules.PRODUCT]: { retrieveProduct: async () => products[0] },
    };
    return {
        resolve: (name: string) => services[name],
    } as unknown as MedusaContainer;
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-05T12:00:00.000Z') });
    readEnvironment.mockReturnValue({
        SETTINGS_KEY: 'invented'.repeat(4),
        SITE_ADDRESS: 'https://shop.example.test',
    });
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
        checkPreviewCode(
            code.slice(0, middle) + other + code.slice(middle + 1),
        ),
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

it.each([
    { kind: 'dish', type: null },
    { kind: 'package', type: { value: PACKAGE_TYPE } },
])('opens the site with a code for one $kind', async ({ kind, type }) => {
    const { address } = await readPreviewAddress(
        scopeWith([{ handle: 'soep', id: 'prod_1', type }]),
        'prod_1',
    );
    const { origin, pathname, searchParams } = new URL(address);
    expect(origin + pathname).toBe('https://shop.example.test/voorbeeld/');
    expect(searchParams.get('address')).toBe('soep');
    expect(searchParams.get('kind')).toBe(kind);
    expect(checkPreviewCode(searchParams.get('code') ?? '')).toBe('prod_1');
});

it('refuses a product that is not there', async () => {
    const problem = await readPreviewAddress(scopeWith([]), 'prod_2').catch(
        readProblem,
    );
    expect(problem).toMatchObject({ code: 'not_found' });
});
