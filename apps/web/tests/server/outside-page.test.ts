import { AsyncLocalStorage } from 'node:async_hooks';

import { afterEach, expect, it, vi } from 'vitest';

import { letSentryAskOutsidePages, outsidePage } from '~/server/outside-page';

const { pages } = vi.hoisted(() => ({
    pages: { current: null as AsyncLocalStorage<string> | null },
}));

vi.mock(
    'next/dist/server/app-render/work-unit-async-storage.external',
    () => {
        pages.current = new AsyncLocalStorage<string>();
        return { workUnitAsyncStorage: pages.current };
    },
);

const RUNNER = Symbol.for('__SENTRY_SAFE_RANDOM_ID_WRAPPER__');
const PAGE = 'a page that is being made';

function pageHere(): string | undefined {
    return pages.current?.getStore();
}

afterEach(() => {
    Reflect.deleteProperty(globalThis, RUNNER);
});

it('works outside of the page that is being made, and comes back to it', () => {
    pages.current?.run(PAGE, () => {
        expect(outsidePage(pageHere)).toBeUndefined();
        expect(pageHere()).toBe(PAGE);
    });
    expect.assertions(2);
});

it('lets Sentry ask for chance and the time outside of the page', () => {
    letSentryAskOutsidePages();
    expect(Reflect.get(globalThis, RUNNER)).toBe(outsidePage);
});
