import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as cancel } from '../../../../../src/api/admin/shop/printing/jobs/[id]/cancel/route.ts';
import { POST as release } from '../../../../../src/api/admin/shop/printing/jobs/[id]/release/route.ts';
import { POST as retry } from '../../../../../src/api/admin/shop/printing/jobs/[id]/retry/route.ts';
import { POST as print } from '../../../../../src/api/admin/shop/printing/jobs/route.ts';
import { POST as revoke } from '../../../../../src/api/admin/shop/printing/stations/[id]/revoke/route.ts';
import { POST as pair } from '../../../../../src/api/admin/shop/printing/stations/route.ts';
import { findRule } from '../../../../../src/api/rules/index.ts';
import { readProblem } from '../../../../../src/lib/problem.ts';
import { STAFF_ACTIONS } from '../../../../../src/modules/staff/access/actions.ts';

const work = vi.hoisted(() => ({
    askToPair: vi.fn(),
    askToWithdraw: vi.fn(),
    handleJob: vi.fn(),
    pairStation: vi.fn(),
    printAgain: vi.fn(),
    requireStaff: vi.fn(),
    withdrawStation: vi.fn(),
}));
const PERSON = { id: 'staff_invented', name: 'Sam', role: Role.Staff };

vi.mock(
    '../../../../../src/modules/staff/access/require-staff.ts',
    async (original) => ({
        ...(await original<object>()),
        requireStaff: work.requireStaff,
    }),
);
vi.mock('../../../../../src/workflows/printing/print-receipt.ts', async () => {
    const { z } = await import('zod');
    return {
        printAgain: work.printAgain,
        PrintAgainInput: z.object({
            orderId: z.string(),
            requestId: z.uuid(),
        }),
    };
});
vi.mock('../../../../../src/workflows/printing/handle-print-job.ts', () => ({
    handleJob: work.handleJob,
    JobWork: { Cancel: 'cancel', Release: 'release', Retry: 'retry' },
}));
vi.mock('../../../../../src/workflows/printing/save-station.ts', async () => {
    const { z } = await import('zod');
    return {
        askToPair: work.askToPair,
        askToWithdraw: work.askToWithdraw,
        pairStation: work.pairStation,
        PairStationBody: z.object({
            name: z.string().trim().min(1).max(80),
            paper: z.enum(['a4', 'thermal']),
        }),
        withdrawStation: work.withdrawStation,
    };
});

type Route = (
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse,
) => Promise<void>;

async function ask(route: Route, body: unknown, id = 'invented') {
    const response = { json: vi.fn(), setHeader: vi.fn() };
    await route(
        {
            auth_context: {},
            body,
            params: { id },
            scope: {},
        } as unknown as AuthenticatedMedusaRequest,
        response as unknown as MedusaResponse,
    );
    return response;
}

beforeEach(() => {
    vi.resetAllMocks();
    work.requireStaff.mockResolvedValue(PERSON);
});

describe('the addresses for printing', () => {
    it.each([
        ['GET', 'printing/board', Role.Staff],
        ['GET', 'printing/test', Role.Staff],
        ['POST', 'printing/jobs', Role.Staff],
        ['POST', 'printing/jobs/one/release', Role.Staff],
        ['POST', 'printing/jobs/one/retry', Role.Staff],
        ['POST', 'printing/jobs/one/cancel', Role.Staff],
        ['POST', 'printing/stations', Role.Owner],
        ['POST', 'printing/stations/one/revoke', Role.Owner],
        ['GET', 'orders/one/receipt', Role.Staff],
        ['POST', 'orders/one/invoice', Role.Staff],
    ])('%s %s is for %s', (method, address, role) => {
        const rule = findRule(method, `/admin/shop/${address}`);
        expect(rule?.role).toBe(role);
        if (rule && 'action' in rule && rule.action) {
            expect(STAFF_ACTIONS[rule.action].role).toBe(role);
        }
    });

    it.each([
        [cancel, 'cancel'],
        [release, 'release'],
        [retry, 'retry'],
    ])('start the work of a job once', async (route, asked) => {
        work.handleJob.mockResolvedValue({ id: 'invented' });
        await ask(route, { confirmation: 'code' });
        expect(work.requireStaff).toHaveBeenCalledWith(
            {},
            {},
            StaffAction.PrintJob,
        );
        expect(work.handleJob).toHaveBeenCalledExactlyOnceWith(
            {},
            {
                confirmation: 'code',
                jobId: 'invented',
                person: PERSON,
                work: asked,
            },
        );
    });

    it('do not print without a request number', async () => {
        const fault = await ask(print, { orderId: 'order' }).catch(
            (error: unknown) => error,
        );
        expect(readProblem(fault)?.code).toBe(ProblemCode.DetailsMissing);
        expect(work.printAgain).not.toHaveBeenCalled();
    });

    it('ask before a station is paired, and give its key once', async () => {
        await ask(pair, { name: 'Keuken', paper: 'thermal' });
        expect(work.askToPair).toHaveBeenCalledOnce();
        expect(work.pairStation).not.toHaveBeenCalled();

        const paired = { key: 'k', station: { id: 'one', name: 'Keuken' } };
        work.pairStation.mockResolvedValue(paired);
        const { json, setHeader } = await ask(pair, { confirmation: 'code' });
        expect(json).toHaveBeenCalledWith(paired);
        expect(setHeader).toHaveBeenCalledWith(
            'Cache-Control',
            'no-store, private',
        );
    });

    it('refuse a station with a name of 81 characters', async () => {
        const fault = await ask(pair, {
            name: 'x'.repeat(81),
            paper: 'thermal',
        }).catch((error: unknown) => error);
        expect(readProblem(fault)?.code).toBe(ProblemCode.DetailsMissing);
    });

    it('ask before a station is withdrawn', async () => {
        await ask(revoke, {});
        expect(work.askToWithdraw).toHaveBeenCalledOnce();
        expect(work.withdrawStation).not.toHaveBeenCalled();
        await ask(revoke, { confirmation: 'code' });
        expect(work.withdrawStation).toHaveBeenCalledExactlyOnceWith(
            {},
            PERSON,
            'invented',
            'code',
        );
    });
});
