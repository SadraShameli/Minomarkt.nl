import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    noteLogRead,
    readLog,
} from '../../../src/modules/staff/log-overview.ts';
import { readStaff } from '../../../src/modules/staff/overview.ts';
import { adminScreen } from '../../../src/telegram/commands/beheer.ts';
import cache from '../../../src/telegram/commands/cache.ts';
import log from '../../../src/telegram/commands/log.ts';
import wie from '../../../src/telegram/commands/wie.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import { statusScreen } from '../../../src/telegram/screens/status.ts';
import { refreshSite } from '../../../src/workflows/system/refresh-site.ts';

vi.mock(
    '../../../src/modules/staff/log-overview.ts',
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import('../../../src/modules/staff/log-overview.ts')
        >()),
        noteLogRead: vi.fn(),
        readLog: vi.fn(),
    }),
);
vi.mock('../../../src/modules/staff/overview.ts', () => ({
    readStaff: vi.fn(),
}));
vi.mock('../../../src/workflows/messages/shop-details.ts', () => ({
    readShopDetails: async () => ({
        dashboardUrl: 'https://dashboard.example.test/app',
    }),
}));
vi.mock('../../../src/workflows/system/refresh-site.ts', () => ({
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
        const handler = log.screens?.find(({ code }) => code === ScreenCode.Log);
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
            input: expect.objectContaining({ key: 'telegram:kitchen:7' }),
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
