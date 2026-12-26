import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { SetVatRateInput } from '@minomarkt/shared/shapes/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import { LEDGER_MODULE } from '../../../src/modules/ledger/index.ts';
import { setVatRate } from '../../../src/workflows/vat/set-vat-rate.ts';

const { writeLog } = vi.hoisted(() => ({
    writeLog: vi.fn<(line: unknown) => Promise<void>>(),
}));

vi.mock('../../../src/workflows/access/log-action.ts', () => ({
    logAction: createStep('log-action', async (line: unknown) => {
        await writeLog(line);
        return new StepResponse(null);
    }),
}));

interface Row {
    id: string;
    class: VatClass;
    person: string | null;
    rate: number;
    valid_from: string;
}

const OWNER = {
    kind: ActorKind.Staff,
    staffId: 'staff_owner',
    name: 'Invented Owner',
    role: Role.Owner,
} as const;

const INPUT: SetVatRateInput = {
    actor: OWNER,
    channel: Channel.Dashboard,
    key: 'key-invented-1',
    vatClass: VatClass.Low,
    rate: 1000,
    validFrom: '2027-02-01',
};

let rows: Row[];
let scope: MedusaContainer;

function start(changes: Partial<SetVatRateInput> = {}) {
    return setVatRate(scope).run({ input: { ...INPUT, ...changes } });
}

async function problemOf(changes: Partial<SetVatRateInput>) {
    const error: unknown = await start(changes).catch(
        (thrown: unknown) => thrown,
    );
    return readProblem(error)?.code;
}

beforeEach(() => {
    vi.useFakeTimers({
        now: new Date('2027-01-09T12:00:00.000Z'),
        toFake: ['Date'],
    });
    writeLog.mockReset().mockResolvedValue();
    rows = [
        {
            id: 'rate_1',
            class: VatClass.Low,
            person: null,
            rate: 900,
            valid_from: '2019-01-01',
        },
    ];
    scope = createMedusaContainer();
    scope.register(
        LEDGER_MODULE,
        asValue({
            listVatRates: async (wanted: Partial<Row>) =>
                rows.filter(
                    (row) =>
                        row.class === wanted.class &&
                        row.valid_from === wanted.valid_from,
                ),
            createVatRates: async (values: Omit<Row, 'id'>) => {
                const row = { id: `rate_${rows.length + 1}`, ...values };
                rows.push(row);
                return row;
            },
            updateVatRates: async ({ id, ...values }: Partial<Row>) => {
                rows = rows.map((row) =>
                    row.id === id ? { ...row, ...values } : row,
                );
            },
            deleteVatRates: async (id: string) => {
                rows = rows.filter((row) => row.id !== id);
            },
        }),
    );
});

afterEach(() => {
    vi.useRealTimers();
});

describe('set-vat-rate', () => {
    it('plans a percentage and keeps the earlier one', async () => {
        const { result } = await start();
        expect(result).toEqual({
            vatClass: 'low',
            rate: 1000,
            validFrom: '2027-02-01',
        });
        expect(rows.map(({ rate }) => rate)).toEqual([900, 1000]);
        expect(rows[1]?.person).toBe('staff_owner');
        expect(writeLog).toHaveBeenCalledWith(
            expect.objectContaining({
                action: 'tax.rate',
                channel: 'dashboard',
                details: {
                    vatClass: 'low',
                    rate: 1000,
                    startsOn: '2027-02-01',
                },
                key: INPUT.key,
                result: 'done',
                subject: '2027-02-01',
            }),
        );
    });

    it('replaces a percentage whose day has not come', async () => {
        await start();
        await start({ key: 'key-invented-2', rate: 1100 });
        expect(rows.map(({ rate }) => rate)).toEqual([900, 1100]);
    });

    it.each(['2019-01-01', '2027-01-08', '2027-01-09'])(
        'refuses the day %s',
        async (validFrom) => {
            await expect(problemOf({ validFrom })).resolves.toBe(
                ProblemCode.NotPossibleNow,
            );
            expect(rows.map(({ rate }) => rate)).toEqual([900]);
        },
    );

    it('takes tomorrow by the Dutch clock', async () => {
        vi.setSystemTime(new Date('2027-01-09T23:30:00.000Z'));
        await expect(problemOf({ validFrom: '2027-01-10' })).resolves.toBe(
            ProblemCode.NotPossibleNow,
        );
        await start({ validFrom: '2027-01-11' });
        expect(rows).toHaveLength(2);
    });

    it.each([
        ['a member of staff', { ...OWNER, role: Role.Staff }],
        ['the system', { kind: ActorKind.System }],
        ['a customer', { kind: ActorKind.Customer, customerId: 'cus_1' }],
    ] as const)('refuses %s', async (_name, actor) => {
        await expect(problemOf({ actor })).resolves.toBe(
            ProblemCode.NotAllowed,
        );
        expect(rows).toHaveLength(1);
    });

    it('puts everything back when the log fails', async () => {
        await start();
        const before = structuredClone(rows);
        writeLog.mockRejectedValue(new Error('Invented fault'));
        await expect(start({ rate: 1200 })).rejects.toThrow('Invented fault');
        await expect(start({ validFrom: '2027-03-01' })).rejects.toThrow(
            'Invented fault',
        );
        expect(rows).toEqual(before);
    });
});
