import type {
    FilterableOrderProps,
    MedusaContainer,
} from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    ButtonKind,
    type OldButton,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

import { HOME_BUTTON } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import type { Screen } from '../screen.ts';

type OldOrderFilter = FilterableOrderProps & {
    readonly metadata: { readonly old_id: string };
};

async function visibleNumberOf(
    scope: MedusaContainer,
    oldNumber: string,
): Promise<number | null> {
    const wanted: OldOrderFilter = { metadata: { old_id: oldNumber } };
    const [moved] = await scope
        .resolve(Modules.ORDER)
        .listOrders(wanted, { select: ['id'], take: 1 });
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            moved
                ? { order_id: moved.id }
                : { visible_number: Number(oldNumber) },
            { select: ['visible_number'], take: 1 },
        );
    return record?.visible_number ?? null;
}

export async function oldButtonScreen(
    { shop: { scope } }: ShopContext,
    { number }: OldButton,
): Promise<Screen> {
    const current =
        number === null ? null : await visibleNumberOf(scope, number);
    return {
        back: [HOME_BUTTON],
        isPrivate: true,
        isProtected: false,
        rows:
            current === null
                ? []
                : [
                      [
                          {
                              data: writeButton({
                                  code: ScreenCode.Order,
                                  kind: ButtonKind.Screen,
                                  subject: String(current),
                              }),
                              style: 'primary',
                              text: `Open bestelling #${current}`,
                          },
                      ],
                  ],
        sections: [
            {
                lines: [
                    'Deze knop is van de oude winkel en werkt niet meer. Er is niets veranderd.',
                ],
            },
        ],
        title: '',
    };
}
