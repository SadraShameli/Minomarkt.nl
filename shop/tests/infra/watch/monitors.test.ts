import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { ShopPart } from '@minomarkt/shared/shapes/shop-check';
import { describe, expect, it } from 'vitest';

const SHOP = resolve(import.meta.dirname, '../../..');
const LONGEST_SECONDS = 5 * 60;
const SECONDS_BETWEEN_VISITS = 120;
const SECONDS_TO_TELL_STAFF = 120;
const HOUR = 60 * 60;
const WITHOUT_REPORT = 'worker-state';

const text = readFileSync(resolve(SHOP, 'infra/watch/monitors.md'), 'utf8');
const contract = readFileSync(
    resolve(
        SHOP,
        '../specs/001-nextjs-shop/contracts/events-and-messages.md',
    ),
    'utf8',
);

function rowsUnder(document: string, heading: string): string[][] {
    const [, section = ''] = document.split(`\n${heading}\n`);
    const [table = ''] = /(?:^\|.*\n)+/m.exec(section) ?? [];
    return table
        .trim()
        .split('\n')
        .slice(2)
        .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
}

function findMonitor(name: string) {
    const row = rowsUnder(text, '## The shop').find(([cell]) => cell === name);
    const [every = 0, extra = 0, again = 0, answer = 0] = (row ?? [])
        .slice(3, 7)
        .map(Number);
    return { again, answer, every, extra };
}

function namesIn(cell = ''): string[] {
    return [...cell.matchAll(/`([a-z-]+)`/g)].flatMap(([, name]) => name ?? []);
}

const jobs = new Map(
    rowsUnder(text, '## The jobs').map(([, job, every]) => [
        namesIn(job)[0] ?? '',
        Number(every),
    ]),
);

describe('the monitors of the jobs', () => {
    it('hold every job of the contract that reports', () => {
        const wanted = rowsUnder(contract, '## Jobs')
            .flatMap(([cell]) => namesIn(cell))
            .filter((job) => job !== WITHOUT_REPORT);
        expect(wanted.length).toBeGreaterThan(0);
        for (const job of wanted) {
            expect([...jobs.keys()]).toContain(job);
        }
    });

    it('hold every job that is written, with room for its own time', () => {
        const folder = resolve(SHOP, 'apps/medusa/src/jobs');
        for (const file of readdirSync(folder)) {
            const code = readFileSync(resolve(folder, file), 'utf8');
            const times = /times: '([^']+)'/.exec(code)?.[1];
            if (times === undefined) {
                continue;
            }
            const minutes = /^\*\/(\d+) /.exec(times)?.[1];
            const own = times.includes(':')
                ? 24 * HOUR
                : times.startsWith('* ')
                  ? 60
                  : minutes === undefined
                    ? HOUR
                    : Number(minutes) * 60;
            const silence = jobs.get(file.replace('.ts', ''));
            expect(silence, file).toBeGreaterThan(own);
            expect(silence, file).toBeLessThanOrEqual(own + HOUR);
        }
    });
});

describe('the monitors of the parts of the shop', () => {
    const rows = rowsUnder(text, '## The shop');
    const asked = rows.flatMap(([, , address = '']) => {
        const parts = /shop-check\?parts=([a-z,]+)`/.exec(address)?.[1];
        return parts === undefined ? [] : [parts.split(',')];
    });

    it('look at every part once', () => {
        expect(asked.flat().sort()).toEqual(Object.values(ShopPart).sort());
    });

    it('never let another part hide an order that staff do not know', () => {
        expect(asked).toContainEqual([ShopPart.Orders]);
        expect(asked).toContainEqual([ShopPart.Mollie]);
        expect(asked).toContainEqual([ShopPart.Worker]);
    });

    it('sound again while something stays wrong', () => {
        expect(rows.length).toBeGreaterThan(0);
        for (const [name, , , , , , , repeat] of rows) {
            expect(Number(repeat), name).toBeGreaterThan(0);
        }
    });
});

describe('an alert within 5 minutes', () => {
    it('comes when menu, cart or checkout fails', () => {
        const { answer, extra } = findMonitor('Bestellen in een echte browser');
        expect(extra).toBe(1);
        expect(
            (1 + extra) * (SECONDS_BETWEEN_VISITS + answer),
        ).toBeLessThanOrEqual(LONGEST_SECONDS);
    });

    it.each(['Winkel controleren', 'Betalen bij Mollie', 'Dashboard'])(
        'comes when "%s" fails',
        (name) => {
            const { again, answer, every, extra } = findMonitor(name);
            expect(every).toBeGreaterThan(0);
            expect(
                every + extra * again + (1 + extra) * answer,
            ).toBeLessThanOrEqual(LONGEST_SECONDS);
        },
    );

    it('comes when staff were not told of an order', () => {
        const { again, answer, every, extra } =
            findMonitor('Personeel weet niet van een bestelling');
        expect(
            SECONDS_TO_TELL_STAFF +
                every +
                extra * again +
                (1 + extra) * answer,
        ).toBeLessThanOrEqual(LONGEST_SECONDS);
    });
});

it('names no address or key', () => {
    expect(text).not.toMatch(/https:\/\/(?!<)/);
    expect(text).not.toMatch(/\b\d{1,3}(?:\.\d{1,3}){3}\b/);
});
