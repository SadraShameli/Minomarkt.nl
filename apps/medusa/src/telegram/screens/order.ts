import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Sign } from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';

import { openPersonal } from '~/telegram/access';
import { HOME_BUTTON, orMissing } from '~/telegram/answer';
import { orderScreen } from '~/telegram/card';
import type { ShopContext } from '~/telegram/context';
import { readPlace, toList } from '~/telegram/list-place';
import { toScreen } from '~/telegram/order-list';
import type { TelegramPart } from '~/telegram/part';
import type { Screen, ScreenButton } from '~/telegram/screen';
import { findRecord } from '~/workflows/staff-orders/read/find-record';
import { readOrderFacts } from '~/workflows/staff-orders/read/order-facts';
import { assembleOrder } from '~/workflows/staff-orders/read/read-order';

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
    page = 1,
): Promise<Screen> {
    return orMissing(
        async () => {
            const record = await findRecord(shop.scope, number);
            await openPersonal(shop, ScreenCode.Order, record.order_id);
            return orderScreen(
                assembleOrder(await readOrderFacts(shop.scope, record)),
                new Date(),
                list,
                page,
            );
        },
        () => orderNotFound(number),
    );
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
                    place === null ? pressed.page : 1,
                );
            },
            role: Role.Staff,
        },
    ],
};

export default part;
