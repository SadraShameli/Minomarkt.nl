import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { code, type Line } from '@minomarkt/emails/chat/markup';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';

import type { AvailabilityItem } from '../../workflows/catalogue/availability.ts';
import {
    readAllAvailability,
    readAvailability,
} from '../../workflows/catalogue/read/read-availability.ts';
import { HOME_BUTTON, textScreen } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import { toScreen, wordsOf } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { pageOf, type Screen, type ScreenButton } from '../screen.ts';
import { itemButton, shortenName } from '../screens/availability-item.ts';
import { readArgument, saveArgument } from '../session-store.ts';

const ONLY_OFF = '';
export const EVERYTHING = 'all';
const LONGEST_WORDS = 100;

interface StockList {
    readonly headline: Line;
    readonly items: readonly AvailabilityItem[];
    readonly otherLists: readonly ScreenButton[];
    readonly title: string;
}

const ALL_BUTTON = toScreen(
    ScreenCode.Stock,
    `${Sign.Search} Alle producten en opties`,
    EVERYTHING,
);

export function offList(off: readonly AvailabilityItem[]): StockList {
    const count = off.length;
    return {
        headline:
            count === 0
                ? `${Sign.On} Er staan geen producten of opties uit op de website.`
                : `${Sign.Off} ${
                      count === 1
                          ? '1 product of optie staat'
                          : `${count} producten of opties staan`
                  } uit op de website.`,
        items: off,
        otherLists: [
            ALL_BUTTON,
            toScreen(ScreenCode.Deposits, `${Sign.Deposit} Statiegeld`),
        ],
        title: 'Voorraad',
    };
}

export function allList(items: readonly AvailabilityItem[]): StockList {
    return {
        headline:
            items.length === 0
                ? `${Sign.Empty} Er zijn geen producten of opties om te tonen.`
                : [
                      'Liever zoeken op naam? Stuur bijvoorbeeld ',
                      code('/uit falafel'),
                      ' of ',
                      code('/aan falafel'),
                      '.',
                  ],
        items,
        otherLists: [
            toScreen(ScreenCode.Stock, `${Sign.Off} Alleen uitgeschakeld`),
        ],
        title: 'Alle producten en opties',
    };
}

export function foundList(
    words: string,
    found: readonly AvailabilityItem[],
): StockList {
    const shown = shortenName(words);
    const count = found.length;
    return {
        headline:
            count === 0
                ? `${Sign.Search} Geen resultaat voor “${shown}”. Probeer een kortere of andere productnaam.`
                : `${Sign.Search} ${count} ${
                      count === 1 ? 'resultaat' : 'resultaten'
                  } gevonden.`,
        items: found,
        otherLists: [ALL_BUTTON],
        title: `Voorraad · “${shown}”`,
    };
}

export function stockScreen(
    { headline, items: all, otherLists, title }: StockList,
    { page: wanted, subject }: Pressed,
): Screen {
    const { items, page, total } = pageOf(all, wanted);
    return {
        back: [
            toScreen(
                ScreenCode.Stock,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subject,
                page,
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        items: items.map((item) => itemButton(item, subject, page)),
        pages: { code: ScreenCode.Stock, page, subject, total },
        rows: [otherLists],
        sections: [
            {
                lines: [
                    headline,
                    ...(items.length === 0
                        ? []
                        : [
                              'Open een product of optie om de beschikbaarheid op de website te bekijken.',
                          ]),
                ],
            },
        ],
        sign: Sign.On,
        title,
    };
}

async function readList(
    scope: MedusaContainer,
    subject: string,
): Promise<StockList | null> {
    if (subject === EVERYTHING) {
        return allList(await readAllAvailability(scope));
    }
    if (subject === ONLY_OFF) {
        return offList((await readAvailability(scope)).off);
    }
    const words = await readArgument(scope, subject);
    return words === null
        ? null
        : foundList(words, (await readAvailability(scope, { words })).found);
}

async function openList(
    { shop: { scope } }: ShopContext,
    pressed: Pressed,
): Promise<Screen> {
    const list = await readList(scope, pressed.subject);
    return list === null
        ? textScreen('Deze zoekopdracht is verlopen. Stuur /uit opnieuw.')
        : stockScreen(list, pressed);
}

export async function searchStock(context: ShopContext): Promise<Screen> {
    const words = wordsOf(context)
        .replaceAll(/\s+/g, ' ')
        .trim()
        .slice(0, LONGEST_WORDS);
    const subject =
        words === ''
            ? ONLY_OFF
            : await saveArgument(context.shop.scope, words);
    return openList(context, { page: 1, subject });
}

const part: TelegramPart = {
    command: {
        name: 'voorraad',
        open: searchStock,
        screen: ScreenCode.Stock,
    },
    screens: [
        { code: ScreenCode.Stock, open: openList, role: Role.Staff },
    ],
};

export default part;
