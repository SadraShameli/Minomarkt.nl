import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';

export interface InventedOrder {
    readonly customerId?: string;
    readonly email?: string;
    readonly firstName?: string;
    readonly language?: Locale;
    readonly lastName?: string;
    readonly phone?: string;
    readonly placedAt?: Date;
    readonly state?: OrderState;
}

let number = 5000;

export async function makeOrder(
    scope: MedusaContainer,
    {
        customerId,
        email,
        firstName = 'Noor',
        language = DEFAULT_LOCALE,
        lastName = 'Verzonnen',
        phone = '',
        placedAt = new Date(),
        state = OrderState.PickedUp,
    }: InventedOrder,
): Promise<string> {
    number += 1;
    const { id } = await scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        customer_id: customerId,
        email,
        shipping_address: {
            country_code: 'nl',
            first_name: firstName,
            last_name: lastName,
            phone,
        },
    });
    const { emailKey, phoneKey } = personKeys({ email, phone });
    await scope.resolve<OrdersService>(ORDERS_MODULE).createOrderRecords({
        access_key: `invented-key-${number}`,
        channel: Channel.Site,
        email_key: emailKey ?? null,
        language,
        order_id: id,
        phone_key: phoneKey ?? null,
        placed_at: placedAt,
        state,
        visible_number: number,
        way_to_pay: WayToPay.Cash,
    });
    return id;
}

export async function makeCustomer(
    scope: MedusaContainer,
    customer: {
        readonly email: string;
        readonly first_name?: string;
        readonly has_account?: boolean;
        readonly last_name?: string;
        readonly phone?: string;
    },
): Promise<string> {
    const { id } = await scope
        .resolve(Modules.CUSTOMER)
        .createCustomers({ has_account: true, ...customer });
    return id;
}
