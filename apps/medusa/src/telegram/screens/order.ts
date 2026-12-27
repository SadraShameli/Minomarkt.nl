import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Sign } from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';

import { readProblem } from '~/lib/problem';
import { findRecord } from '~/workflows/staff-orders/read/find-record';
import { readOrderFacts } from '~/workflows/staff-orders/read/order-facts';
import { assembleOrder } from '~/workflows/staff-orders/read/read-order';

import { openPersonal } from '../access.ts';
import { HOME_BUTTON } from '../answer.ts';
import { orderScreen } from '../card.ts';
import type { ShopContext } from '../context.ts';
import { readPlace, toList } from '../list-place.ts';
import { toScreen } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen, ScreenButton } from '../screen.ts';

export function orderNotFound(number: string): Screen {
    return {
        back: [
            toScreen(ScreenCode.Search, `${Sign.Search} Zoeken`),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        sections: [
            {
                lines: [
                    'Controleer het bestelnummer of zoek op naam, telefoonnummer of product.',
                ],
            },
        ],
        sign: Sign.Warning,
        title: `Bestelling #${number} niet gevonden`,
    };
}

export async function showOrder(
    { shop }: ShopContext,
    number: string,
    list: ScreenButton | null = null,
): Promise<Screen> {
    try {
        const record = await findRecord(shop.scope, number);
        await openPersonal(shop, ScreenCode.Order, record.order_id);
        return orderScreen(
            assembleOrder(await readOrderFacts(shop.scope, record)),
            new Date(),
            list,
        );
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return orderNotFound(number);
    }
}

const part: TelegramPart = {
    screens: [
        {
            code: ScreenCode.Order,
            open: (context, pressed) => {
                const { id: number, place } = readPlace(pressed);
                return showOrder(
                    context,
                    number,
                    place === null ? null : toList(place),
                );
            },
            role: Role.Staff,
        },
    ],
};

export default part;
