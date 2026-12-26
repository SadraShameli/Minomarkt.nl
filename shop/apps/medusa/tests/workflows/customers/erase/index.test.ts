import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
    PersonData,
    PersonSource,
} from '../../../../src/workflows/customers/erase/source.ts';
import {
    erasePersonData,
    PERSON_SOURCES,
} from '../../../../src/workflows/customers/erase/index.ts';

const { asked, captureException, sourceNamed } = vi.hoisted(() => {
    const asked = { calls: [] as string[], failing: new Set<string>() };
    return {
        asked,
        captureException: vi.fn(),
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

vi.mock('@sentry/bun', () => ({ captureException }));

vi.mock('../../../../src/workflows/customers/erase/account.ts', () => ({
    account: sourceNamed('account'),
}));
vi.mock('../../../../src/workflows/customers/erase/carts.ts', () => ({
    carts: sourceNamed('carts'),
    looseAddresses: sourceNamed('loose_addresses'),
}));
vi.mock('../../../../src/workflows/customers/erase/coupons.ts', () => ({
    coupons: sourceNamed('coupons'),
}));
vi.mock('../../../../src/workflows/customers/erase/documents.ts', () => ({
    documents: sourceNamed('documents'),
}));
vi.mock('../../../../src/workflows/customers/erase/messages.ts', () => ({
    messages: sourceNamed('messages'),
}));
vi.mock('../../../../src/workflows/customers/erase/order-extras.ts', () => ({
    orderExtras: sourceNamed('order_extras'),
}));
vi.mock('../../../../src/workflows/customers/erase/orders.ts', () => ({
    orders: sourceNamed('orders'),
}));
vi.mock('../../../../src/workflows/customers/erase/outside.ts', () => ({
    brevo: sourceNamed('brevo'),
    measuring: sourceNamed('measuring'),
}));
vi.mock('../../../../src/workflows/customers/erase/people.ts', () => ({
    people: sourceNamed('people'),
}));
vi.mock('../../../../src/workflows/customers/erase/points.ts', () => ({
    points: sourceNamed('points'),
}));
vi.mock('../../../../src/workflows/customers/erase/requests.ts', () => ({
    requests: sourceNamed('requests'),
}));
vi.mock('../../../../src/workflows/customers/erase/reviews.ts', () => ({
    reviews: sourceNamed('reviews'),
}));
vi.mock('../../../../src/workflows/customers/erase/telegram.ts', () => ({
    telegram: sourceNamed('telegram'),
}));
vi.mock('../../../../src/workflows/customers/erase/traces.ts', () => ({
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
    captureException.mockReset();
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
        const [[error] = []] = captureException.mock.calls;
        expect(String(error)).not.toContain('noor@example.test');
        expect(error.cause).toBeUndefined();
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
