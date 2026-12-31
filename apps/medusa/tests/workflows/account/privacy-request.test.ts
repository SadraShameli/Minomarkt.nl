import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { pretendEventBus } from '@minomarkt/medusa/tests/workflows/pretend-event-bus';
import { ProblemCode } from '@minomarkt/shared/problems';
import { PrivacyKind, PrivacyState } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '~/lib/problem';
import { ORDERS_MODULE } from '~/modules/orders/index';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import { PEOPLE_MODULE } from '~/modules/people/index';
import {
    askPrivacy,
    confirmPrivacy,
} from '~/workflows/account/privacy-request';

interface Told {
    readonly data: unknown;
    readonly name: string;
}

const calls = vi.hoisted(() => ({
    emit: vi.fn<(events: Told | Told[]) => unknown>(),
    listOrderRecords: vi.fn(),
    listRefundRecords: vi.fn(),
    queueMessage: vi.fn(),
    raiseAlert: vi.fn(),
}));

const people = {
    createPrivacyRequests: vi.fn(),
    deleteOneTimeLinks: vi.fn(),
    deletePrivacyRequests: vi.fn(),
    listOneTimeLinks: vi.fn(),
    listPrivacyRequests: vi.fn(),
    makeLink: vi.fn(),
    updateOneTimeLinks: vi.fn(),
    updatePrivacyRequests: vi.fn(),
    useLink: vi.fn(),
};

vi.mock('~/lib/person-key', () => ({
    personKeys: () => ({ emailKey: 'invented-key' }),
}));
vi.mock('~/workflows/account/allow-mail', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        allowAccountMail: sdk.createStep(
            'allow-account-mail',
            async (kind) => new sdk.StepResponse(kind),
        ),
    };
});
vi.mock('~/workflows/messages/queue-message', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        NO_MAIL_ROOM: 'no_mail_room',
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

const EMAIL = 'sam@example.test';
const ENDS = new Date('2027-01-10T12:00:00.000Z');
const ASKED = {
    language: 'tr',
    contact: EMAIL,
    id: 'privreq_1',
    kind: PrivacyKind.Erase,
    state: PrivacyState.Asked,
    waits_for_orders: false,
};

let scope: MedusaContainer;

async function ask(kind: PrivacyKind) {
    return (
        await askPrivacy(scope).run({
            input: { customerId: 'cus_1', kind, language: 'tr' },
        })
    ).result;
}

async function confirm() {
    const { result } = await confirmPrivacy(scope).run({
        input: { code: 'code', language: 'fa' },
    });
    return result;
}

beforeEach(() => {
    vi.resetAllMocks();
    people.listPrivacyRequests.mockResolvedValue([]);
    people.listOneTimeLinks.mockResolvedValue([]);
    people.createPrivacyRequests.mockResolvedValue({ id: 'privreq_1' });
    people.makeLink.mockResolvedValue({
        code: 'code',
        expiresAt: ENDS,
        id: 'link_1',
    });
    people.useLink.mockResolvedValue({
        id: 'link_1',
        subject: 'privreq_1',
        target: EMAIL,
    });
    calls.listOrderRecords.mockResolvedValue([]);
    calls.listRefundRecords.mockResolvedValue([]);
    scope = createMedusaContainer();
    scope.register({
        [ContainerRegistrationKeys.QUERY]: asValue({
            graph: async () => ({ data: [{ id: 'order_1' }] }),
        }),
        [Modules.CUSTOMER]: asValue({
            listCustomers: async () => [{ id: 'cus_1' }],
            retrieveCustomer: async () => ({
                email: 'Sam@Example.test',
                id: 'cus_1',
            }),
        }),
        [Modules.EVENT_BUS]: asValue(pretendEventBus(calls.emit)),
        [Modules.LOCKING]: asValue({
            execute: (_: string, work: () => unknown) => work(),
        }),
        [ORDERS_MODULE]: asValue({
            listOrderRecords: calls.listOrderRecords,
        }),
        [PAYMENTS_MODULE]: asValue({
            listRefundRecords: calls.listRefundRecords,
        }),
        [PEOPLE_MODULE]: asValue(people),
    });
});

describe('asking', () => {
    it.each([
        [PrivacyKind.Copy, 'privacy_confirm_copy'],
        [PrivacyKind.Erase, 'privacy_confirm_erase'],
    ])('for a %s only sends the link', async (kind, mail) => {
        expect(await ask(kind)).toEqual({ kind, waitsForOrders: false });
        expect(people.createPrivacyRequests).toHaveBeenCalledExactlyOnceWith({
            contact: EMAIL,
            email_key: 'invented-key',
            kind,
            language: 'tr',
            waits_for_orders: false,
        });
        expect(calls.queueMessage).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                language: 'tr',
                key: `account:${mail}:link_1`,
                kind: mail,
                receiver: EMAIL,
            }),
        );
        expect(people.updatePrivacyRequests).not.toHaveBeenCalled();
        expect(calls.raiseAlert).not.toHaveBeenCalled();
        expect(calls.emit).not.toHaveBeenCalled();
    });

    it('again gives the first request and no second mail', async () => {
        people.listPrivacyRequests.mockResolvedValue([ASKED]);
        people.listOneTimeLinks.mockResolvedValue([{ id: 'link_1' }]);
        await ask(PrivacyKind.Erase);
        expect(people.createPrivacyRequests).not.toHaveBeenCalled();
        expect(calls.queueMessage).not.toHaveBeenCalled();
    });

    it('sends a new link for it when the first one has ended', async () => {
        people.listPrivacyRequests.mockResolvedValue([ASKED]);
        await ask(PrivacyKind.Erase);
        expect(people.createPrivacyRequests).not.toHaveBeenCalled();
        expect(people.makeLink).toHaveBeenCalledWith(
            expect.objectContaining({ subject: 'privreq_1' }),
        );
        expect(calls.queueMessage).toHaveBeenCalledOnce();
    });

    it('sends no link for a request that was confirmed', async () => {
        people.listPrivacyRequests.mockResolvedValue([
            { ...ASKED, state: PrivacyState.Working },
        ]);
        await ask(PrivacyKind.Erase);
        expect(calls.queueMessage).not.toHaveBeenCalled();
    });

    it('takes the request back when the mail fails', async () => {
        calls.queueMessage.mockRejectedValue(new Error('Invented fault'));
        await expect(ask(PrivacyKind.Copy)).rejects.toThrow();
        expect(people.deletePrivacyRequests).toHaveBeenCalledWith('privreq_1');
        expect(people.deleteOneTimeLinks).toHaveBeenCalledWith('link_1');
    });
});

describe('waiting for open orders', () => {
    function orderIs(state: string): void {
        calls.listOrderRecords.mockImplementation(
            async ({ state: wanted }: { state?: readonly string[] }) =>
                wanted === undefined || wanted.includes(state)
                    ? [{ order_id: 'order_1' }]
                    : [],
        );
    }

    it.each([
        ['received', true],
        ['payment_expired', true],
        ['cancel_requested', true],
        ['picked_up', false],
        ['not_picked_up', false],
        ['cancelled', false],
    ])('an order that is %s: %s', async (state, waitsForOrders) => {
        orderIs(state);
        expect(await ask(PrivacyKind.Erase)).toMatchObject({
            waitsForOrders,
        });
        expect(await ask(PrivacyKind.Copy)).toMatchObject({
            waitsForOrders: false,
        });
    });

    it('also counts a refund that is on its way', async () => {
        orderIs('cancelled');
        calls.listRefundRecords.mockResolvedValue([
            { id: 'refrec_1', order_id: 'order_1' },
        ]);
        expect(await ask(PrivacyKind.Erase)).toMatchObject({
            waitsForOrders: true,
        });
    });
});

describe('confirming', () => {
    it('tells staff and sends the event with only the id', async () => {
        people.listPrivacyRequests.mockResolvedValue([ASKED]);
        expect(await confirm()).toEqual({
            kind: PrivacyKind.Erase,
            waitsForOrders: false,
        });
        expect(people.updatePrivacyRequests).toHaveBeenCalledExactlyOnceWith({
            id: 'privreq_1',
            language: 'fa',
            state: PrivacyState.Confirmed,
            waits_for_orders: false,
        });
        expect(calls.raiseAlert).toHaveBeenCalledExactlyOnceWith({
            kind: 'privacy_request',
            subject: { id: 'privreq_1', type: 'privacy_request' },
            values: {
                confirmedAt: expect.any(String) as unknown,
                request: PrivacyKind.Erase,
                requestId: 'privreq_1',
            },
        });
        const events = calls.emit.mock.calls.flatMap(([told]) => told);
        const sent = events.filter(
            (event) => event.name === 'shop.privacy.confirmed',
        );
        expect(sent.map(({ data }) => data)).toEqual([
            { requestId: 'privreq_1' },
        ]);
    });

    it('starts nothing twice', async () => {
        people.listPrivacyRequests.mockResolvedValue([
            { ...ASKED, state: PrivacyState.Confirmed },
        ]);
        await confirm();
        expect(people.updatePrivacyRequests).not.toHaveBeenCalled();
        expect(calls.raiseAlert).not.toHaveBeenCalled();
    });

    it('starts nothing with a link that was used', async () => {
        people.useLink.mockImplementation(() =>
            throwProblem(ProblemCode.LinkUsed, {}),
        );
        const problem = await confirm().then(
            () => null,
            (error: unknown) => readProblem(error),
        );
        expect(problem?.code).toBe(ProblemCode.LinkUsed);
        expect(people.updatePrivacyRequests).not.toHaveBeenCalled();
    });
});
