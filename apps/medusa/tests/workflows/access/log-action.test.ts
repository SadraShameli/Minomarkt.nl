import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { captureError } from '@minomarkt/observability/logger';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LoggedAction } from '~/modules/staff/access/log-details';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { NewLogRow } from '~/modules/staff/service';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import { logAction, type LogActionInput } from '~/workflows/access/log-action';

interface Queued {
    readonly key: string;
    readonly kind: string;
    readonly place: string;
    readonly values: Readonly<Record<string, unknown>>;
}

const { queue } = vi.hoisted(() => ({
    queue: vi.fn<(message: Queued) => void>(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));

vi.mock('~/workflows/messages/queue-message', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        queueMessage: sdk.createStep(
            'queue-message',
            async (message: Queued) => {
                queue(message);
                return new sdk.StepResponse({ id: message.key });
            },
        ),
    };
});

const REFRESH: LogActionInput = {
    action: LoggedAction.SystemRefresh,
    channel: Channel.Dashboard,
    details: { emptied: 12, unanswered: 0 },
    key: 'invented-key',
    person: {
        kind: ActorKind.Staff,
        name: 'Invented Person',
        role: Role.Owner,
        staffId: 'staff_invented',
    },
    result: ActionResult.Done,
    subject: null,
};

const SWITCH: LogActionInput = {
    ...REFRESH,
    action: LoggedAction.AvailabilitySet,
    details: { changed: true, on: false },
    subject: 'prod_invented',
    title: 'Invented dish',
};

const CHATS = [
    { chat_id: '-1000000000001', id: 'tgchat_kitchen' },
    { chat_id: '-1000000000002', id: 'tgchat_owners' },
    { chat_id: '1001', id: 'tgchat_own' },
];

const failWhen = createStep('log-test-fail', async (fails: boolean) => {
    if (fails) {
        throw new Error('Invented fault');
    }
});

const act = createWorkflow(
    'log-test-act',
    (input: WorkflowData<{ entry: LogActionInput; fails: boolean }>) => {
        logAction(input.entry);
        failWhen(input.fails);
        return new WorkflowResponse(undefined);
    },
);

let rows: NewLogRow[];
let scope: MedusaContainer;

async function run(entry: LogActionInput, fails = false): Promise<void> {
    await act(scope).run({ input: { entry, fails } });
}

beforeEach(() => {
    vi.resetAllMocks();
    rows = [];
    scope = createMedusaContainer();
    scope.register(
        STAFF_MODULE,
        asValue({
            listActionLogs: async () => rows.toReversed(),
            addLogRow: async (row: NewLogRow) => {
                if (rows.some(({ key }) => key === row.key)) {
                    return false;
                }
                rows.push(row);
                return true;
            },
        }),
    );
    scope.register(
        TELEGRAM_MODULE,
        asValue({ listTelegramChats: async () => CHATS }),
    );
});

describe('logAction', () => {
    it('writes the row and one line per group', async () => {
        await run(REFRESH);
        expect(rows).toHaveLength(1);
        expect(queue.mock.calls.map(([message]) => message.key)).toEqual([
            'log:invented-key:tgchat_kitchen',
            'log:invented-key:tgchat_owners',
        ]);
        expect(queue.mock.calls[0]?.[0]).toMatchObject({
            kind: 'staff_log',
            place: 'tgchat_kitchen',
            values: {
                action: 'system.refresh',
                details: { emptied: 12, unanswered: 0 },
                person: 'Invented Person',
                subject: null,
                title: null,
            },
        });
    });

    it('uses the same row and the same keys when it is repeated', async () => {
        await run(REFRESH);
        await run(REFRESH);
        expect(rows).toHaveLength(1);
        expect(
            new Set(queue.mock.calls.map(([message]) => message.key)).size,
        ).toBe(2);
    });

    it.each([
        LoggedAction.CouponMake,
        LoggedAction.PickupClose,
        LoggedAction.PickupReopen,
        LoggedAction.PointsCorrect,
    ] as const)('tells the groups about %s', async (action) => {
        await run({ ...REFRESH, action, details: {} });
        expect(queue).toHaveBeenCalledTimes(2);
    });

    it('names the order that was moved, only in the line', async () => {
        await run({
            ...REFRESH,
            action: LoggedAction.OrderMove,
            subject: 'order_1042',
            details: {},
            title: '#1042',
        });
        expect(queue.mock.calls[0]?.[0]).toMatchObject({
            subject: { id: 'order_1042', type: 'order' },
            values: { title: '#1042' },
        });
        expect(JSON.stringify(rows)).not.toContain('#1042');
    });

    it('names the dish that was switched off, only in the line', async () => {
        await run(SWITCH);
        expect(queue.mock.calls[0]?.[0].values.title).toBe('Invented dish');
        expect(JSON.stringify(rows)).not.toContain('Invented dish');
    });

    it('stays silent for a dish that was off already', async () => {
        await run({ ...SWITCH, details: { changed: false, on: false } });
        expect(rows).toHaveLength(1);
        expect(queue).not.toHaveBeenCalled();
    });

    it('stays silent for a day that was closed already', async () => {
        await run({
            ...REFRESH,
            action: LoggedAction.PickupClose,
            details: { changed: false },
            subject: '2027-01-09',
        });
        expect(queue).not.toHaveBeenCalled();
    });

    it.each([
        [
            'another action',
            { ...REFRESH, action: LoggedAction.JobRun, details: {} },
        ],
        ['a refused action', { ...REFRESH, result: ActionResult.Refused }],
        [
            'work of the shop itself',
            {
                ...REFRESH,
                channel: Channel.System,
                person: { kind: ActorKind.System },
            },
        ],
    ] satisfies [string, LogActionInput][])(
        'queues no line for %s',
        async (_name, entry) => {
            await run(entry);
            expect(rows).toHaveLength(1);
            expect(queue).not.toHaveBeenCalled();
        },
    );

    it('keeps the action and the other line when one is lost', async () => {
        queue.mockImplementationOnce(() => {
            throw new Error('Invented fault');
        });
        await run(REFRESH);
        expect(rows).toHaveLength(1);
        expect(queue).toHaveBeenCalledTimes(2);
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('adds a failed row when the workflow is undone', async () => {
        await expect(run(REFRESH, true)).rejects.toMatchObject({
            message: 'Invented fault',
        });
        expect(rows.map(({ result }) => result)).toEqual(['done', 'failed']);
    });

    it('fails when the row cannot be written', async () => {
        scope.register(
            STAFF_MODULE,
            asValue({
                addLogRow: async () => {
                    throw new Error('Invented database fault');
                },
            }),
        );
        await expect(run(REFRESH)).rejects.toMatchObject({
            message: 'Invented database fault',
        });
        expect(queue).not.toHaveBeenCalled();
    });
});
