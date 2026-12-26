import {
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { bold, type Line } from '@minomarkt/emails/chat/markup';
import {
    ButtonText,
    shortMomentText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { dayOf } from '@minomarkt/shared/dates';
import type { PickupDay } from '@minomarkt/shared/shapes/pickup';
import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';

import {
    type Board,
    BoardFilter,
    BoardGroup,
    BoardShown,
    readBoard,
} from '../../workflows/staff-orders/read/board.ts';
import { readPickupDay } from '../../workflows/staff-orders/read/pickup-days.ts';

import type { ShopContext } from '../context.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen, ScreenButton } from '../screen.ts';

const PAST_THEIR_TIME: readonly BoardGroup[] = [
    BoardGroup.Late,
    BoardGroup.LateReady,
    BoardGroup.Earlier,
];

export interface MenuFigures {
    readonly board: Pick<Board, 'day' | 'open'>;
    readonly today: Pick<PickupDay, 'closed' | 'closes' | 'opens'>;
}

function to(code: ScreenCode, text: string, subject = ''): ScreenButton {
    return {
        data: writeButton({ code, kind: ButtonKind.Screen, subject }),
        text,
    };
}

function hoursLine({ closed, closes, opens }: MenuFigures['today']): Line {
    return closed || opens === null || closes === null
        ? [`${Sign.Locked} `, bold('Vandaag is afhalen gesloten.')]
        : [
              `${Sign.Time} Afhaaltijden vandaag: `,
              bold(`${opens}–${closes}`),
          ];
}

function lateLines({ groups }: Board['open']): Line[] {
    const late = groups
        .filter(({ group }) => PAST_THEIR_TIME.includes(group))
        .reduce((total, { orders }) => total + orders.length, 0);
    if (late === 0) {
        return [];
    }
    return [
        late === 1
            ? `${Sign.Warning} 1 bestelling is over de afhaaltijd heen`
            : `${Sign.Warning} ${late} bestellingen zijn over de afhaaltijd heen`,
    ];
}

function stateLines({ perState }: Board['day']): Line[] {
    const countOf = (state: OrderState) => perState[state] ?? 0;
    return [
        `${Sign.Received} ${countOf(OrderState.Received)} nieuw`,
        `${Sign.Preparing} ${countOf(OrderState.Preparing)} in bereiding`,
        `${Sign.Ready} ${countOf(OrderState.Ready)} klaar om af te halen`,
    ];
}

export function menuScreen(
    role: Role,
    now: Date,
    { board: { day, open: openOrders }, today }: MenuFigures,
): Screen {
    return {
        back: [
            to(ScreenCode.Help, `${Sign.Help} Hulp`),
            {
                data: writeButton({ kind: ButtonKind.Close }),
                text: `${Sign.Close} ${ButtonText.Close}`,
            },
        ],
        isPrivate: true,
        isProtected: false,
        rows: [
            [
                {
                    ...to(
                        ScreenCode.Open,
                        `${Sign.Today} Nu afhandelen`,
                        BoardFilter.Now,
                    ),
                    style: 'primary',
                },
                to(
                    ScreenCode.Open,
                    `${Sign.Open} Openstaand (${openOrders.count})`,
                ),
            ],
            [
                to(ScreenCode.Search, `${Sign.Search} Zoeken`),
                to(ScreenCode.Stock, `${Sign.On} Voorraad`),
            ],
            [
                to(ScreenCode.Today, `${Sign.Today} Vandaag`),
                to(ScreenCode.PickupDay, `${Sign.Time} Afhaaltijden`),
                to(ScreenCode.Figures, `${Sign.Stats} Verkoopcijfers`),
            ],
            [
                to(ScreenCode.Printer, `${Sign.Printer} Bonprinter`),
                to(ScreenCode.Requests, `${Sign.Form} Formulieren`),
                ...(role === Role.Owner
                    ? [to(ScreenCode.Admin, `${Sign.Settings} Beheer`)]
                    : []),
            ],
        ],
        sections: [
            { lines: [hoursLine(today), ...lateLines(openOrders)] },
            { heading: 'Bestellingen voor vandaag', lines: stateLines(day) },
            {
                lines: [
                    'Tik op een knop om bestellingen te bekijken, iets op te zoeken of de beschikbaarheid op de website aan te passen.',
                ],
            },
        ],
        sign: Sign.Home,
        title: `Mino-teammenu · ${shortMomentText(now.toISOString())}`,
    };
}

async function open({
    shop: { person, scope },
}: ShopContext): Promise<Screen> {
    const now = new Date();
    const [board, today] = await Promise.all([
        readBoard(scope, {
            day: null,
            filter: BoardFilter.All,
            shown: BoardShown.Open,
        }),
        readPickupDay(scope, dayOf(now)),
    ]);
    return menuScreen(person.role, now, { board, today });
}

const part: TelegramPart = {
    command: { name: 'menu', open, screen: ScreenCode.Home },
    screens: [{ code: ScreenCode.Home, open, role: Role.Staff }],
};

export default part;
