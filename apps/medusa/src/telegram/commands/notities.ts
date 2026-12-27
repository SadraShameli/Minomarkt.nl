import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import {
    bold,
    code,
    italic,
    type Line,
    type Section,
} from '@minomarkt/emails/chat/markup';
import { ButtonText, Sign, STATE_SIGNS } from '@minomarkt/emails/chat/texts';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { shortMomentText } from '@minomarkt/shared/format';
import type {
    HistoryEntry,
    OrderForStaff,
} from '@minomarkt/shared/shapes/order';
import { HistoryKind } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';

import { openPersonal } from '~/telegram/access';
import { HOME_BUTTON, orMissing } from '~/telegram/answer';
import { isFinished } from '~/telegram/card';
import {
    customerNoteLines,
    historyText,
    timingLines,
} from '~/telegram/card-lines';
import type { ShopContext } from '~/telegram/context';
import { type ListPlace, listPlaceOn, toOrder } from '~/telegram/list-place';
import {
    orderListLine,
    readNumbered,
    toAction,
    toScreen,
    wordsOf,
} from '~/telegram/order-list';
import type { Pressed, TelegramPart } from '~/telegram/part';
import type { Screen } from '~/telegram/screen';
import { orderNotFound } from '~/telegram/screens/order';
import { readOrder } from '~/workflows/staff-orders/read/read-order';

import { type FoundPage, readFound } from './zoek';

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
            entry.kind === HistoryKind.Note
                ? fromPerson(entry.text)
                : historyText(entry),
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
                toAction(
                    ActionCode.OrderNote,
                    `${Sign.Add} Notitie toevoegen`,
                    number,
                ),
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

function notesListScreen({ items, page, total }: FoundPage): Screen {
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
        return notesListScreen(await readFound(shop, '', page));
    }
    return orMissing(
        async () => {
            const order = await readOrder(shop.scope, subject);
            await openPersonal(shop, ScreenCode.Notes, order.id);
            return notesScreen(order, listPlaceOn(context));
        },
        () => orderNotFound(subject),
    );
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
