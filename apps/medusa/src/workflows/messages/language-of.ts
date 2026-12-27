import type { MedusaContainer } from '@medusajs/framework/types';
import {
    DEFAULT_LOCALE,
    type Locale,
    StoredLocale,
} from '@minomarkt/shared/values/locale';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

import { type Subject, SubjectType } from './person-message';

async function languageOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<Locale> {
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: orderId },
            { select: ['id', 'language'], take: 1 },
        );
    return StoredLocale.parse(record?.language);
}

export async function languageOfCustomer(
    scope: MedusaContainer,
    customerId: string | null,
): Promise<Locale> {
    if (customerId === null) {
        return DEFAULT_LOCALE;
    }
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles(
            { customer_id: customerId },
            { select: ['id', 'language'], take: 1 },
        );
    return StoredLocale.parse(profile?.language);
}

export async function languageOfSubject(
    scope: MedusaContainer,
    { id, type }: Subject,
): Promise<Locale> {
    switch (type) {
        case SubjectType.Order: {
            return languageOfOrder(scope, id);
        }
        case SubjectType.Customer: {
            return languageOfCustomer(scope, id);
        }
        default: {
            return DEFAULT_LOCALE;
        }
    }
}
