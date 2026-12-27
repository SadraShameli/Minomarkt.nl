import type { MedusaContainer } from '@medusajs/framework/types';
import { CHAT_MESSAGES } from '@minomarkt/emails';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { ReportKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { joinParts } from '~/telegram/commands/index';
import reports from '~/telegram/commands/rapporten';
import type { ShopContext } from '~/telegram/context';
import { toMessage } from '~/telegram/screen';
import { reportScreen } from '~/telegram/screens/report';
import { readAskedReport } from '~/workflows/reports/asked-report';

vi.mock('~/workflows/reports/asked-report', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    readAskedReport: vi.fn(),
}));
vi.mock('~/workflows/messages/shop-details', () => ({
    readShopDetails: async () => ({
        dashboardUrl: 'https://dashboard.example.test/app',
    }),
}));

const view: ReportView = {
    blocks: [
        {
            columns: ['Gerecht', 'Aantal'],
            kind: 'table',
            rows: Array.from({ length: 12 }, (_, place) => [
                { kind: 'text', value: `Gerecht ${place + 1}` },
                { kind: 'count', value: 12 - place },
            ]),
            title: 'Meest bestelde gerechten',
        },
    ],
    contents: 'Zonder geannuleerde bestellingen.',
    dateName: 'Afhaaldag: 9 jan 2027',
    madeAt: '2027-01-09T08:00:00.000Z',
    title: 'Voorbeeldrapport',
};
const context = {
    shop: { scope: {} as MedusaContainer },
} as ShopContext;
const shop = {
    address: { city: '', postcode: '', street: '' },
    dashboardUrl: 'https://dashboard.example.test',
    email: '',
    kvk: '',
    logoUrl: null,
    name: 'Voorbeeld',
    phone: '',
    siteUrl: 'https://example.test',
};

const { commands, screens } = joinParts(reports);

async function open(name: 'avond' | 'ochtend' | 'reviews', page = 1) {
    const command = commands.get(name);
    const screen =
        page === 1 || command?.screen === undefined
            ? await command?.open(context)
            : await screens
                  .get(command.screen)
                  ?.open(context, { page, subject: '' });
    if (!screen) {
        throw new Error('Nothing was shown');
    }
    return toMessage(screen).content;
}

beforeEach(() => {
    vi.mocked(readAskedReport).mockResolvedValue({ view, warning: null });
});

describe('a report in Telegram', () => {
    it.each([
        [ReportKind.Morning, 'ochtend', 'morning'],
        [ReportKind.Evening, 'avond', 'evening'],
    ] as const)(
        '%s: the job and the command show the same',
        async (kind, name, report) => {
            const { text } = await open(name);
            expect(CHAT_MESSAGES.find(kind).write(view, shop).text).toBe(text);
            expect(readAskedReport).toHaveBeenCalledWith(
                context.shop.scope,
                { report },
                expect.any(Date),
            );
        },
    );

    it('names the date on every page', async () => {
        for (const page of [1, 2]) {
            expect((await open('ochtend', page)).text).toContain(
                'Afhaaldag: 9 jan 2027',
            );
        }
        expect((await open('ochtend', 2)).text).toContain('Gerecht 12');
    });

    it('leads from the message of the job to the next page', () => {
        const { buttons } = CHAT_MESSAGES.find(ReportKind.Morning).write(
            view,
            shop,
        );
        expect(buttons[0]).toEqual([{ data: '2:s:mr::2', text: 'Volgende ›' }]);
    });

    it.each([
        ReportKind.GoogleDay,
        ReportKind.GoogleWeek,
        ReportKind.GoogleMonth,
    ])('%s goes to the owners alone, without a sound', (kind) => {
        expect(CHAT_MESSAGES.find(kind)).toMatchObject({
            audience: 'owners',
            isSilent: true,
            topic: 'reports',
        });
    });

    it('folds the details out, above the line with the date', () => {
        const { sections } = reportScreen(view, {
            code: 'ss',
            folded: {
                blocks: new Set(['Meest bestelde gerechten']),
                title: 'Meer verkoopdetails',
            },
            page: 1,
            rows: [],
            sign: '📊',
        });
        expect(sections).toHaveLength(2);
        expect(sections[0]).toMatchObject({
            foldsOut: true,
            heading: 'Meer verkoopdetails',
        });
        expect(JSON.stringify(sections[1])).toContain('9 jan 2027');
    });

    it('leads to the reviews that wait', async () => {
        const { reply_markup: keyboard } = await open('reviews');
        expect(JSON.stringify(keyboard?.inline_keyboard)).toContain(
            'https://dashboard.example.test/app/beoordelingen',
        );
    });
});
