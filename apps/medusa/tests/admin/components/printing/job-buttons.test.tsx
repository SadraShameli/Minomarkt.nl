import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import {
    bodiesTo,
    type PretendFetch,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import {
    inventBoard,
    inventJob,
} from '@minomarkt/medusa/tests/admin/routes/bonnen/invent-job';
import { ProblemCode } from '@minomarkt/shared/problems';
import { JobState } from '@minomarkt/shared/values/order';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { JobButtons } from '~/admin/components/printing/job-buttons';
import { forgetShownRequests } from '~/admin/lib/printing/api';
import { PrintRefusal } from '~/modules/printing/refusals';

const { warning } = vi.hoisted(() => ({ warning: vi.fn() }));

vi.mock(import('@medusajs/ui'), async (importOriginal) => {
    const original = await importOriginal();
    return {
        ...original,
        toast: Object.assign(original.toast, { warning }),
    };
});

const ask = vi.fn<PretendFetch>();
const Sent = z.object({ orderId: z.string(), requestId: z.string() });

function sentRequests(): string[] {
    return bodiesTo(ask, '/printing/jobs').map(
        (body) => Sent.parse(body).requestId,
    );
}

async function printAgain(times: number): Promise<void> {
    const button = screen.getByRole<HTMLButtonElement>('button', {
        name: 'actions.print_again',
    });
    await waitFor(() => expect(button.disabled).toBe(false));
    fireEvent.click(button);
    await waitFor(() => {
        expect(sentRequests()).toHaveLength(times);
        expect(button.disabled).toBe(false);
    });
}

function show(orderId: string): void {
    showInDashboard(
        <JobButtons
            job={inventJob({ orderId, state: JobState.Submitted })}
            settings={inventBoard().settings}
        />,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

describe('a new print', () => {
    it('is the same request after no answer, until the board shows it', async () => {
        show('order-lost');
        ask.mockRejectedValueOnce(new Error('offline'));
        await printAgain(1);
        await waitFor(() =>
            expect(warning).toHaveBeenCalledWith('problems.no_answer'),
        );
        ask.mockImplementation(async () => Response.json({ id: 'job' }));
        await printAgain(2);
        const [first = '', second] = sentRequests();
        expect(second).toBe(first);

        forgetShownRequests({
            jobs: [inventJob({ orderId: 'order-lost', requestId: first })],
        });
        await printAgain(3);
        expect(sentRequests()[2]).not.toBe(first);
    });

    it('is the same request after a fault without a reason', async () => {
        show('order-fault');
        ask.mockImplementation(async () => Response.json({}, { status: 500 }));
        await printAgain(1);
        await printAgain(2);
        const [first, second] = sentRequests();
        expect(second).toBe(first);
    });

    it('is a new request after a refusal', async () => {
        show('order-refused');
        ask.mockResolvedValueOnce(
            Response.json(
                {
                    code: ProblemCode.NotPossibleNow,
                    values: {
                        at: null,
                        person: null,
                        state: PrintRefusal.JobActive,
                    },
                },
                { status: 409 },
            ),
        );
        await printAgain(1);
        await waitFor(() =>
            expect(warning).toHaveBeenCalledWith('reasons.job_active'),
        );
        ask.mockImplementation(async () => Response.json({ id: 'job' }));
        await printAgain(2);
        const [first, second] = sentRequests();
        expect(second).not.toBe(first);
    });
});
