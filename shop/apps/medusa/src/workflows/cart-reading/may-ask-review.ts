import type { MedusaContainer } from '@medusajs/framework/types';
import { RefusalKind } from '@minomarkt/shared/values/people';

import { personKeys } from '../../lib/person-key.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import type { ShopCart } from '../cart/read-cart.ts';

export async function mayAskReview(
    scope: MedusaContainer,
    { customer, email, phone }: ShopCart,
    ownOrderId: string | null,
): Promise<boolean> {
    const { emailKey, phoneKey } = personKeys({
        email: email ?? customer?.email,
        phone,
    });
    const person = [
        ...(emailKey ? [{ email_key: emailKey }] : []),
        ...(phoneKey ? [{ phone_key: phoneKey }] : []),
    ];
    if (person.length === 0) {
        return true;
    }
    const [refusals, objections] = await Promise.all([
        scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listMessageRefusals(
                { $or: person, kind: RefusalKind.Review },
                { select: ['id'], take: 1 },
            ),
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords(
                {
                    $or: person,
                    review_objection: true,
                    ...(ownOrderId !== null && {
                        order_id: { $ne: ownOrderId },
                    }),
                },
                { select: ['id'], take: 1 },
            ),
    ]);
    return refusals.length === 0 && objections.length === 0;
}
