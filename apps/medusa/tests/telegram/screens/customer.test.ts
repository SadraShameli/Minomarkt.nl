import type { MedusaContainer } from '@medusajs/framework/types';
import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';
import punten from '~/telegram/commands/punten';
import type { ShopContext } from '~/telegram/context';
import { openForm } from '~/telegram/forms/base';
import { pointsForm } from '~/telegram/forms/points';
import { readPage } from '~/telegram/pages';
import type { Screen } from '~/telegram/screen';
import { toText } from '~/telegram/screen-text';
import part, { personScreen } from '~/telegram/screens/customer';
import { startCorrectingPoints } from '~/workflows/customers/correct-points';
import { findPeople } from '~/workflows/customers/read/find-people';
import { readPerson } from '~/workflows/customers/read/person';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/telegram/access', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    openPersonal: vi.fn(),
}));
vi.mock('~/telegram/forms/base', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    openForm: vi.fn(async () => null),
}));
vi.mock('~/telegram/session-store', () => ({
    FORM_WORKS_FOR_IN_MS: 1,
    readArgument: vi.fn(),
    removeOldForm: vi.fn(),
    saveArgument: async () => '~abcdefghijkl',
}));
vi.mock('~/workflows/customers/correct-points', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    startCorrectingPoints: vi.fn(),
}));
vi.mock('~/workflows/customers/read/find-people', () => ({
    findAccountId: async () => 'cus_1',
    findPeople: vi.fn(),
}));
vi.mock('~/workflows/customers/read/person', () => ({
    readPerson: vi.fn(),
}));
vi.mock('~/workflows/customers/read/points-history', () => ({
    POINTS_PER_PAGE: 20,
    readPointsHistory: async () => ({ entries: [], total: 0, waiting: [] }),
}));

type Person = Parameters<typeof personScreen>[0];

const account: Person = {
    blockedAddress: null,
    contact: {
        email: 'anna@example.test',
        firstName: 'Anna',
        lastName: 'Voorbeeld',
        phone: '+31612345678',
    },
    customerId: 'cus_1',
    customerSince: '2026-05-01T10:00:00.000Z',
    emailConfirmed: true,
    expiryIsUnknown: false,
    guestKey: null,
    kind: ActorKind.Customer,
    lastOrderAt: '2027-01-09T10:00:00.000Z',
    lastSignInAt: null,
    orders: 3,
    pickedUpOrders: 3,
    points: {
        balance: 120,
        held: 0,
        nextExpiry: { day: '2027-03-01', points: 1 },
        pending: 15,
    },
    sameEmailAsAnother: false,
    signInWays: [],
};
const guest: Person = {
    ...account,
    contact: { ...account.contact, email: null },
    customerId: null,
    customerSince: null,
    guestKey: 'order_1',
    kind: ActorKind.Guest,
};

const scope = {} as MedusaContainer;

function contextOf(words = '', role: Role = Role.Owner): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'klant', words },
            bot: 'kitchen',
            person: { id: 'staff_1', name: 'Eva', role },
            scope,
        },
    } as ShopContext;
}

const shown = (screen: Screen | null | undefined) =>
    screen ? toText(screen) : '';

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(findPeople).mockResolvedValue([account, guest]);
});

describe('/klant', () => {
    it('finds a guest without an email address by phone', async () => {
        vi.mocked(findPeople).mockResolvedValue([guest]);
        const screen = await part.command?.open(contextOf('0612345678'));
        expect(findPeople).toHaveBeenCalledWith(scope, '0612345678');
        expect(shown(screen)).toContain(
            'Anna Voorbeeld · +31612345678 · 3 bestellingen · gast',
        );
        expect(screen?.items?.[0]).toMatchObject({
            data: '2:s:cu:order_1.cu.~abcdefghijkl:',
        });
    });

    it('shows a customer with points and what expires', () => {
        const text = toText(personScreen(account, [], Role.Owner));
        for (const line of [
            'anna@example.test · +31612345678',
            '120 punten',
            '15 punten staan nog open',
            '1 punt vervalt op 1 mrt 2027.',
            'Punten corrigeren…',
        ]) {
            expect(text).toContain(line);
        }
        expect(toText(personScreen(account, [], Role.Staff))).not.toContain(
            'Punten corrigeren…',
        );
    });

    it('cuts a long name at 48 signs', () => {
        const contact = {
            ...account.contact,
            firstName: 'a'.repeat(60),
            lastName: '',
        };
        expect(
            personScreen({ ...account, contact }, [], Role.Staff).title,
        ).toBe(`${'a'.repeat(47)}…`);
    });

    it('shows a guest without points', () => {
        const text = toText(personScreen(guest, [], Role.Owner));
        expect(text).toContain('Gast, zonder account');
        expect(text).not.toContain('Mino Punten');
    });

    it('says that a customer is gone', async () => {
        vi.mocked(readPerson).mockImplementation(async () =>
            throwProblem(ProblemCode.NotFound, {}),
        );
        const handler = part.screens?.find(
            ({ code }) => code === ScreenCode.Customer,
        );
        const screen = await handler?.open(contextOf(), {
            page: 1,
            subject: 'cus_gone',
        });
        expect(shown(screen)).toContain('Klant niet gevonden');
    });
});

describe('/punten', () => {
    const open = (words: string) => punten.command?.open(contextOf(words));

    function askIt() {
        vi.mocked(startCorrectingPoints).mockImplementation(async () =>
            throwProblem(ProblemCode.NeedsConfirmation, {
                code: 'abcdefghijklmnopqrst_-',
                expiresAt: '2027-01-09T16:35:00.000Z',
                lines: ['Saldo nu: 120 punten.', 'Nieuw saldo: 100 punten.'],
                orders: null,
            }),
        );
    }

    it('asks with everything typed at once', async () => {
        askIt();
        const text = shown(await open('anna@example.test -20 te laat klaar'));
        expect(startCorrectingPoints).toHaveBeenCalledWith(
            scope,
            expect.objectContaining({ channel: 'telegram' }),
            'cus_1',
            expect.objectContaining({
                key: expect.any(String) as unknown,
                points: -20,
                reason: 'te laat klaar',
            }),
        );
        expect(text).toContain('Nieuw saldo: 100 punten.');
        expect(text).toContain('[Ja, boek -20 punten]');
    });

    it.each(['cus_1', 'cus_1 50', 'cus_1 veel punten'])(
        'opens the form for "%s"',
        async (words) => {
            await open(words);
            expect(openForm).toHaveBeenCalledWith(
                expect.anything(),
                pointsForm,
                'cus_1',
            );
        },
    );

    it('explains itself without a customer', async () => {
        expect(shown(await open(''))).toContain(
            '/punten klant [punten] [reden]',
        );
    });

    it('refuses zero at the question about points', async () => {
        const [points] = pointsForm.fields;
        expect(await points?.check?.(contextOf(), 0, {})).toContain('niet nul');
        expect(await points?.check?.(contextOf(), 50, {})).toBeNull();
    });

    it('books with the confirmation and shows the new balance', async () => {
        vi.mocked(startCorrectingPoints).mockResolvedValue({ balance: 100 });
        const work = punten.actions?.find(
            ({ code }) => code === ActionCode.PointsCorrect,
        )?.afterConfirming;
        const screen =
            work && 'confirm' in work
                ? await work.confirm(contextOf(), 'secret', 'cus_1')
                : null;
        expect(startCorrectingPoints).toHaveBeenCalledWith(
            scope,
            expect.anything(),
            'cus_1',
            { confirmation: 'secret' },
        );
        expect(shown(screen)).toContain('Het nieuwe saldo is 100 punten.');
    });
});

describe('a page of 8 out of pages of 20', () => {
    const all = Array.from({ length: 45 }, (_, place) => place);
    const read = vi.fn(async (page: number) => ({
        items: all.slice((page - 1) * 20, page * 20),
        total: all.length,
    }));

    it.each([
        [1, all.slice(0, 8), 1],
        [3, all.slice(16, 24), 2],
        [6, all.slice(40, 45), 1],
    ])('page %i', async (page, items, reads) => {
        read.mockClear();
        expect(await readPage(page, 20, read)).toMatchObject({
            count: 45,
            items,
            page,
            total: 6,
        });
        expect(read).toHaveBeenCalledTimes(reads);
    });

    it('that no longer exists gives the last one', async () => {
        expect(await readPage(9, 20, read)).toMatchObject({ page: 6 });
    });
});
