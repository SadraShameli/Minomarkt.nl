import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { matching } from '@minomarkt/medusa/tests/matching';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { noteLogRead, readLog } from '~/modules/staff/log-overview';
import { readStaff } from '~/modules/staff/overview';
import { adminScreen } from '~/telegram/commands/beheer';
import cache from '~/telegram/commands/cache';
import log from '~/telegram/commands/log';
import wie from '~/telegram/commands/wie';
import type { ShopContext } from '~/telegram/context';
import { toText } from '~/telegram/screen-text';
import { statusScreen } from '~/telegram/screens/status';
import { refreshSite } from '~/workflows/system/refresh-site';

vi.mock('~/modules/staff/log-overview', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    noteLogRead: vi.fn(),
    readLog: vi.fn(),
}));
vi.mock('~/modules/staff/overview', () => ({
    readStaff: vi.fn(),
}));
vi.mock('~/workflows/messages/shop-details', () => ({
    readShopDetails: async () => ({
        dashboardUrl: 'https://dashboard.example.test/app',
    }),
}));
vi.mock('~/workflows/system/refresh-site', () => ({
    refreshSite: vi.fn(),
}));

const TIME = '2027-01-09T16:00:00.000Z';
const members = [
    { id: 'staff_1', name: 'Eva Voorbeeld' },
    { id: 'staff_2', name: 'Bram Voorbeeld' },
];
const listStaffMembers = vi.fn(async ({ id }: { id?: string }) =>
    members.filter((member) => id === undefined || member.id === id),
);

function contextOf(name: string, words = ''): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name, words },
            bot: 'kitchen',
            person: { id: 'staff_1', name: 'Eva Voorbeeld', role: Role.Owner },
            scope: {
                resolve: () => ({ listStaffMembers }),
            } as unknown as MedusaContainer,
        },
        update: { update_id: 7 },
    } as ShopContext;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readLog).mockResolvedValue({
        lines: [
            {
                action: 'order.delay',
                channel: 'telegram',
                details: {},
                id: 'log_1',
                order: { id: 'order_1', number: '1042' },
                person: { id: 'staff_2', name: 'Bram Voorbeeld' },
                result: 'done',
                role: 'staff',
                subject: 'order_1',
                time: TIME,
            },
        ],
        total: 17,
    });
});

describe('/log', () => {
    const open = async (words: string) => {
        const screen = await log.command?.open(contextOf('log', words));
        return screen ? toText(screen) : '';
    };

    it.each([
        ['', {}],
        ['geweigerd', { result: 'refused' }],
        ['Mislukt', { result: 'failed' }],
        ['bestelling #1042', { order: '1042' }],
        ['medewerker bram', { person: 'staff_2' }],
    ])('"%s" filters the log and is logged', async (words, filters) => {
        await open(words);
        expect(readLog).toHaveBeenCalledWith(expect.anything(), filters, {
            page: 1,
            perPage: 8,
        });
        expect(noteLogRead).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ channel: 'telegram' }),
            filters,
        );
    });

    it('says that it does not know a filter', async () => {
        expect(await open('gisteren')).toContain(
            'Ik ken het filter ‘gisteren’ niet. Je ziet alle acties.',
        );
        expect(await open('')).not.toContain('Je ziet');
        expect(await open('geweigerd')).not.toContain('Je ziet');
    });

    it('shows who did what, when and to which order', async () => {
        const text = await open('');
        expect(text).toContain('Beheerlog · 17 acties');
        expect(text).toContain('9 jan 2027 17:00 · Gelukt · Bram Voorbeeld');
        expect(text).toContain('Bestelling vertraagd · #1042');
        expect(text).toContain('Pagina 1/3');
        expect(text).toContain(
            'https://dashboard.example.test/app/settings/logboek',
        );
    });

    it('asks who is meant when more people have the name', async () => {
        const text = await open('medewerker voorbeeld');
        expect(text).toContain('Wie bedoel je?');
        expect(text).toContain('Bram Voorbeeld]');
        expect(readLog).not.toHaveBeenCalled();
    });

    it('keeps the filter on another page', async () => {
        const handler = log.screens?.find(
            ({ code }) => code === ScreenCode.Log,
        );
        const screen = await handler?.open(contextOf('log'), {
            page: 2,
            subject: 'person.staff_2',
        });
        expect(readLog).toHaveBeenCalledWith(
            expect.anything(),
            { person: 'staff_2' },
            { page: 2, perPage: 8 },
        );
        expect(screen?.pages).toMatchObject({ subject: 'person.staff_2' });
        expect(screen ? toText(screen) : '').toContain(
            'Beheerlog · Bram Voorbeeld',
        );
    });
});

describe('/wie', () => {
    it('shows linked accounts per role, and logs the reading', async () => {
        const member = {
            email: 'eva@example.test',
            id: 'staff_1',
            invitation: null,
            lastSignInAt: null,
            name: 'Eva Voorbeeld',
            on: true,
            role: Role.Owner,
            savedState: 'state_1',
            secondStepDone: true,
            telegramNumbers: ['1001'],
            userId: 'user_1',
        };
        vi.mocked(readStaff).mockResolvedValue([
            member,
            {
                ...member,
                id: 'staff_2',
                name: 'Bram Voorbeeld',
                role: Role.Staff,
                telegramNumbers: [],
            },
        ]);
        const screen = await wie.command?.open(contextOf('wie'));
        const text = screen ? toText(screen) : '';
        expect(text).toContain('Toegang tot de bot (1)');
        expect(text).toContain('Eva Voorbeeld · 1001 (jij)');
        expect(text).toContain('Medewerkers · 0');
        expect(text).not.toContain('eva@example.test');
        expect(readStaff).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ channel: 'telegram' }),
        );
    });
});

describe('/beheer', () => {
    it.each([
        [1, '1 afhaalsluiting gepland'],
        [2, '2 afhaalsluitingen gepland'],
    ])('counts %i planned closings', (closings, words) => {
        expect(toText(adminScreen(closings))).toContain(words);
    });
});

describe('/cache', () => {
    it.each([
        [[], 'zijn geleegd'],
        [['site' as const], 'gaf geen antwoord'],
    ])('tells what happened', async (unanswered, words) => {
        const run = vi.fn(async () => ({
            result: { emptied: [], unanswered },
        }));
        vi.mocked(refreshSite).mockReturnValue({ run } as never);
        const work = cache.actions?.[0]?.afterConfirming;
        const screen =
            work && 'carryOut' in work
                ? await work.carryOut(contextOf('cache'), {})
                : null;
        expect(screen ? toText(screen) : '').toContain(words);
        expect(run).toHaveBeenCalledWith({
            input: matching(
                expect.objectContaining({ key: 'telegram:kitchen:7' }),
            ),
        });
    });
});

describe('Systeemstatus', () => {
    it('shows bots, jobs and printers, also when a part fails', () => {
        const text = toText(
            statusScreen(
                {
                    jobs: { isRead: false },
                    printers: { isRead: false },
                    telegram: {
                        content: {
                            bots: [
                                {
                                    connection: 'disconnected',
                                    id: 'kitchen',
                                    lastError: null,
                                    lastErrorAt: null,
                                    lastUpdateAt: TIME,
                                    name: 'example_bot',
                                    waiting: 4,
                                },
                            ],
                            chats: [],
                        },
                        isRead: true,
                    },
                },
                new Map([['morning-report', TIME]]),
            ),
        );
        expect(text).toContain(
            'kitchen · controle nodig · laatste bericht 9 jan 2027 17:00 · wachtend: 4',
        );
        expect(text).toContain(
            'Ochtendrapport · uitgevoerd status onbeschikbaar · verstuurd 9 jan 2027 17:00',
        );
        expect(text).toContain('Deze status is nu niet te lezen.');
    });
});
