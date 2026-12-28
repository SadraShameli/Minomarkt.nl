import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { config } from 'zod';

const NativeDate = Date;
const nativeConstructor = Object.getOwnPropertyDescriptor(
    Date.prototype,
    'constructor',
);

beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal('Date', NativeDate);
    await import('@minomarkt/web/scripts/program/prepare-runtime');
    await import('next/dist/server/node-environment-extensions/date');
});

afterEach(() => {
    vi.unstubAllGlobals();
    config({ jitless: false });
    if (nativeConstructor) {
        Object.defineProperty(
            NativeDate.prototype,
            'constructor',
            nativeConstructor,
        );
    }
});

it('counts dates the system makes as dates in the compiled site', () => {
    expect(Date).not.toBe(NativeDate);
    expect(new Date(5) instanceof Date).toBe(true);
    expect(new NativeDate(5) instanceof Date).toBe(true);
    expect(structuredClone(new Date(5)) instanceof Date).toBe(true);
    expect({} instanceof Date).toBe(false);
});

it('keeps subclasses of the replaced clock apart from plain dates', () => {
    class ZonedDate extends Date {}
    expect(new ZonedDate(5) instanceof ZonedDate).toBe(true);
    expect(new ZonedDate(5) instanceof Date).toBe(true);
    expect(new Date(5) instanceof ZonedDate).toBe(false);
});

it('names every function of a date, as a library for time zones asks', () => {
    expect(Object.getOwnPropertyNames(Date.prototype)).toEqual(
        expect.arrayContaining(
            Object.getOwnPropertyNames(NativeDate.prototype),
        ),
    );
});

it('lets zod write no code while the site runs', () => {
    expect(config().jitless).toBe(true);
});
