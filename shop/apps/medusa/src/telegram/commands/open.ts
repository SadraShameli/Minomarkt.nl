import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { bold, type Section } from '@minomarkt/emails/chat/markup';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/emails/lib/dutch';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { Role } from '@minomarkt/shared/values/people';

import {
    type Board,
    BoardFilter,
    BoardGroup,
    BoardShown,
    readBoard,
} from '../../workflows/staff-orders/read/board.ts';
import { openPersonal } from '../access.ts';
import { HOME_BUTTON } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import {
    brokenLines,
    countText,
    orderButton,
    orderListLine,
    toScreen,
} from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { pageOf, type Screen, type ScreenButton } from '../screen.ts';

const FILTER_TEXTS = {
    [BoardFilter.All]: 'Alles',
    [BoardFilter.Now]: 'Nu',
    [BoardFilter.LaterToday]: 'Later vandaag',
    [BoardFilter.Future]: 'Toekomstig',
    [BoardFilter.NoTime]: 'Zonder tijd',
    [BoardFilter.Earlier]: 'Eerder',
} as const satisfies Readonly<Record<BoardFilter, string>>;

const GROUP_TEXTS = {
    [BoardGroup.Late]: `${Sign.Warning} Afhaaltijd verstreken · nog niet klaar`,
    [BoardGroup.LateReady]: `${Sign.Warning} Afhaaltijd verstreken · klaar en wacht op klant`,
    [BoardGroup.Today]: 'Vandaag',
    [BoardGroup.Later]: 'Na vandaag',
    [BoardGroup.NoTime]: 'Zonder afhaaltijd',
    [BoardGroup.Earlier]: 'Eerder blijven staan',
} as const satisfies Readonly<Record<BoardGroup, string>>;

function filterOf(subject: string): BoardFilter {
    return (
        Object.values(BoardFilter).find((filter) => filter === subject) ??
        BoardFilter.All
    );
}

function groupSections(
    { groups }: Board['open'],
    shown: ReadonlySet<OrderInShort>,
): Section[] {
    return groups.flatMap(({ group, orders }) => {
        const own = orders.filter((order) => shown.has(order));
        return own.length === 0
            ? []
            : [
                  {
                      heading: `${GROUP_TEXTS[group]} · ${orders.length}`,
                      lines: own.map(orderListLine),
                  },
              ];
    });
}

export function openScreen(
    { broken, open }: Pick<Board, 'broken' | 'open'>,
    filter: BoardFilter,
    wantedPage: number,
): Screen {
    const { items, page, total } = pageOf(
        open.groups.flatMap(({ orders }) => orders),
        wantedPage,
    );
    const isNow = filter === BoardFilter.Now;
    const tabs = Object.values(BoardFilter)
        .filter((tab) => tab !== BoardFilter.All)
        .map(
            (tab): ScreenButton => ({
                ...toScreen(ScreenCode.Open, FILTER_TEXTS[tab], tab),
                ...(tab === filter && { style: 'primary' }),
            }),
        );
    return {
        back: [
            HOME_BUTTON,
            toScreen(
                ScreenCode.Open,
                FILTER_TEXTS[BoardFilter.All],
                BoardFilter.All,
            ),
            toScreen(
                ScreenCode.Open,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                filter,
                page,
            ),
            toScreen(ScreenCode.HandOver, `${Sign.PickedUp} Afhalen kiezen`),
        ],
        isPrivate: true,
        isProtected: true,
        items: items.map((order) =>
            orderButton(order, {
                code: ScreenCode.Open,
                page,
                subject: filter,
            }),
        ),
        pages: { code: ScreenCode.Open, page, subject: filter, total },
        rows: [tabs],
        sections: [
            {
                lines: [
                    ...(isNow
                        ? [
                              'Afhalen binnen twee uur en bestellingen die vandaag te laat zijn.',
                          ]
                        : []),
                    ...brokenLines(broken),
                ],
            },
            ...(items.length === 0
                ? [
                      {
                          lines: [
                              [
                                  `${Sign.PickedUp} `,
                                  bold(
                                      'Geen open bestellingen in dit overzicht.',
                                  ),
                              ],
                          ],
                      },
                  ]
                : groupSections(open, new Set(items))),
        ],
        sign: Sign.Open,
        title: [
            isNow ? 'Nu afhandelen' : 'Openstaande bestellingen',
            countText(open.count),
            amountText(open.totalCents),
        ].join(' · '),
    };
}

async function show(
    { shop }: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    const filter = filterOf(subject);
    await openPersonal(shop, ScreenCode.Open, 'open');
    const board = await readBoard(shop.scope, {
        day: null,
        filter,
        shown: BoardShown.Open,
    });
    return openScreen(board, filter, page);
}

const part: TelegramPart = {
    command: {
        name: 'open',
        open: (context) => show(context, { page: 1, subject: '' }),
        screen: ScreenCode.Open,
    },
    screens: [{ code: ScreenCode.Open, open: show, role: Role.Staff }],
};

export default part;
