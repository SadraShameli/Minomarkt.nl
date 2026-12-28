import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { code } from '@minomarkt/emails/chat/markup';
import { Sign } from '@minomarkt/emails/chat/texts';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';

import { openPersonal } from '~/telegram/access';
import { HOME_BUTTON } from '~/telegram/answer';
import type { ShopContext } from '~/telegram/context';
import {
    orderButton,
    orderListLine,
    readNumbered,
    toScreen,
    wordsOf,
} from '~/telegram/order-list';
import type { TelegramPart } from '~/telegram/part';
import { PAGE_SIZE, type Screen } from '~/telegram/screen';
import { orderNotFound, showOrder } from '~/telegram/screens/order';
import {
    BoardFilter,
    BoardShown,
    readBoard,
} from '~/workflows/staff-orders/read/board';
import {
    findOrders,
    OrderQuestion,
} from '~/workflows/staff-orders/read/find-orders';

export function chooseScreen(
    orders: readonly OrderInShort[],
    areOpen: boolean,
): Screen {
    return {
        back: [
            toScreen(ScreenCode.Open, `${Sign.Open} Openstaand`),
            toScreen(ScreenCode.Search, `${Sign.Search} Recent`),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        items: orders.map((order) => orderButton(order)),
        sections: [
            {
                lines: [
                    [
                        'Stuur bijvoorbeeld ',
                        code('/bestelling 1652'),
                        orders.length > 0
                            ? ' of tik op een van de bestelnummers hieronder.'
                            : '.',
                    ],
                ],
            },
            {
                heading: areOpen
                    ? 'Openstaande bestellingen'
                    : 'Recente bestellingen',
                lines:
                    orders.length > 0
                        ? orders.map(orderListLine)
                        : [`${Sign.Empty} Er zijn nog geen bestellingen.`],
            },
        ],
        sign: Sign.Search,
        title: 'Welke bestelling?',
    };
}

async function choose({ shop }: ShopContext): Promise<Screen> {
    await openPersonal(shop, ScreenCode.Order, 'open');
    const { open } = await readBoard(shop.scope, {
        day: null,
        filter: BoardFilter.All,
        shown: BoardShown.Open,
    });
    const openOrders = open.groups
        .flatMap(({ orders }) => orders)
        .slice(0, PAGE_SIZE);
    if (openOrders.length > 0) {
        return chooseScreen(openOrders, true);
    }
    const { orders } = await findOrders(
        shop.scope,
        OrderQuestion.parse({}),
        PAGE_SIZE,
    );
    return chooseScreen(orders, false);
}

const part: TelegramPart = {
    command: {
        name: 'bestelling',
        open: async (context) => {
            const words = wordsOf(context);
            if (words === '') {
                return choose(context);
            }
            const asked = readNumbered(words);
            return asked
                ? showOrder(context, asked.number)
                : orderNotFound(words);
        },
    },
};

export default part;
