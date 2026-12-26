import type { MedusaContainer } from '@medusajs/framework/types';
import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '../../../src/lib/problem.ts';
import aan from '../../../src/telegram/commands/aan.ts';
import uit from '../../../src/telegram/commands/uit.ts';
import voorraad, {
    allList,
    offList,
    stockScreen,
} from '../../../src/telegram/commands/voorraad.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import { answerShort, isOnScreen } from '../../../src/telegram/deliver.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import { type Screen, toMessage } from '../../../src/telegram/screen.ts';
import part, {
    itemScreen,
} from '../../../src/telegram/screens/availability-item.ts';
import { saveArgument } from '../../../src/telegram/session-store.ts';
import type { AvailabilityItem } from '../../../src/workflows/catalogue/availability.ts';
import { readAvailability } from '../../../src/workflows/catalogue/read/read-availability.ts';
import { startSettingAvailability } from '../../../src/workflows/catalogue/set-availability.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/telegram/deliver.ts', () => ({
    answerShort: vi.fn(),
    deliver: vi.fn(),
    isOnScreen: vi.fn(),
}));
vi.mock('../../../src/telegram/session-store.ts', () => ({
    readArgument: vi.fn(async () => 'falafel'),
    saveArgument: vi.fn(async () => '~abcdefghijkl'),
}));
vi.mock('../../../src/telegram/screens/order-actions.ts', () => ({
    keyOfUpdate: () => 'telegram:kitchen:7',
}));
vi.mock(
    '../../../src/workflows/catalogue/read/read-availability.ts',
    () => ({ readAllAvailability: vi.fn(), readAvailability: vi.fn() }),
);
vi.mock('../../../src/workflows/catalogue/set-availability.ts', () => ({
    startSettingAvailability: vi.fn(),
}));

const ID = 'dishch_01JH00000000000000000000AB';
const DELIVERY = 'https://bezorgen.example.test/mino';
const scope = {} as MedusaContainer;
const person = { id: 'staff_1', name: 'Sam', role: Role.Staff };

function item(changes: Partial<AvailabilityItem> = {}): AvailabilityItem {
    return {
        id: ID,
        kind: 'choice_of_dish',
        name: 'Falafel',
        offBy: null,
        offSince: null,
        offUntil: null,
        place: 'Verzonnen schotel',
        state: 'on',
        stock: null,
        ...changes,
    };
}

function contextOf(words = ''): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'uit', words },
            bot: 'kitchen',
            person,
            scope,
        },
    } as ShopContext;
}

function show(changes: Partial<AvailabilityItem> = {}): Screen {
    return itemScreen(item(changes), DELIVERY, {
        id: ID,
        list: '~abcdefghijkl',
        page: 12,
    });
}

function press(subject: string) {
    const action = part.actions?.find(
        ({ code }) => code === ActionCode.AvailabilitySet,
    );
    return action?.start(contextOf(), { page: 1, subject });
}

const said = () => vi.mocked(answerShort).mock.calls[0]?.[1];

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isOnScreen).mockResolvedValue(true);
    vi.mocked(readAvailability).mockResolvedValue({
        deliveryUrl: DELIVERY,
        found: [item()],
        off: [],
    });
    vi.mocked(startSettingAvailability).mockResolvedValue(item());
});

describe('the screen of one item', () => {
    it.each([
        ['on', ['Zet uit', 'Uit tot morgen']],
        ['off', ['Zet aan']],
        ['off_until_tomorrow', ['Zet aan', 'Laat uitgeschakeld']],
    ] as const)('has its own buttons when it is %s', (state, texts) => {
        const rows = show({ state }).rows ?? [];
        expect(rows.flat().map(({ text }) => text)).toEqual(texts);
    });

    it.each(['on', 'off', 'off_until_tomorrow'] as const)(
        'reminds of Thuisbezorgd when it is %s',
        (state) => {
            const text = toText(show({ state }));
            expect(text).toContain('Thuisbezorgd · handmatig controleren');
            expect(text).toContain('Partner Hub-menu');
        },
    );

    it('says who switched it off and when it returns', () => {
        const text = toText(
            show({
                offBy: 'Noor',
                offSince: '2027-01-09T16:30:00.000Z',
                offUntil: '2027-01-09T23:00:00.000Z',
                state: 'off_until_tomorrow',
            }),
        );
        expect(text).toContain('door Noor op 9 jan 2027 17:30');
        expect(text).toContain('Automatisch aan vanaf 10 jan 2027 00:00');
    });

    it('is not for sale without stock, also when it is on', () => {
        const text = toText(show({ stock: 0 }));
        expect(text).toContain('Uitgeschakeld');
        expect(text).toContain('De voorraad is op.');
    });

    it('fits in the buttons of Telegram with the longest number', () => {
        expect(() => toMessage(show())).not.toThrow();
    });
});

describe('a button', () => {
    it('starts the same work as the dashboard', async () => {
        await press(`${ID}..o.t`);
        expect(startSettingAvailability).toHaveBeenCalledExactlyOnceWith(
            scope,
            person,
            { id: ID, seen: 'on', wanted: 'off_until_tomorrow' },
            { channel: 'telegram', key: 'telegram:kitchen:7' },
        );
        expect(said()).toContain('‘Falafel’ staat tot morgen uit');
    });

    it('of an item that changed says so and shows it as it is', async () => {
        vi.mocked(startSettingAvailability).mockImplementation(async () =>
            throwProblem(ProblemCode.ChangedMeanwhile, {
                at: null,
                person: 'Noor',
                start: null,
                state: 'off',
            }),
        );
        const screen = await press(`${ID}.all.o.f`);
        expect(said()).toContain('Open het opnieuw.');
        expect(screen && toText(screen)).toContain('Zet uit');
    });

    it('never puts its answer over a posted message', async () => {
        vi.mocked(isOnScreen).mockResolvedValue(false);
        expect(await press(`${ID}..o.f`)).toBeNull();
    });

    it.each([ID, `${ID}..o`, `${ID}..o.z`])(
        'that was made up changes nothing: %s',
        async (subject) => {
            const error = await (async () => press(subject))().catch(
                (reason: unknown) => reason,
            );
            expect(readProblem(error)?.code).toBe('not_found');
            expect(startSettingAvailability).not.toHaveBeenCalled();
        },
    );
});

describe('the lists', () => {
    it('show what is off, with its number', () => {
        const list = offList([item({ state: 'off', stock: 3 })]);
        const text = toText(stockScreen(list, { page: 1, subject: '' }));
        expect(text).toContain('1 product of optie staat uit op de website.');
        expect(text).toContain('Verzonnen schotel · voorraad 3');
        expect(text).toContain('Statiegeld');
    });

    it('show 8 per page and keep the page behind an item', () => {
        const items = Array.from({ length: 20 }, () => item());
        const screen = stockScreen(allList(items), {
            page: 2,
            subject: 'all',
        });
        expect(screen.items).toHaveLength(8);
        expect(screen.pages).toMatchObject({ page: 2, total: 3 });
        expect(screen.items?.[0]).toMatchObject({
            data: `2:s:${ScreenCode.StockItem}:${ID}.all:2`,
        });
    });

    it.each([uit, aan, voorraad])(
        'search with the words that were typed',
        async ({ command }) => {
            const screen = await command?.open(contextOf(' falafel  wrap '));
            expect(saveArgument).toHaveBeenCalledWith(scope, 'falafel wrap');
            expect(screen?.title).toContain('“falafel”');
        },
    );

    it('show what is off without words', async () => {
        const screen = await aan.command?.open(contextOf());
        expect(saveArgument).not.toHaveBeenCalled();
        expect(screen && toText(screen)).toContain(
            'Er staan geen producten of opties uit',
        );
    });
});
