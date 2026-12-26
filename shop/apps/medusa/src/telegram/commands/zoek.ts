import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { code, type Section } from '@minomarkt/emails/chat/markup';
import { Sign } from '@minomarkt/emails/chat/texts';
import { fullName } from '@minomarkt/emails/lib/values';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { Role } from '@minomarkt/shared/values/people';

import {
    type AvailabilityItem,
    AvailabilityState,
} from '../../workflows/catalogue/availability.ts';
import { readAvailability } from '../../workflows/catalogue/read/read-availability.ts';
import {
    findPeople,
    type FoundPerson,
} from '../../workflows/customers/read/find-people.ts';
import {
    findOrders,
    ORDERS_PER_PAGE,
    OrderQuestion,
} from '../../workflows/staff-orders/read/find-orders.ts';
import { openPersonal } from '../access.ts';
import { HOME_BUTTON, textScreen } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import {
    countText,
    orderButton,
    orderListLine,
    toScreen,
    wordsOf,
} from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { pageOf, type Screen } from '../screen.ts';
import { readArgument, saveArgument } from '../session-store.ts';
import { EVERYTHING } from './voorraad.ts';

const MOST_ORDERS = 24;
const MOST_CUSTOMERS = 3;
const MOST_DISHES = 3;
const LONGEST_SHOWN = 30;

export interface SearchResult {
    readonly dishes: readonly AvailabilityItem[];
    readonly orders: readonly OrderInShort[];
    readonly page: number;
    readonly people: readonly FoundPerson[];
    readonly subject: string;
    readonly words: string;
}

function shorten(words: string): string {
    const signs = [...words];
    return signs.length > LONGEST_SHOWN
        ? `${signs.slice(0, LONGEST_SHOWN - 1).join('')}…`
        : words;
}

function customerSections(people: readonly FoundPerson[]): Section[] {
    return people.length === 0
        ? []
        : [
              {
                  heading: 'Klanten (eigenaar)',
                  lines: people.map(
                      ({ contact, orders }) =>
                          `${Sign.Customer} ${fullName(contact) || contact.email || 'Zonder naam'} · ${countText(orders)}`,
                  ),
              },
          ];
}

function dishLine({ name, place, state, stock }: AvailabilityItem): string {
    const isOn = state === AvailabilityState.On && stock !== 0;
    return `${isOn ? Sign.On : Sign.Off} ${name}${
        place === null ? '' : ` · ${place}`
    }`;
}

function dishSections(dishes: readonly AvailabilityItem[]): Section[] {
    return dishes.length === 0
        ? []
        : [
              {
                  heading: 'Producten',
                  lines: dishes.slice(0, MOST_DISHES).map(dishLine),
              },
          ];
}

function resultSections(
    words: string,
    shown: readonly OrderInShort[],
    { dishes, people }: Pick<SearchResult, 'dishes' | 'people'>,
): Section[] {
    if (words === '') {
        return [
            {
                heading: 'Recente bestellingen',
                lines:
                    shown.length > 0
                        ? shown.map(orderListLine)
                        : [`${Sign.Empty} Er zijn nog geen bestellingen.`],
            },
            {
                lines: [
                    [
                        'Zoek op nummer, klantnaam, telefoonnummer of productnaam. Stuur bijvoorbeeld ',
                        code('/zoek jan'),
                        '.',
                    ],
                ],
            },
        ];
    }
    if (
        shown.length === 0 &&
        people.length === 0 &&
        dishes.length === 0
    ) {
        return [
            {
                lines: [
                    `${Sign.Search} Geen resultaten voor deze zoekterm.`,
                    'Probeer een deel van de naam of zoek met het bestelnummer of telefoonnummer.',
                ],
            },
        ];
    }
    return [
        ...(shown.length === 0
            ? []
            : [{ heading: 'Bestellingen', lines: shown.map(orderListLine) }]),
        ...customerSections(people),
        ...dishSections(dishes),
    ];
}

export function searchScreen({
    dishes,
    orders,
    page: wanted,
    people,
    subject,
    words,
}: SearchResult): Screen {
    const { items, page, total } = pageOf(orders, wanted);
    const count = orders.length + people.length + dishes.length;
    return {
        back: [
            ...(words === ''
                ? []
                : [
                      toScreen(
                          ScreenCode.Search,
                          `${Sign.Search} Recente bestellingen`,
                      ),
                  ]),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        items: items.map((order) =>
            orderButton(order, { code: ScreenCode.Search, page, subject }),
        ),
        pages: { code: ScreenCode.Search, page, subject, total },
        rows: [
            ...(dishes.length === 0
                ? []
                : [
                      [
                          toScreen(
                              ScreenCode.Stock,
                              `${Sign.On} Voorraad: “${shorten(words)}”`,
                              subject,
                          ),
                      ],
                  ]),
            [
                toScreen(
                    ScreenCode.Stock,
                    `${Sign.On} Producten & opties`,
                    EVERYTHING,
                ),
                toScreen(ScreenCode.Customer, `${Sign.Customer} Klanten`),
            ],
        ],
        sections: resultSections(
            words,
            items,
            page === 1 ? { dishes, people } : { dishes: [], people: [] },
        ),
        sign: Sign.Search,
        title:
            words === ''
                ? 'Bestellingen en producten zoeken'
                : `“${shorten(words)}” · ${count} ${
                      count === 1 ? 'resultaat' : 'resultaten'
                  }`,
    };
}

export async function readFound(
    { scope }: Pick<ShopContext['shop'], 'scope'>,
    words: string,
): Promise<OrderInShort[]> {
    const found: OrderInShort[] = [];
    for (let page = 1; found.length < MOST_ORDERS; page += 1) {
        const { orders } = await findOrders(
            scope,
            OrderQuestion.parse({ page, words }),
        );
        found.push(...orders);
        if (orders.length < ORDERS_PER_PAGE) {
            break;
        }
    }
    return found.slice(0, MOST_ORDERS);
}

async function search(
    { shop }: ShopContext,
    words: string,
    { page, subject }: Pressed,
): Promise<Screen> {
    await openPersonal(shop, ScreenCode.Search, 'search');
    const isForOwner = shop.person.role === Role.Owner && words !== '';
    const [orders, people, { found: dishes }] = await Promise.all([
        readFound(shop, words),
        isForOwner ? findPeople(shop.scope, words) : [],
        words === ''
            ? { found: [] }
            : readAvailability(shop.scope, { words }),
    ]);
    return searchScreen({
        dishes,
        orders,
        page,
        people: people.slice(0, MOST_CUSTOMERS),
        subject,
        words,
    });
}

const part: TelegramPart = {
    command: {
        name: 'zoek',
        open: async (context) => {
            const words = wordsOf(context).replaceAll(/\s+/g, ' ');
            const subject =
                words === ''
                    ? ''
                    : await saveArgument(context.shop.scope, words);
            return search(context, words, { page: 1, subject });
        },
        screen: ScreenCode.Search,
    },
    screens: [
        {
            code: ScreenCode.Search,
            open: async (context, pressed) => {
                const words = await readArgument(
                    context.shop.scope,
                    pressed.subject,
                );
                return words === null
                    ? textScreen(
                          'Deze zoekopdracht is verlopen. Stuur /zoek opnieuw.',
                      )
                    : search(context, words, pressed);
            },
            role: Role.Staff,
        },
    ],
};

export default part;
