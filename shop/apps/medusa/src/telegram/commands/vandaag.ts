import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { bold, type Line } from '@minomarkt/emails/chat/markup';
import {
    ButtonText,
    shortDayText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/shared/amounts';
import { OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { Role } from '@minomarkt/shared/values/people';

import {
    type Board,
    BoardFilter,
    BoardGroup,
    BoardShown,
    groupOf,
    readBoard,
} from '../../workflows/staff-orders/read/board.ts';
import { openPersonal } from '../access.ts';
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

const BETWEEN = ' · ';

const TAB_TEXTS = {
    [BoardShown.Open]: 'Openstaand',
    [BoardShown.Finished]: 'Afgerond',
    [BoardShown.All]: 'Alles',
} as const satisfies Readonly<Record<BoardShown, string>>;

function tabOf(subject: string): BoardShown {
    return (
        Object.values(BoardShown).find((tab) => tab === subject) ??
        BoardShown.Open
    );
}

function statesLine(
    { perState, times }: Board['day'],
    now: Date,
): string {
    const groups = times.flatMap(({ orders }) =>
        orders
            .filter(({ state }) => TO_BE_PICKED_UP.includes(state))
            .map((order) => groupOf(order, now)),
    );
    const countOf = (state: OrderState): number => perState[state] ?? 0;
    const inGroup = (group: BoardGroup): number =>
        groups.filter((one) => one === group).length;
    return [
        `${Sign.Received} ${countOf(OrderState.Received)} nieuw`,
        `${Sign.Preparing} ${countOf(OrderState.Preparing)} in bereiding`,
        `${Sign.Ready} ${countOf(OrderState.Ready) - inGroup(BoardGroup.LateReady)} klaar om af te halen`,
        `${Sign.Warning} ${inGroup(BoardGroup.LateReady)} klaar, afhaaltijd verstreken`,
        `${Sign.Warning} ${inGroup(BoardGroup.Late)} nog niet klaar na afhaaltijd`,
        `${Sign.PickedUp} ${countOf(OrderState.PickedUp)} opgehaald`,
        `${Sign.NotPickedUp} ${countOf(OrderState.NotPickedUp)} niet opgehaald`,
    ].join(BETWEEN);
}

function timesLine({ times }: Board['day']): Line[] {
    const [first] = times;
    const last = times.at(-1);
    if (!first || !last) {
        return [];
    }
    const perHour = new Map<string, number>();
    for (const { orders, start } of times) {
        const hour = `${start.slice(0, 2)}:00`;
        perHour.set(hour, (perHour.get(hour) ?? 0) + orders.length);
    }
    const [busiest] = [...perHour].toSorted(
        ([, one], [, other]) => other - one,
    );
    return [
        [
            `${Sign.Time} Gepland afhalen van ${first.start} tot ${last.end}`,
            ...(busiest
                ? [`Drukste uur ${busiest[0]} (${busiest[1]})`]
                : []),
        ].join(BETWEEN),
    ];
}

export function todayScreen(
    { broken, day }: Pick<Board, 'broken' | 'day'>,
    tab: BoardShown,
    wantedPage: number,
    now: Date,
): Screen {
    const listed = day.times
        .flatMap(({ orders }) => orders)
        .filter(
            ({ state }) =>
                tab === BoardShown.All ||
                TO_BE_PICKED_UP.includes(state) === (tab === BoardShown.Open),
        );
    const { items, page, total } = pageOf(listed, wantedPage);
    const tabs = Object.values(BoardShown).map(
        (one): ScreenButton => ({
            ...toScreen(ScreenCode.Today, TAB_TEXTS[one], one),
            ...(one === tab && { style: 'primary' }),
        }),
    );
    const isEmpty = day.count === 0;
    return {
        back: [
            toScreen(ScreenCode.Home, ButtonText.Back),
            toScreen(
                ScreenCode.Today,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                tab,
                page,
            ),
        ],
        isPrivate: true,
        isProtected: true,
        items: items.map((order) =>
            orderButton(order, { code: ScreenCode.Today, page, subject: tab }),
        ),
        pages: { code: ScreenCode.Today, page, subject: tab, total },
        rows: isEmpty
            ? []
            : [
                  [
                      ...tabs,
                      toScreen(
                          ScreenCode.Open,
                          'Nu afhandelen',
                          BoardFilter.Now,
                      ),
                  ],
              ],
        sections: [
            { lines: brokenLines(broken) },
            ...(isEmpty
                ? [
                      {
                          lines: [
                              [
                                  `${Sign.Empty} `,
                                  bold(
                                      'Er staan nog geen bestellingen gepland om vandaag af te halen.',
                                  ),
                              ],
                          ],
                      },
                  ]
                : [
                      {
                          lines: [
                              [
                                  countText(day.count),
                                  `${Sign.Money} ${amountText(day.totalCents)}`,
                                  `Gemiddeld ${amountText(day.averageCents)} per bestelling`,
                              ].join(BETWEEN),
                              statesLine(day, now),
                              ...timesLine(day),
                          ],
                      },
                      {
                          heading: `${TAB_TEXTS[tab]} · ${listed.length}`,
                          lines:
                              items.length === 0
                                  ? ['In deze lijst staan geen bestellingen.']
                                  : items.map(orderListLine),
                      },
                      {
                          lines: [
                              items.length === 0
                                  ? 'Kies een andere lijst met de knoppen onderaan.'
                                  : 'Tik op een bestelnummer om de bestelling te openen. Met de knoppen onderaan wissel je van lijst.',
                          ],
                      },
                  ]),
        ],
        sign: Sign.Today,
        title: `Bestellingen voor vandaag · ${shortDayText(day.day)}`,
    };
}

async function show(
    { shop }: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    await openPersonal(shop, ScreenCode.Today, 'today');
    const board = await readBoard(shop.scope, {
        day: null,
        filter: BoardFilter.All,
        shown: BoardShown.All,
    });
    return todayScreen(board, tabOf(subject), page, new Date());
}

const part: TelegramPart = {
    command: {
        name: 'vandaag',
        open: (context) => show(context, { page: 1, subject: '' }),
        screen: ScreenCode.Today,
    },
    screens: [{ code: ScreenCode.Today, open: show, role: Role.Staff }],
};

export default part;
