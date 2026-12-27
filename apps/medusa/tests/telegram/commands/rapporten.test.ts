import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import analyse from '~/telegram/commands/analyse';
import avond from '~/telegram/commands/avond';
import { joinParts } from '~/telegram/commands/index';
import ochtend from '~/telegram/commands/ochtend';
import preorders from '~/telegram/commands/preorders';
import reviews from '~/telegram/commands/reviews';
import type { ShopContext } from '~/telegram/context';
import { readAskedReport } from '~/workflows/reports/asked-report';

const VIEW: ReportView = {
    blocks: [
        {
            columns: ['Gerecht', 'Aantal'],
            kind: 'table',
            rows: Array.from({ length: 9 }, (_, place) => [
                { kind: 'text', value: `Gerecht ${place + 1}` },
                { kind: 'count', value: 9 - place },
            ]),
            title: 'Gerechten',
        },
    ],
    contents: 'Alles.',
    dateName: '9 jan 2027',
    madeAt: '2027-01-09T08:00:00.000Z',
    title: 'Voorbeeldrapport',
};

vi.mock('~/workflows/reports/asked-report', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    readAskedReport: vi.fn(),
}));
vi.mock('~/workflows/reports/read/preorders', () => ({
    readPreorders: async () => VIEW,
}));
vi.mock('~/workflows/messages/shop-details', () => ({
    readShopDetails: async () => ({
        dashboardUrl: 'https://dashboard.example.test/app',
    }),
}));

const { commands, screens } = joinParts([
    analyse,
    avond,
    ochtend,
    preorders,
    reviews,
]);
const context = {
    shop: { scope: {} as MedusaContainer },
} as ShopContext;

const HOME = { data: '2:s:hm::', text: 'Hoofdmenu' };

beforeEach(() => {
    vi.mocked(readAskedReport)
        .mockReset()
        .mockResolvedValue({ view: VIEW, warning: null });
});

describe('the reports in Telegram', () => {
    it.each([
        ['ochtend', 'mr', '', { report: 'morning' }],
        ['avond', 'er', '', { report: 'evening' }],
        [
            'analyse',
            'an',
            'day',
            { question: { kind: 'day' }, report: 'owner' },
        ],
        [
            'reviews',
            'rv',
            '',
            { question: { period: null }, report: 'reviews' },
        ],
    ] as const)('/%s leads as always', async (name, code, subject, asked) => {
        const first = await commands.get(name)?.open(context);
        expect(readAskedReport).toHaveBeenCalledExactlyOnceWith(
            context.shop.scope,
            asked,
            expect.any(Date),
        );
        expect(first).toMatchObject({
            back: [
                { data: `2:s:${code}:${subject}:`, text: '🔄 Vernieuwen' },
                HOME,
            ],
            isPrivate: true,
            isProtected: false,
            pages: { code, page: 1, subject, total: 2 },
            title: 'Voorbeeldrapport',
        });
        const second = await screens
            .get(code)
            ?.open(context, { page: 2, subject: '' });
        expect(second?.back?.[0]).toEqual({
            data: `2:s:${code}:${subject}:2`,
            text: '🔄 Vernieuwen',
        });
    });

    it('/preorders may not be passed on, and leads back to the day', async () => {
        expect(await commands.get('preorders')?.open(context)).toMatchObject({
            back: [
                { data: '2:s:pk::', text: '‹ Terug' },
                { data: '2:s:pv::', text: '🔄 Vernieuwen' },
            ],
            isPrivate: true,
            isProtected: true,
            pages: { code: 'pv', page: 1, subject: '', total: 2 },
            sign: '⏳',
            title: 'Voorbeeldrapport',
        });
    });

    it('/analyse opens the period of the button, only for an owner', async () => {
        const handler = screens.get('an');
        expect(handler?.role).toBe('owner');
        const screen = await handler?.open(context, {
            page: 1,
            subject: 'week',
        });
        expect(screen?.rows?.[0]?.map((button) => 'style' in button)).toEqual([
            false,
            true,
            false,
        ]);
    });
});
