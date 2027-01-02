import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const NativeDate = Date;

function ReplacedDate(moment: number | string | Date): Date {
    return new NativeDate(moment);
}

ReplacedDate.prototype = NativeDate.prototype;

beforeEach(() => {
    vi.stubEnv('TZ', 'America/Los_Angeles');
    vi.stubGlobal('Date', ReplacedDate);
    vi.resetModules();
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

it("keeps the shop's day when the page has replaced Date", async () => {
    const { shopTime } = await import('../src/dates.ts');

    expect(shopTime('2027-01-04').getDay()).toBe(1);
});
