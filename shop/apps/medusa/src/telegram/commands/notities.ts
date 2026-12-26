import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import {
    bold,
    code,
    italic,
    type Line,
    type Section,
} from '@minomarkt/emails/chat/markup';
import {
    ButtonText,
    shortMomentText,
    Sign,
    STATE_SIGNS,
} from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    HistoryEntry,
    OrderForStaff,
    OrderInShort,
} from '@minomarkt/shared/shapes/order';
import { HistoryKind } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';

import { readProblem } from '../../lib/problem.ts';
import { readOrder } from '../../workflows/staff-orders/read/read-order.ts';
import { openPersonal } from '../access.ts';
import { HOME_BUTTON } from '../answer.ts';
import { isFinished } from '../card.ts';
import {
    customerNoteLines,
    historyText,
    timingLines,
} from '../card-lines.ts';
import type { ShopContext } from '../context.ts';
import {
    type ListPlace,
    listPlaceOn,
    toOrder,
} from '../list-place.ts';
import {
    orderListLine,
    readNumbered,
    toScreen,
    wordsOf,
} from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { pageOf, type Screen } from '../screen.ts';
import { orderNotFound } from '../screens/order.ts';
import { readFound } from './zoek.ts';

const SHOWN_LINES = 5;

function isOfCustomer(entry: HistoryEntry): boolean {
    return entry.kind === HistoryKind.Note && entry.channel === Channel.Site;
}

function recentLines({ history }: OrderForStaff): Line[] {
    return history
        .filter((entry) => !isOfCustomer(entry))
        .slice(0, SHOWN_LINES)
        .flatMap((entry): Line[] => [
            [
                italic(
                    `${entry.person?.name ?? 'systeem'} · ${shortMomentText(entry.at)}`,
                ),
            ],
            entry.kind === HistoryKind.Note ? entry.text : historyText(entry),
        ]);
}

export function notesScreen(
    order: OrderForStaff,
    place: ListPlace | null = null,
): Screen {
    const { number } = order;
    const customer = isFinished(order) ? [] : customerNoteLines(order);
    const recent = recentLines(order);
    const sections: Section[] = [
        ...(customer.length === 0
            ? []
            : [{ heading: 'Opmerking van de klant', lines: customer }]),
        ...(recent.length === 0
            ? []
            : [{ heading: 'Recente notities', lines: recent }]),
    ];
    return {
        back: [
            toOrder(number, ButtonText.Back, place),
            toScreen(ScreenCode.Notes, 'Notitielijst'),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        rows: [
            [
                {
                    data: writeButton({
                        code: ActionCode.OrderNote,
                        kind: ButtonKind.Action,
                        subject: number,
                    }),
                    text: `${Sign.Add} Notitie toevoegen`,
                },
            ],
        ],
        sections: [
            { lines: timingLines(order) },
            ...(sections.length === 0
                ? [
                      {
                          lines: [
                              [
                                  `${Sign.Empty} `,
                                  bold(
                                      'Bij deze bestelling staan nog geen notities.',
                                  ),
                              ],
                          ],
                      },
                  ]
                : sections),
        ],
        sign: Sign.Notes,
        title: `Notities bij bestelling #${number}`,
    };
}

export function notesListScreen(
    orders: readonly OrderInShort[],
    wanted: number,
): Screen {
    const { items, page, total } = pageOf(orders, wanted);
    return {
        back: [HOME_BUTTON],
        isPrivate: true,
        isProtected: true,
        items: items.map(({ number, state }) =>
            toScreen(
                ScreenCode.Notes,
                `${STATE_SIGNS[state]} ${number}`,
                number,
            ),
        ),
        pages: { code: ScreenCode.Notes, page, subject: '', total },
        sections: [
            {
                heading: 'Recente bestellingen',
                lines:
                    items.length > 0
                        ? items.map(orderListLine)
                        : [`${Sign.Empty} Er zijn nog geen bestellingen.`],
            },
            {
                lines: [
                    [
                        'Tik op een bestelnummer om de notities te bekijken. Voor een andere bestelling stuur je bijvoorbeeld ',
                        code('/notities 1652'),
                        '.',
                    ],
                ],
            },
        ],
        sign: Sign.Notes,
        title: 'Bestelnotities',
    };
}

async function show(
    context: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    const { shop } = context;
    if (subject === '') {
        await openPersonal(shop, ScreenCode.Notes, 'notes');
        return notesListScreen(await readFound(shop, ''), page);
    }
    try {
        const order = await readOrder(shop.scope, subject);
        await openPersonal(shop, ScreenCode.Notes, order.id);
        return notesScreen(order, listPlaceOn(context));
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return orderNotFound(subject);
    }
}

const part: TelegramPart = {
    command: {
        name: 'notities',
        open: async (context) => {
            const words = wordsOf(context);
            const asked = readNumbered(words);
            return words !== '' && asked === null
                ? orderNotFound(words)
                : show(context, { page: 1, subject: asked?.number ?? '' });
        },
        screen: ScreenCode.Notes,
    },
    screens: [{ code: ScreenCode.Notes, open: show, role: Role.Staff }],
};

export default part;
