import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    erasePersonData,
    PERSON_SOURCES,
} from '~/workflows/customers/erase/index';
import type {
    PersonData,
    PersonSource,
} from '~/workflows/customers/erase/source';

const { asked, captureError, sourceNamed } = vi.hoisted(() => {
    const asked = { calls: [] as string[], failing: new Set<string>() };
    return {
        asked,
        captureError: vi.fn<(error: Error) => unknown>(),
        sourceNamed: (name: string) => ({
            erase: async () => {
                asked.calls.push(name);
                if (asked.failing.has(name)) {
                    throw new Error('noor@example.test is still there');
                }
                return { erased: 1, isDone: true };
            },
            export: async () => [],
            name,
            tables: [],
        }),
    };
});

vi.mock('@minomarkt/observability/logger', () => ({ captureError }));

vi.mock('~/workflows/customers/erase/account', () => ({
    account: sourceNamed('account'),
}));
vi.mock('~/workflows/customers/erase/carts', () => ({
    carts: sourceNamed('carts'),
    looseAddresses: sourceNamed('loose_addresses'),
}));
vi.mock('~/workflows/customers/erase/coupons', () => ({
    coupons: sourceNamed('coupons'),
}));
vi.mock('~/workflows/customers/erase/documents', () => ({
    documents: sourceNamed('documents'),
}));
vi.mock('~/workflows/customers/erase/messages', () => ({
    messages: sourceNamed('messages'),
}));
vi.mock('~/workflows/customers/erase/order-extras', () => ({
    orderExtras: sourceNamed('order_extras'),
}));
vi.mock('~/workflows/customers/erase/orders', () => ({
    orders: sourceNamed('orders'),
}));
vi.mock('~/workflows/customers/erase/outside', () => ({
    brevo: sourceNamed('brevo'),
    measuring: sourceNamed('measuring'),
}));
vi.mock('~/workflows/customers/erase/people', () => ({
    people: sourceNamed('people'),
}));
vi.mock('~/workflows/customers/erase/points', () => ({
    points: sourceNamed('points'),
}));
vi.mock('~/workflows/customers/erase/requests', () => ({
    requests: sourceNamed('requests'),
}));
vi.mock('~/workflows/customers/erase/reviews', () => ({
    reviews: sourceNamed('reviews'),
}));
vi.mock('~/workflows/customers/erase/telegram', () => ({
    telegram: sourceNamed('telegram'),
}));
vi.mock('~/workflows/customers/erase/traces', () => ({
    traces: sourceNamed('traces'),
}));

const scope = {} as MedusaContainer;
const NOBODY: PersonData = {
    customerIds: [],
    emails: [],
    orderIds: [],
    ownEmails: [],
    ownPhones: [],
    phones: [],
};

function placeOf(name: PersonSource['name']): number {
    return PERSON_SOURCES.findIndex((source) => source.name === name);
}

beforeEach(() => {
    asked.calls.length = 0;
    asked.failing.clear();
    captureError.mockReset();
});

describe('the order of the sources', () => {
    it('is Brevo before requests, and carts and addresses last', () => {
        expect(placeOf('brevo')).toBeLessThan(placeOf('requests'));
        expect(PERSON_SOURCES.slice(-2).map(({ name }) => name)).toEqual([
            'carts',
            'loose_addresses',
        ]);
    });

    it('empties what hangs on an order before its contact', () => {
        for (const name of ['documents', 'measuring', 'telegram'] as const) {
            expect(placeOf(name)).toBeLessThan(placeOf('orders'));
        }
        expect(placeOf('orders')).toBeLessThan(placeOf('account'));
    });
});

describe('erasing', () => {
    it('goes on after a source that fails, and names no person', async () => {
        asked.failing.add('brevo');
        const results = await erasePersonData(scope, NOBODY);
        expect(asked.calls).toHaveLength(PERSON_SOURCES.length);
        expect(results.filter(({ isDone }) => !isDone)).toEqual([
            { erased: 0, isDone: false, name: 'brevo' },
        ]);
        const [[error] = []] = captureError.mock.calls;
        expect(String(error)).not.toContain('noor@example.test');
        expect(error).toBeDefined();
        expect(error?.cause).toBeUndefined();
    });

    it('starts again with only what was not done', async () => {
        const all = PERSON_SOURCES.map(({ name }) => name);
        await erasePersonData(
            scope,
            NOBODY,
            new Set(all.filter((name) => name !== 'brevo')),
        );
        expect(asked.calls).toEqual(['brevo']);
    });
});
