import {
    OWNER_CONFIRMS,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import {
    type CliResult,
    runCli,
    runForRows,
} from '@minomarkt/medusa/tests/cli/run-cli';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { carryOut, readCoupons, requirePossible } = vi.hoisted(() => ({
    carryOut: vi.fn(),
    readCoupons: vi.fn(),
    requirePossible: vi.fn(),
}));

vi.mock('~/workflows/customers/start-coupon', () => ({
    carryOut,
}));
vi.mock('~/workflows/customers/check-coupon-change', async (load) => ({
    ...(await load<object>()),
    readCouponNames: async () => new Map(),
    requirePossible,
}));
vi.mock('~/workflows/customers/read/coupons', async (load) => ({
    ...(await load<object>()),
    readCoupons,
}));

function make(...flags: string[]): Promise<CliResult> {
    return runCli('coupons', 'make', '--code', 'zomer10', ...flags);
}

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
});

describe('coupons make', () => {
    it.each([
        ['10', 'percent', 'Korting: 10%.'],
        ['7,5%', 'percent', 'Korting: 7,5%.'],
        ['7,50', 'fixed', 'op de hele bestelling.'],
    ])('reads %s as %s', async (amount, kind, text) => {
        const { exitCode, output } = await make(
            '--amount',
            amount,
            '--kind',
            kind,
            '--dry-run',
        );
        expect(exitCode).toBe(0);
        expect(output).toContain('Code: ZOMER10.');
        expect(output).toContain(text);
        expect(carryOut).not.toHaveBeenCalled();
    });

    it.each([
        ['--amount', '10%', '--kind', 'fixed'],
        ['--amount', 'veel', '--kind', 'percent'],
        ['--limit', 'tien', '--amount', '10', '--kind', 'percent'],
        ['--until', '31-02-2027', '--amount', '10', '--kind', 'percent'],
    ])('refuses %s %s', async (...flags) => {
        const { exitCode, output } = await make(...flags, ...OWNER_CONFIRMS);
        expect(exitCode).toBe(1);
        expect(output).toContain(flags[0]);
        expect(carryOut).not.toHaveBeenCalled();
    });

    it.each(['--limit', '--minimum', '--until'])(
        'refuses %s at the end without its value',
        async (flag) => {
            const { exitCode, output } = await make(
                '--amount',
                '10',
                '--kind',
                'percent',
                ...OWNER_CONFIRMS,
                flag,
            );
            expect(exitCode).toBe(1);
            expect(output).toContain(flag);
            expect(carryOut).not.toHaveBeenCalled();
        },
    );
});

describe('coupons list', () => {
    it('counts the addresses and never shows them', async () => {
        readCoupons.mockResolvedValue({
            coupons: [
                {
                    coupon: {
                        code: 'NOOR',
                        conditions: {
                            allowedEmails: ['noor@example.test'],
                            maximumCents: null,
                            maximumPieces: null,
                            minimumCents: null,
                            notCategoryIds: [],
                            notDishIds: [],
                            notWithOffers: false,
                            onlyCategoryIds: [],
                            onlyDishIds: [],
                            standsAlone: true,
                            timesInTotal: null,
                            timesPerPerson: null,
                        },
                        endsOn: null,
                        note: 'Voor noor@example.test',
                        startsOn: null,
                    },
                    discount: '10%',
                    isWelcomeNow: false,
                    state: 'active',
                    used: 2,
                },
            ],
            total: 1,
        });
        const rows = await runForRows('coupons', 'list');
        expect(rows).toEqual([
            {
                'alleen voor zoveel adressen': 1,
                code: 'NOOR',
                gebruikt: 2,
                korting: '10%',
                staat: 'Actief',
                voorwaarden: 'Niet samen met andere codes.',
                welkomstaanbieding: false,
            },
        ]);
        expect(JSON.stringify(rows)).not.toContain('@');
    });
});
