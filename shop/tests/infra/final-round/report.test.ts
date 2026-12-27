import { Machine } from '@minomarkt/infra/final-round/machines';
import {
    describeJobs,
    describeSteps,
    PARTS,
} from '@minomarkt/infra/final-round/parts';
import {
    isInOneGo,
    joinResults,
    type Result,
    type Round,
    writeReport,
} from '@minomarkt/infra/final-round/report';
import { describe, expect, it } from 'vitest';

const COMMIT = 'a'.repeat(40);
const OLDER_COMMIT = 'b'.repeat(40);
const steps = describeSteps();

function resultOf(id: string, own: Partial<Result> = {}): Result {
    return {
        commit: COMMIT,
        id,
        isGood: true,
        lastLines: '',
        round: 'first',
        ...own,
    };
}

function roundWith(
    own: Readonly<Record<string, Partial<Result> | null>> = {},
    missing: readonly string[] = [],
): Round {
    return {
        commit: COMMIT,
        missing,
        results: steps.flatMap(({ command, id }) => {
            const change = own[id];
            const note = command === undefined ? { note: 'Gezien' } : {};
            return change === null
                ? []
                : [resultOf(id, { ...note, ...change })];
        }),
        steps,
    };
}

describe('the steps', () => {
    it('cover every part', () => {
        const parts = new Set(steps.map(({ part }) => part));

        expect([...parts].toSorted((one, other) => one - other)).toEqual([
            ...PARTS.keys(),
        ]);
    });

    it('have every name once', () => {
        expect(new Set(steps.map(({ id }) => id)).size).toBe(steps.length);
    });

    it('look at the version before anything else in a shop', () => {
        for (const job of describeJobs()) {
            expect(job.steps[0]?.isGate ?? false).toBe(job.isWithShop ?? false);
        }
    });

    it('can all be started or ticked by hand', () => {
        for (const { byHand, command } of steps) {
            expect(command ?? byHand).toBeDefined();
        }
    });
});

describe('the minutes', () => {
    it('are added up per part', () => {
        const report = writeReport(
            roundWith({ knip: { minutes: 4 }, lint: { minutes: 1 } }),
        );

        expect(report).toMatch(/\| 4 \| .* \| Goed \| 5 \|/);
    });
});

describe('a green round', () => {
    it('is green in one go', () => {
        expect(isInOneGo(roundWith())).toBe(true);
        expect(writeReport(roundWith())).toContain(
            'Alles is goed, in één keer.',
        );
    });

    it('has to run once more after a repeated step', () => {
        const round = roundWith({ knip: { round: 'second' } });

        expect(isInOneGo(round)).toBe(false);
        expect(writeReport(round)).toContain(
            'Draai de hele ronde nog één keer',
        );
    });

    it('has to run once more when a step is of an older version', () => {
        const round = roundWith({ backup: { commit: OLDER_COMMIT } });

        expect(isInOneGo(round)).toBe(false);
    });

    it('may have notes that were written later', () => {
        const round = roundWith({
            backup: { note: 'Open na een uur', round: 'later' },
        });

        expect(isInOneGo(round)).toBe(true);
        expect(writeReport(round)).toContain('Open na een uur');
    });
});

describe('a round that is not green', () => {
    it('names the step, its last lines and its log', () => {
        const report = writeReport(
            roundWith({
                money: {
                    isGood: false,
                    lastLines: 'one paid order',
                    log: '.local/final-round/money.log',
                },
            }),
        );

        expect(report).toContain('Fout: 1. Nog open: 0. Zonder test: 0.');
        expect(report).toMatch(/\| 2 \| .* \| Fout \|/);
        expect(report).toContain('one paid order');
        expect(report).toContain('.local/final-round/money.log');
        expect(report).toContain('bun run final-round --failed');
    });

    it('stays open while something waits for a person', () => {
        const round = roundWith({ backup: null });
        const report = writeReport(round);

        expect(isInOneGo(round)).toBe(false);
        expect(report).toMatch(/\| 13 \| .* \| Nog open \|/);
        expect(report).toContain('--done backup');
    });

    it('stays open while a step did not run', () => {
        const report = writeReport(roundWith({ ordering: null }));

        expect(report).toMatch(/\| 7 \| .* \| Nog open \|/);
        expect(report).toContain('Nog niet gedraaid.');
    });

    it('names the computer on which a step failed', () => {
        const report = writeReport(
            roundWith({ knip: { isGood: false, machine: Machine.Pc } }),
        );

        expect(report).toContain('Ongebruikte code** (pc)');
    });

    it('is not green when a flow has no test', () => {
        const flow = 'Verhaal 9 (@printing): geen test';
        const round = roundWith({}, [flow]);

        expect(isInOneGo(round)).toBe(false);
        expect(writeReport(round)).toContain(flow);
    });

    it('names a file of which nothing ran in any step', () => {
        const skipped = 'tests/e2e/findability/unknown.spec.ts';
        const round = roundWith({
            'phone-chromium-flows': {
                ran: { 'tests/e2e/cart/cart.spec.ts': 4 },
            },
            'old-addresses': { ran: { [skipped]: 0 } },
        });

        expect(isInOneGo(round)).toBe(false);
        expect(writeReport(round)).toContain(
            `In geen enkele stap draaide een test uit ${skipped}`,
        );
    });

    it('says nothing of a file that ran in another browser', () => {
        const file = 'tests/e2e/checkout/under-two-minutes.spec.ts';
        const round = roundWith({
            'phone-chromium-flows': { ran: { [file]: 1 } },
            'phone-webkit-flows': { ran: { [file]: 0 } },
        });

        expect(isInOneGo(round)).toBe(true);
    });
});

describe('a step that runs on every computer', () => {
    it('is good only when it is good on each of them', () => {
        const [joined] = joinResults([
            resultOf('images', { machine: Machine.Mac, minutes: 9 }),
            resultOf('images', {
                isGood: false,
                lastLines: 'no space',
                machine: Machine.Pc,
                minutes: 4,
            }),
        ]);

        expect(joined).toMatchObject({
            isGood: false,
            lastLines: 'Op de pc:\nno space',
            minutes: 9,
        });
    });
});
