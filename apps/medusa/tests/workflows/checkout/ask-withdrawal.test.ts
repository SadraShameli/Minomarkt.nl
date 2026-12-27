import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { matching } from '@minomarkt/medusa/tests/matching';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { ORDERS_MODULE } from '~/modules/orders/index';
import { askWithdrawal } from '~/workflows/checkout/ask-withdrawal';

const calls = vi.hoisted(() => ({
    createOrderNotes: vi.fn(),
    deleteOrderNotes: vi.fn(),
    emit: vi.fn(),
    listOrderRecords: vi.fn(),
    queueMessage: vi.fn(),
    raiseAlert: vi.fn(),
    readCustomerOrder: vi.fn(),
    readSettings: vi.fn(),
    updateOrderRecords: vi.fn(),
}));

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/orders/read/customer-order', () => ({
    readCustomerOrder: calls.readCustomerOrder,
}));
vi.mock('~/workflows/messages/queue-message', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        queueMessage: sdk.createStep('queue-message', async (message) => {
            await calls.queueMessage(message);
            return new sdk.StepResponse(null);
        }),
    };
});
vi.mock('~/workflows/messages/raise-alert', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const step = sdk.createStep(
        'raise-alert',
        async (alert: Record<string, unknown>) => {
            await calls.raiseAlert(alert);
            return new sdk.StepResponse(null);
        },
    );
    return {
        raiseAlert: (kind: string, subject: object, values: object) =>
            step({ kind, subject, values }),
    };
});

const PLACED = '2027-01-09T16:00:00.000Z';

const ORDER = {
    contact: {
        email: 'sam@example.test',
        firstName: 'Sam',
        lastName: 'Voorbeeld',
        phone: '0612345678',
    },
    number: '1042',
    pickedUpAt: '2027-01-09T17:15:00.000Z',
    placedAt: PLACED,
    possible: { withdraw: { possible: true } },
    withdrawalAskedAt: null,
};

let scope: MedusaContainer;

function ask() {
    return askWithdrawal(scope).run({
        input: {
            actor: { kind: ActorKind.Guest },
            channel: Channel.Site,
            key: 'invented-key-1',
            orderId: 'order_1',
        },
    });
}

function problemOf(work: Promise<unknown>) {
    return work.then(
        () => null,
        (error: unknown) => readProblem(error),
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readSettings.mockResolvedValue({ withdrawalEnabled: true });
    calls.readCustomerOrder.mockResolvedValue(ORDER);
    calls.listOrderRecords.mockResolvedValue([{ id: 'ordrec_1' }]);
    calls.createOrderNotes.mockResolvedValue({ id: 'ordnote_1' });
    scope = createMedusaContainer();
    scope.register({
        [Modules.EVENT_BUS]: asValue({ emit: calls.emit }),
        [Modules.LOCKING]: asValue({ acquire: vi.fn(), release: vi.fn() }),
        [ORDERS_MODULE]: asValue({
            createOrderNotes: calls.createOrderNotes,
            deleteOrderNotes: calls.deleteOrderNotes,
            listOrderRecords: calls.listOrderRecords,
            updateOrderRecords: calls.updateOrderRecords,
        }),
    });
});

describe('asking to withdraw', () => {
    it('notes the moment and tells customer and staff', async () => {
        const { result } = await ask();
        expect(calls.updateOrderRecords).toHaveBeenCalledExactlyOnceWith({
            id: 'ordrec_1',
            withdrawal_asked_at: new Date(result.askedAt),
        });
        expect(calls.createOrderNotes).toHaveBeenCalledOnce();
        expect(calls.queueMessage).toHaveBeenCalledExactlyOnceWith({
            key: 'order:order_1:withdrawal_received',
            kind: 'withdrawal_received',
            subject: { id: 'order_1', type: 'order' },
            values: {
                askedAt: result.askedAt,
                firstName: 'Sam',
                number: '1042',
                placedAt: PLACED,
            },
        });
        expect(calls.raiseAlert).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                kind: 'withdrawal',
                values: matching(
                    expect.objectContaining({
                        email: 'sam@example.test',
                        name: 'Sam Voorbeeld',
                        orderId: 'order_1',
                    }),
                ),
            }),
        );
    });

    it.each([
        [13, false],
        [15, true],
    ])('%i days after pickup, tells staff: %s', async (days, periodOver) => {
        const pickedUpAt = new Date(
            Date.now() - days * 86_400_000,
        ).toISOString();
        calls.readCustomerOrder.mockResolvedValue({ ...ORDER, pickedUpAt });
        await ask();
        expect(calls.updateOrderRecords).toHaveBeenCalledOnce();
        expect(calls.raiseAlert).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                values: matching(expect.objectContaining({ periodOver })),
            }),
        );
    });

    it('gives one pair of messages for two requests', async () => {
        await ask();
        calls.readCustomerOrder.mockResolvedValue({
            ...ORDER,
            possible: {
                withdraw: {
                    possible: false,
                    reason: {
                        code: ProblemCode.AlreadyDone,
                        values: { at: PLACED, person: null, state: null },
                    },
                },
            },
            withdrawalAskedAt: PLACED,
        });
        expect((await ask()).result).toMatchObject({
            askedAt: PLACED,
            isNew: false,
        });
        expect(calls.queueMessage).toHaveBeenCalledOnce();
        expect(calls.raiseAlert).toHaveBeenCalledOnce();
        expect(calls.createOrderNotes).toHaveBeenCalledOnce();
    });

    it('does not exist while it is switched off', async () => {
        calls.readSettings.mockResolvedValue({ withdrawalEnabled: false });
        expect(await problemOf(ask())).toEqual({
            code: ProblemCode.NotFound,
            values: {},
        });
        expect(calls.readCustomerOrder).not.toHaveBeenCalled();
    });

    it('gives the reason when it is not possible', async () => {
        const reason = {
            code: ProblemCode.NotPossibleNow,
            values: { at: null, person: null, state: 'cancelled' },
        };
        calls.readCustomerOrder.mockResolvedValue({
            ...ORDER,
            possible: { withdraw: { possible: false, reason } },
        });
        expect(await problemOf(ask())).toEqual(reason);
        expect(calls.updateOrderRecords).not.toHaveBeenCalled();
    });

    it('leaves nothing behind when a message fails', async () => {
        calls.queueMessage.mockRejectedValue(new Error('Invented fault'));
        await expect(ask()).rejects.toThrow();
        expect(calls.updateOrderRecords).toHaveBeenLastCalledWith({
            id: 'ordrec_1',
            withdrawal_asked_at: null,
        });
        expect(calls.deleteOrderNotes).toHaveBeenCalledWith('ordnote_1');
    });
});
