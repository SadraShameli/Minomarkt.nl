import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import bestelling, {
    chooseScreen,
} from '../../../src/telegram/commands/bestelling.ts';
import zoek from '../../../src/telegram/commands/zoek.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import { toMessage } from '../../../src/telegram/screen.ts';
import {
    readArgument,
    saveArgument,
} from '../../../src/telegram/session-store.ts';
import { readAvailability } from '../../../src/workflows/catalogue/read/read-availability.ts';
import { findPeople } from '../../../src/workflows/customers/read/find-people.ts';
import { findRecord } from '../../../src/workflows/staff-orders/read/find-record.ts';
import { findOrders } from '../../../src/workflows/staff-orders/read/find-orders.ts';
import { inventShort } from '../invent-short.ts';

vi.mock('../../../src/telegram/access.ts', async (importOriginal) => ({
    ...(await importOriginal<
        typeof import('../../../src/telegram/access.ts')
    >()),
    openPersonal: vi.fn(),
}));
vi.mock('../../../src/telegram/session-store.ts', () => ({
    readArgument: vi.fn(),
    saveArgument: vi.fn(),
}));
vi.mock(
    '../../../src/workflows/catalogue/read/read-availability.ts',
    () => ({ readAvailability: vi.fn() }),
);
vi.mock('../../../src/workflows/customers/read/find-people.ts', () => ({
    findPeople: vi.fn(),
}));
vi.mock('../../../src/workflows/staff-orders/read/find-record.ts', () => ({
    findRecord: vi.fn(),
}));
vi.mock(
    '../../../src/workflows/staff-orders/read/find-orders.ts',
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import('../../../src/workflows/staff-orders/read/find-orders.ts')
        >()),
        findOrders: vi.fn(),
    }),
);

const scope = {} as MedusaContainer;
const dish = {
    id: 'prod_1',
    kind: 'dish',
    name: 'Falafel',
    offBy: null,
    offSince: null,
    offUntil: null,
    place: null,
    state: 'on',
    stock: null,
} as const;
const person = {
    contact: {
        email: 'anna@example.test',
        firstName: 'Anna',
        lastName: 'Voorbeeld',
        phone: '',
    },
    orders: 3,
};

function contextOf(name: string, words: string, role: Role = Role.Staff) {
    return {
        shop: {
            asked: { kind: 'command', name, words },
            person: { role },
            scope,
        },
    } as ShopContext;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(saveArgument).mockResolvedValue('~abcdefghijkl');
    vi.mocked(findPeople).mockResolvedValue([person] as never);
    vi.mocked(readAvailability).mockResolvedValue({
        deliveryUrl: '',
        found: [],
        off: [],
    });
    vi.mocked(findOrders).mockImplementation(async (_, { page }) => ({
        orders: Array.from({ length: page === 1 ? 20 : 10 }, (_order, place) =>
            inventShort(1000 + page * 20 + place),
        ),
        page,
        perPage: 20,
        total: 30,
    }));
});

describe('/bestelling', () => {
    it('names a number that does not exist', async () => {
        vi.mocked(findRecord).mockImplementation(async () =>
            throwProblem(ProblemCode.NotFound, {}),
        );
        const screen = await bestelling.command?.open(
            contextOf('bestelling', '#9999'),
        );
        expect(screen && toText(screen)).toContain(
            'Bestelling #9999 niet gevonden',
        );
    });

    it('offers a choice without a number', () => {
        const text = toText(chooseScreen([inventShort(1042)], true));
        expect(text).toContain('Welke bestelling?');
        expect(text).toContain('Openstaande bestellingen');
        expect(toText(chooseScreen([], false))).toContain(
            'Er zijn nog geen bestellingen.',
        );
    });
});

describe('/zoek', () => {
    const open = (words: string, role?: Role) =>
        zoek.command?.open(contextOf('zoek', words, role));

    it('shows at most 24 orders, 8 per page', async () => {
        const screen = await open('');
        expect(screen?.items).toHaveLength(8);
        expect(screen?.pages).toMatchObject({ page: 1, total: 3 });
        expect(findOrders).toHaveBeenCalledTimes(2);
        expect(JSON.stringify(screen?.rows)).toContain('2:s:st:all:');
    });

    it('never puts a typed word in a button', async () => {
        const screen = await open('Anna  Voorbeeld');
        expect(saveArgument).toHaveBeenCalledWith(scope, 'Anna Voorbeeld');
        const keyboard = screen && toMessage(screen).content.reply_markup;
        expect(JSON.stringify(keyboard?.inline_keyboard)).toContain(
            '2:s:sr:~abcdefghijkl:2',
        );
        const data = keyboard?.inline_keyboard
            .flat()
            .map((button) =>
                'callback_data' in button ? button.callback_data : '',
            );
        expect(data?.join(' ')).not.toContain('Anna');
    });

    it('shows customers only to the owner', async () => {
        const staff = await open('anna');
        expect(findPeople).not.toHaveBeenCalled();
        expect(staff && toText(staff)).not.toContain('Klanten (eigenaar)');
        const owner = await open('anna', Role.Owner);
        expect(owner && toText(owner)).toContain(
            'Anna Voorbeeld · 3 bestellingen',
        );
    });

    it('shows at most 3 dishes with on or off', async () => {
        vi.mocked(readAvailability).mockResolvedValue({
            deliveryUrl: '',
            found: [
                dish,
                { ...dish, id: 'choice_1', place: 'Saus', state: 'off' },
                { ...dish, id: 'prod_2', stock: 0 },
                { ...dish, id: 'prod_3', name: 'Falafelschotel' },
            ],
            off: [],
        });
        const screen = await open('falafel');
        const text = screen ? toText(screen) : '';
        expect(text).toContain('🟢 Falafel\n⚪ Falafel · Saus\n⚪ Falafel');
        expect(text).not.toContain('Falafelschotel');
        expect(text).toContain('Voorraad: “falafel”');
    });

    it('says when the words are gone after 7 days', async () => {
        vi.mocked(readArgument).mockResolvedValue(null);
        const handler = zoek.screens?.find(
            ({ code }) => code === ScreenCode.Search,
        );
        const screen = await handler?.open(contextOf('zoek', ''), {
            page: 2,
            subject: '~abcdefghijkl',
        });
        expect(screen && toText(screen)).toContain('Stuur /zoek opnieuw.');
    });
});
