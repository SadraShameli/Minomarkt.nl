import type { MedusaContainer } from '@medusajs/framework/types';
import { Figure } from '@minomarkt/observability/figures';
import { beforeEach, expect, it, vi } from 'vitest';

import noteFigures, { config } from '~/jobs/figures';

const { captureError, hasFigures, readShopFigures, setFigure } = vi.hoisted(
    () => ({
        captureError: vi.fn(),
        hasFigures: vi.fn(() => true),
        readShopFigures: vi.fn(),
        setFigure: vi.fn(),
    }),
);

vi.mock('@minomarkt/observability/figures', async (load) => ({
    ...(await load<object>()),
    hasFigures,
    setFigure,
}));
vi.mock('@minomarkt/observability/logger', () => ({ captureError }));
vi.mock('~/workflows/running/read/shop-figures', () => ({ readShopFigures }));

const scope = {} as MedusaContainer;

beforeEach(() => {
    vi.clearAllMocks();
});

it('runs every minute', () => {
    expect(config).toEqual({ name: 'figures', schedule: '* * * * *' });
});

it('reads nothing when nobody wants to know', async () => {
    hasFigures.mockReturnValueOnce(false);
    await noteFigures(scope);
    expect(readShopFigures).not.toHaveBeenCalled();
});

it('tells every figure, also the zeros', async () => {
    readShopFigures.mockResolvedValue({
        jobs: [
            { ageSeconds: 60, isLate: false, name: 'messages' },
            { ageSeconds: null, isLate: true, name: 'offers' },
        ],
        messages: [{ channel: 'email', failed: 1, stuck: 90, waiting: 2 }],
        orders: { cancelled: 0, placed: 4, received: 3 },
        outside: [{ failing: 2400, service: 'algolia', waiting: 7 }],
        payments: { failed: 1, paid: 3 },
    });
    await noteFigures(scope);
    expect(setFigure.mock.calls).toEqual(
        expect.arrayContaining([
            [Figure.JobAge, 60, { task: 'messages' }],
            [Figure.JobLate, 1, { task: 'offers' }],
            [Figure.MessagesStuck, 90, { channel: 'email' }],
            [Figure.MessagesWaiting, 0, { channel: 'sms' }],
            [Figure.MessagesWaiting, 2, { channel: 'email' }],
            [Figure.Orders, 3, { state: 'received' }],
            [Figure.OutsideFailing, 2400, { service: 'algolia' }],
            [Figure.OutsideFailing, 0, { service: 'brevo' }],
            [Figure.Payments, 1, { state: 'failed' }],
            [Figure.ReadAt, expect.any(Number)],
        ]),
    );
});

it('fails loud without a database, and says nothing old is new', async () => {
    const fault = new Error('no database');
    readShopFigures.mockRejectedValue(fault);
    await expect(noteFigures(scope)).rejects.toThrow(fault);
    expect(captureError).toHaveBeenCalledExactlyOnceWith(fault, {
        tag: 'job figures',
    });
    expect(setFigure).not.toHaveBeenCalled();
});
