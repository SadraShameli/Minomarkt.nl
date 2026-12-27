import { AsyncLocalStorage } from 'node:async_hooks';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { forNobody } from '../src/caller.ts';
import { captureError, logger } from '../src/logger.ts';

const INVENTED_ID = '00000000-0000-4000-8000-000000000001';
const PAGE = 'a page that is being made';
const PAGES = Symbol.for('@next/work-unit-async-storage@0.0.0');

const pages = new AsyncLocalStorage<string>();
const askedFrom: (string | undefined)[] = [];

function note<Value>(value: Value): () => Value {
    return () => {
        askedFrom.push(pages.getStore());
        return value;
    };
}

function reportForNobody(): string | undefined {
    return forNobody(() => {
        captureError(new Error('No answer'), { tag: 'kept' });
        return pages.getStore();
    });
}

beforeEach(() => {
    askedFrom.length = 0;
    vi.spyOn(crypto, 'randomUUID').mockImplementation(note(INVENTED_ID));
    vi.spyOn(Math, 'random').mockImplementation(note(0.5));
    vi.spyOn(Date, 'now').mockImplementation(note(0));
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    Reflect.deleteProperty(globalThis, PAGES);
    vi.restoreAllMocks();
});

it('asks chance and the clock outside of the page that is being made', () => {
    Reflect.set(globalThis, PAGES, pages);
    expect(pages.run(PAGE, reportForNobody)).toBe(PAGE);
    expect(askedFrom.length).toBeGreaterThan(0);
    expect(new Set(askedFrom)).toEqual(new Set([undefined]));
});

it('works the same in a program without pages', () => {
    expect(reportForNobody()).toBeUndefined();
    expect(askedFrom.length).toBeGreaterThan(0);
});
