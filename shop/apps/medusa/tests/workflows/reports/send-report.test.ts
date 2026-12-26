import type { MedusaContainer } from '@medusajs/framework/types';
import { ReportKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { dueTurn } from '../../../src/lib/jobs/dutch-clock.ts';
import type { ReportToSend } from '../../../src/workflows/reports/send-report.ts';
import { sendReport } from '../../../src/workflows/reports/send-report.ts';

const known = vi.hoisted(() => ({
    audience: 'everyone',
    fails: new Set<string>(),
    keys: new Set<string>(),
    run: vi.fn(),
}));

vi.mock('@minomarkt/emails', () => ({
    CHAT_MESSAGES: { find: () => ({ audience: known.audience }) },
}));
vi.mock('@medusajs/framework/workflows-sdk', () => ({
    createWorkflow: () => () => ({ run: known.run }),
    WorkflowResponse: class {},
}));
vi.mock('../../../src/workflows/messages/queue-message.ts', () => ({
    queueMessage: vi.fn(),
}));
vi.mock('../../../src/workflows/messages/open-chats.ts', () => ({
    readOpenChats: async () => [{ id: 'group' }, { id: 'owner' }],
}));
vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    chatsForAudience: async (
        _scope: MedusaContainer,
        chats: readonly { id: string }[],
        audience: string,
    ) =>
        audience === 'owners'
            ? chats.filter(({ id }) => id === 'owner')
            : chats,
}));

const scope = {
    resolve: () => ({
        listMessages: async ({ key }: { key: readonly string[] }) =>
            key
                .filter((one) => known.keys.has(one))
                .map((one) => ({ key: one })),
    }),
} as unknown as MedusaContainer;

const VIEW = {
    blocks: [],
    contents: 'Verzonnen',
    dateName: 'Afhaaldag',
    madeAt: '2027-01-09T20:00:00.000Z',
    title: 'Dagrapport',
};
const read = vi.fn(async () => VIEW);

function report(values: Partial<ReportToSend> = {}): ReportToSend {
    return { day: '2027-01-09', kind: ReportKind.Evening, read, ...values };
}

function sentKeys(): string[] {
    return known.run.mock.calls.map(([{ input }]) => input.key);
}

beforeEach(() => {
    vi.clearAllMocks();
    known.audience = 'everyone';
    known.fails.clear();
    known.keys.clear();
    known.run.mockImplementation(
        async ({ input }: { input: { key: string; place: string } }) => {
            if (known.fails.has(input.place)) {
                throw new Error('Invented fault');
            }
            known.keys.add(input.key);
        },
    );
});

describe('sending a report', () => {
    it('goes to every chat with its own key', async () => {
        await expect(sendReport(scope, report())).resolves.toBe(2);
        expect(sentKeys()).toEqual([
            'report:evening:2027-01-09:group',
            'report:evening:2027-01-09:owner',
        ]);
        expect(known.run.mock.calls[0]?.[0].input).toMatchObject({
            place: 'group',
            values: VIEW,
        });
    });

    it('sends and reads nothing the second time that day', async () => {
        await sendReport(scope, report());
        await expect(sendReport(scope, report())).resolves.toBe(0);
        expect(known.run).toHaveBeenCalledTimes(2);
        expect(read).toHaveBeenCalledOnce();
    });

    it('goes again the next day', async () => {
        await sendReport(scope, report());
        await expect(
            sendReport(scope, report({ day: '2027-01-10' })),
        ).resolves.toBe(2);
    });

    it('goes only to owners when it is for them', async () => {
        known.audience = 'owners';
        await sendReport(scope, report({ kind: ReportKind.GoogleDay }));
        expect(sentKeys()).toEqual(['report:google_day:2027-01-09:owner']);
    });

    it('still reaches the other chats when one fails', async () => {
        known.fails.add('group');
        await expect(sendReport(scope, report())).rejects.toThrow(
            'Not every chat',
        );
        expect([...known.keys]).toEqual(['report:evening:2027-01-09:owner']);
    });
});

describe('the evening report after the server was down', () => {
    it.each([
        ['2027-01-09T20:40:00.000Z', '2027-01-09'],
        ['2027-01-09T21:10:00.000Z', null],
        ['2027-07-09T19:40:00.000Z', '2027-07-09'],
        ['2027-07-09T20:10:00.000Z', null],
    ])('at %s has the turn %s', (now, turn) => {
        expect(dueTurn('21:00', new Date(now))).toBe(turn);
    });
});
