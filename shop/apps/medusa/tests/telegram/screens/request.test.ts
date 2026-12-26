import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ActionCode,
    readButton,
    ScreenCode,
} from '@minomarkt/emails/chat/buttons';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import { Role } from '@minomarkt/shared/values/people';
import { FormKind } from '@minomarkt/shared/values/requests';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import type { Screen } from '../../../src/telegram/screen.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import part, {
    listOfDays,
} from '../../../src/telegram/screens/request.ts';
import { askToHandle } from '../../../src/workflows/requests/handle-request.ts';
import {
    readRequest,
    readRequests,
} from '../../../src/workflows/requests/read-requests.ts';

const saved = vi.hoisted(() => new Map<string, string>());

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/telegram/access.ts', () => ({ openPersonal: vi.fn() }));
vi.mock('../../../src/telegram/session-store.ts', () => ({
    readArgument: async (_: unknown, subject: string) =>
        subject.startsWith('~') ? (saved.get(subject) ?? null) : subject,
    saveArgument: async (_: unknown, value: string) => {
        const code = `~code${saved.size}`;
        saved.set(code, value);
        return code;
    },
}));
vi.mock('../../../src/workflows/messages/shop-details.ts', () => ({
    readShopDetails: async () => ({
        dashboardUrl: 'https://dashboard.example.test/app',
    }),
}));
vi.mock('../../../src/workflows/requests/handle-request.ts', () => ({
    askToHandle: vi.fn(),
    handleConfirmed: vi.fn(),
}));
vi.mock(
    '../../../src/workflows/requests/read-requests.ts',
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import('../../../src/workflows/requests/read-requests.ts')
        >()),
        readAssignees: async () => [
            { id: 'staff_1', name: 'Eva' },
            { id: 'staff_2', name: 'Bram' },
        ],
        readRequest: vi.fn(),
        readRequests: vi.fn(),
    }),
);

const ID = `formreq_${'0'.repeat(26)}`;
const request: RequestForStaff = {
    answers: [
        { label: 'Naam', value: 'Anna Voorbeeld' },
        { label: 'Telefoon', value: '+31612345678' },
        { label: 'Wensen', value: 'Graag zonder noten' },
    ],
    assignedTo: null,
    box: 'active',
    closedAt: null,
    email: null,
    form: FormKind.Catering,
    history: [],
    id: ID,
    name: 'Anna Voorbeeld',
    page: '',
    phone: '+31612345678',
    possibleActions: ['unread', 'spam', 'trash', 'assign', 'close'],
    read: true,
    revision: 3,
    sentAt: '2027-01-09T10:00:00.000Z',
    signup: null,
};

const listTelegramChats = vi.fn();

function contextOf(role: Role = Role.Owner): ShopContext {
    return {
        shop: {
            person: { id: 'staff_1', name: 'Eva', role },
            scope: {
                resolve: () => ({ listTelegramChats }),
            } as unknown as MedusaContainer,
        },
    } as ShopContext;
}

async function open(
    code: ScreenCode,
    subject: string,
    role?: Role,
    page = 1,
): Promise<Screen> {
    const handler = part.screens?.find((one) => one.code === code);
    if (!handler) {
        throw new Error(`No screen ${code}`);
    }
    return handler.open(contextOf(role), { page, subject });
}

beforeEach(() => {
    vi.clearAllMocks();
    saved.clear();
    listTelegramChats.mockResolvedValue([
        { forms: [FormKind.Catering] },
        { forms: [FormKind.Contact, FormKind.Catering] },
    ]);
    vi.mocked(readRequest).mockResolvedValue(request);
});

describe('/formulieren', () => {
    it.each([
        ['', 7],
        ['7', 7],
        ['14', 30],
        ['90', 90],
        ['365', null],
        ['0', null],
    ])('with "%s" shows %s days', (typed, days) => {
        expect(listOfDays(typed)).toEqual({ days, view: 'inbox' });
    });

    it('merges the chosen forms by time, also on a later page', async () => {
        const at = (minute: number) =>
            new Date(Date.UTC(2027, 0, 9, 10, minute)).toISOString();
        const all = {
            [FormKind.Catering]: Array.from({ length: 25 }, (_, place) => ({
                ...request,
                id: `catering_${place}`,
                sentAt: at(58 - place * 2),
            })),
            [FormKind.Contact]: Array.from({ length: 3 }, (_, place) => ({
                ...request,
                form: FormKind.Contact,
                id: `contact_${place}`,
                sentAt: at(57 - place * 2),
            })),
            [FormKind.Newsletter]: [request],
        };
        vi.mocked(readRequests).mockImplementation(
            async (_, { form, page }) => {
                const own = all[form ?? FormKind.Newsletter];
                return {
                    numbers: {} as never,
                    requests: own.slice((page - 1) * 20, page * 20),
                    total: own.length,
                    unread: 0,
                };
            },
        );
        const first = await open(ScreenCode.Requests, 'inbox.30');
        expect(toText(first)).toContain('28 inzendingen');
        expect(toText(first)).toMatch(
            /1\. Cateringaanvraag[^\n]*\n[^\n]*2\. Contact/,
        );
        expect(first.pages).toMatchObject({ subject: 'inbox.30', total: 4 });
        const last = await open(
            ScreenCode.Requests,
            'inbox.30',
            Role.Staff,
            4,
        );
        expect(last.items).toHaveLength(4);
        expect(JSON.stringify(last.items)).toContain('catering_24');
        expect(
            vi
                .mocked(readRequests)
                .mock.calls.some(([, { form }]) => form === 'newsletter'),
        ).toBe(false);
    });

    it('says so when the owner chose no form', async () => {
        listTelegramChats.mockResolvedValue([]);
        expect(toText(await open(ScreenCode.Requests, ''))).toContain(
            'Kies eerst formulieren',
        );
        expect(readRequests).not.toHaveBeenCalled();
    });
});

describe('one request', () => {
    it('gives staff the answers and no change button', async () => {
        const screen = await open(ScreenCode.Request, ID, Role.Staff);
        const text = toText(screen);
        expect(text).toContain('📞 +31612345678');
        expect(text).toContain('Wensen: Graag zonder noten');
        expect(JSON.stringify(screen.rows)).not.toContain(
            `:${ActionCode.RequestHandle}:`,
        );
        expect(text).not.toContain('[Toewijzen]');
    });

    it('gives the owner every possible change', async () => {
        const text = toText(await open(ScreenCode.Request, `${ID}.spam.90`));
        for (const label of [
            'Markeer als ongelezen',
            'Markeer als spam',
            'Naar prullenbak',
            'Toewijzen',
            'Markeer als afgehandeld',
        ]) {
            expect(text).toContain(`[${label}]`);
        }
    });

    it('is not found when its form is not chosen', async () => {
        listTelegramChats.mockResolvedValue([{ forms: [FormKind.Contact] }]);
        for (const code of [ScreenCode.Request, ScreenCode.RequestPeople]) {
            const text = toText(await open(code, ID));
            expect(text).toContain('Inzending niet gevonden');
            expect(text).not.toContain('Anna');
        }
    });

    it('names a former member of staff', async () => {
        vi.mocked(readRequest).mockResolvedValue({
            ...request,
            assignedTo: { id: 'staff_9', name: 'Kim' },
        });
        expect(toText(await open(ScreenCode.Request, ID))).toContain(
            'Toegewezen aan een voormalig medewerker',
        );
    });
});

describe('a change', () => {
    const start = (subject: string) => {
        const [action] = part.actions ?? [];
        return action?.start(contextOf(), { page: 1, subject });
    };

    beforeEach(() => {
        vi.mocked(askToHandle).mockImplementation(async () =>
            throwProblem(ProblemCode.NeedsConfirmation, {
                code: 'abcdefghijklmnopqrst_-',
                expiresAt: '2027-01-09T16:35:00.000Z',
                lines: ['De aanvraag van Anna Voorbeeld: Markeer als spam'],
                orders: null,
            }),
        );
    });

    it('asks first with the revision that was shown', async () => {
        await start(`${ID}.spam.3`);
        expect(askToHandle).toHaveBeenCalledWith(
            expect.anything(),
            expect.anything(),
            {
                action: 'spam',
                assignTo: null,
                isMany: false,
                requests: [{ id: ID, revision: 3 }],
            },
        );
    });

    it('assigns to the chosen member of staff', async () => {
        const screen = await open(ScreenCode.RequestPeople, ID);
        const [, bram] = screen.items ?? [];
        const button =
            bram && 'data' in bram ? readButton(bram.data) : null;
        await start(button && 'subject' in button ? button.subject : '');
        expect(askToHandle).toHaveBeenCalledWith(
            expect.anything(),
            expect.anything(),
            expect.objectContaining({
                action: 'assign',
                assignTo: 'staff_2',
            }),
        );
    });

    it('does nothing with a button that expired', async () => {
        const screen = await start('~gone');
        expect(screen ? toText(screen) : '').toContain('verlopen');
        expect(askToHandle).not.toHaveBeenCalled();
    });
});
