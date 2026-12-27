import { subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { type StartedShop, startShop } from '../start.ts';

const JOB = 'invented';

let shop: StartedShop;
let system: SystemService;

beforeAll(async () => {
    shop = await startShop();
    system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
});

afterAll(() => shop?.stop());

describe('the turn of a daily job', () => {
    it.each([
        ['failed', { finished_at: new Date() }, false, true],
        ['stopped halfway', {}, true, true],
        ['may still be running', {}, false, false],
        ['succeeded', { complete: true, finished_at: new Date() }, true, false],
    ])('that %s is claimed again: %#', async (turn, row, isAlone, isAgain) => {
        await system.createJobRuns({
            job: JOB,
            started_at: subMinutes(new Date(), 15),
            turn,
            ...row,
        });
        const id = await system.claimJobRun({
            isAlone,
            job: JOB,
            repeatsFailed: true,
            turn,
        });
        expect(id !== null).toBe(isAgain);
    });

    it('that is new is claimed once', async () => {
        const claim = () =>
            system.claimJobRun({ job: JOB, repeatsFailed: false, turn: 'new' });
        const ids = await Promise.all([claim(), claim()]);
        expect(ids.filter((id) => id !== null)).toHaveLength(1);
    });
});

describe('the last turns of every job', () => {
    it('are the newest good and the newest failed one', async () => {
        const turns = [
            ['first', 'old good', 30, true],
            ['first', 'new good', 20, true],
            ['first', 'failed', 10, false],
            ['second', 'only good', 5, true],
        ] as const;
        await system.createJobRuns(
            turns.map(([job, turn, minutes, complete]) => ({
                complete,
                job: `last-${job}`,
                started_at: subMinutes(new Date(), minutes),
                turn,
            })),
        );
        const runs = await system.lastJobRuns();
        expect(
            runs
                .filter(({ job }) => job.startsWith('last-'))
                .map(({ job, turn }) => [job, turn])
                .toSorted(),
        ).toEqual([
            ['last-first', 'failed'],
            ['last-first', 'new good'],
            ['last-second', 'only good'],
        ]);
    });
});
