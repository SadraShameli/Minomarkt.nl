import type { MedusaContainer } from '@medusajs/framework/types';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { ReportBlockKind } from '@minomarkt/shared/shapes/report';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    SourceFault,
    throwSourceFault,
} from '../../../../src/workflows/reports/read/google/source.ts';
import {
    readOwnerFigures,
    readOwnerFiguresWithFaults,
} from '../../../../src/workflows/reports/read/owner-figures.ts';
import {
    ClosedKind,
    type Period,
} from '../../../../src/workflows/reports/read/period.ts';
import { blockOf, figuresOf, rowsOf, textOf, titlesOf } from './blocks.ts';

const calls = vi.hoisted(() => {
    const makeSource = (title: string) => ({
        readFigures: vi.fn(),
        readLastDay: vi.fn(),
        title,
    });
    return {
        captureException: vi.fn(),
        profile: makeSource('Profiel'),
        readFigures: vi.fn(),
        search: makeSource('Zoeken'),
        visits: makeSource('Bezoek'),
    };
});

vi.mock('@sentry/bun', () => ({ captureException: calls.captureException }));
vi.mock(
    '../../../../src/workflows/reports/read/google/analytics.ts',
    () => ({ analyticsSource: { ...calls.visits, name: 'analytics' } }),
);
vi.mock('../../../../src/workflows/reports/read/google/search.ts', () => ({
    searchSource: { ...calls.search, name: 'search' },
}));
vi.mock('../../../../src/workflows/reports/read/google/profile.ts', () => ({
    profileSource: { ...calls.profile, name: 'profile' },
}));
vi.mock('../../../../src/workflows/reports/read/staff-figures.ts', () => ({
    readFigures: calls.readFigures,
}));

const NOW = new Date('2027-01-07T08:00:00.000Z');
const YESTERDAY = '2027-01-06';
const SOURCES = [calls.visits, calls.search, calls.profile];

const kept = new Map<string, unknown>();
const caching = {
    get: async ({ key }: { key: string }) => kept.get(key) ?? null,
    set: async ({ data, key }: { data: unknown; key: string }) => {
        kept.set(key, JSON.parse(JSON.stringify(data)));
    },
};
const scope = { resolve: () => caching } as unknown as MedusaContainer;

function dayNumber({ to }: Period): number {
    return Number(to.slice(-2));
}

function completeUntil(day: Day): void {
    for (const source of SOURCES) {
        source.readLastDay.mockResolvedValue(day);
    }
}

function earlierValues(
    view: Awaited<ReturnType<typeof readOwnerFigures>>,
    title: string,
) {
    const block = blockOf(view, title);
    return block.kind === ReportBlockKind.Figures
        ? (block.figures[0]?.earlier.map(({ value }) => value?.value ?? null) ??
              [])
        : [];
}

beforeEach(() => {
    vi.resetAllMocks();
    kept.clear();
    completeUntil(YESTERDAY);
    for (const source of SOURCES) {
        source.readFigures.mockImplementation(async (period: Period) => ({
            figures: [{ label: 'Aantal', value: dayNumber(period) }],
            words: [],
        }));
    }
    calls.readFigures.mockImplementation(
        async (_scope: unknown, period: Period) => ({
            orders: dayNumber(period),
            valueCents: dayNumber(period) * 100,
        }),
    );
});

describe('the figures for the owner', () => {
    it('show the last complete day of each source with its date', async () => {
        calls.search.readLastDay.mockResolvedValue('2027-01-04');
        const view = await readOwnerFigures(scope, ClosedKind.Day, NOW);
        expect(titlesOf(view)).toEqual([
            'Websitebestellingen op afhaaldag · woensdag 6 jan 2027',
            'Bezoek · woensdag 6 jan 2027',
            'Zoeken · maandag 4 jan 2027',
            'Profiel · woensdag 6 jan 2027',
        ]);
        expect(figuresOf(view, 'Zoeken · maandag 4 jan 2027')).toEqual({
            Aantal: 4,
        });
    });

    it('compare a day with three earlier days', async () => {
        const view = await readOwnerFigures(scope, ClosedKind.Day, NOW);
        expect(earlierValues(view, 'Bezoek · woensdag 6 jan 2027')).toEqual([
            5, 30, 7,
        ]);
        expect(
            earlierValues(
                view,
                'Websitebestellingen op afhaaldag · woensdag 6 jan 2027',
            ),
        ).toEqual([5, 30, 7]);
    });

    it.each([ClosedKind.Week, ClosedKind.Month])(
        'compare a %s with two earlier ones',
        async (kind) => {
            const view = await readOwnerFigures(scope, kind, NOW);
            expect(earlierValues(view, 'Bezoek')).toHaveLength(2);
        },
    );

    it('keep the other blocks when one source fails', async () => {
        calls.search.readLastDay.mockRejectedValue(new Error('broken'));
        const { failed, view } = await readOwnerFiguresWithFaults(
            scope,
            ClosedKind.Week,
            NOW,
        );
        expect(failed).toEqual(['search']);
        expect(textOf(view, 'Zoeken')).toBe(
            'Niet beschikbaar. Probeer het later opnieuw.',
        );
        expect(figuresOf(view, 'Bezoek')).toEqual({ Aantal: 3 });
        expect(calls.captureException).toHaveBeenCalledOnce();
    });

    it('wait for a week that a source has not finished', async () => {
        completeUntil('2027-01-02');
        const view = await readOwnerFigures(scope, ClosedKind.Week, NOW);
        expect(textOf(view, 'Profiel')).toBe(
            'Niet beschikbaar. Nog niet volledig.',
        );
        expect(calls.captureException).not.toHaveBeenCalled();
    });

    it('leave a comparison empty when its days are missing', async () => {
        calls.profile.readFigures.mockImplementation(
            async ({ from }: Period) =>
                from === '2026-12-28'
                    ? { figures: [{ label: 'Aantal', value: 9 }], words: [] }
                    : throwSourceFault(SourceFault.Incomplete),
        );
        const view = await readOwnerFigures(scope, ClosedKind.Week, NOW);
        expect(earlierValues(view, 'Profiel')).toEqual([null, null]);
    });

    it('name the words with most clicks', async () => {
        calls.search.readFigures.mockResolvedValue({
            figures: [{ label: 'Klikken', value: 9 }],
            words: [{ clicks: 5, word: 'kapsalon' }],
        });
        const view = await readOwnerFigures(scope, ClosedKind.Week, NOW);
        expect(rowsOf(view, 'Meest geklikte zoekopdrachten')).toEqual([
            ['kapsalon', 5],
        ]);
    });

    it('ask Google once a day, and again after a fault', async () => {
        calls.search.readLastDay.mockRejectedValueOnce(new Error('broken'));
        await readOwnerFigures(scope, ClosedKind.Day, NOW);
        await readOwnerFigures(scope, ClosedKind.Day, NOW);
        expect(calls.visits.readLastDay).toHaveBeenCalledOnce();
        expect(calls.search.readLastDay).toHaveBeenCalledTimes(2);
        await readOwnerFigures(
            scope,
            ClosedKind.Day,
            new Date('2027-01-08T08:00:00.000Z'),
        );
        expect(calls.visits.readLastDay).toHaveBeenCalledTimes(2);
    });
});
