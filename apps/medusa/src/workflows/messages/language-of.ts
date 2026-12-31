import type { MedusaContainer } from '@medusajs/framework/types';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { personKeys } from '~/lib/person-key';
import { contactLanguage } from '~/modules/orders/contact-language';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

import { type Subject, SubjectType } from './person-message';

const PRIVACY_REQUEST = 'privacy_request';

interface Person {
    readonly customerId: string | null;
    readonly email?: string | null;
    readonly phone?: string | null;
}

async function orderLanguages(scope: MedusaContainer, orderId: string) {
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: orderId },
            {
                select: ['id', 'language', 'contact_language'],
                take: 1,
            },
        );
    return record;
}

export async function languageOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<Locale> {
    const record = await orderLanguages(scope, orderId);
    return StoredLocale.parse(record?.language);
}

export async function orderMessageLanguage(
    scope: MedusaContainer,
    orderId: string,
): Promise<Locale> {
    const record = await orderLanguages(scope, orderId);
    return contactLanguage(record);
}

async function languageOfProfile(
    scope: MedusaContainer,
    customerId: string,
): Promise<Locale | null> {
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles(
            { customer_id: customerId },
            { select: ['id', 'language'], take: 1 },
        );
    return profile ? StoredLocale.parse(profile.language) : null;
}

async function languageOfNewestOrder(
    scope: MedusaContainer,
    person: { readonly email_key: string } | { readonly phone_key: string },
): Promise<Locale | null> {
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(person, {
            order: { placed_at: 'DESC' },
            select: ['id', 'language', 'contact_language'],
            take: 1,
        });
    return record ? contactLanguage(record) : null;
}

export async function languageOfPerson(
    scope: MedusaContainer,
    { customerId, email, phone }: Person,
): Promise<Locale> {
    const { emailKey, phoneKey } = personKeys({ email, phone });
    return (
        (customerId ? await languageOfProfile(scope, customerId) : null) ??
        (emailKey
            ? await languageOfNewestOrder(scope, { email_key: emailKey })
            : null) ??
        (phoneKey
            ? await languageOfNewestOrder(scope, { phone_key: phoneKey })
            : null) ??
        DEFAULT_LOCALE
    );
}

async function languageOfPrivacyRequest(
    scope: MedusaContainer,
    id: string,
): Promise<Locale> {
    const [request] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listPrivacyRequests({ id }, { select: ['id', 'language'], take: 1 });
    return StoredLocale.parse(request?.language);
}

export async function languageOfSubject(
    scope: MedusaContainer,
    { id, type }: Subject,
): Promise<Locale> {
    switch (type) {
        case SubjectType.Order: {
            return orderMessageLanguage(scope, id);
        }
        case SubjectType.Customer: {
            return (await languageOfProfile(scope, id)) ?? DEFAULT_LOCALE;
        }
        case PRIVACY_REQUEST: {
            return languageOfPrivacyRequest(scope, id);
        }
        default: {
            return DEFAULT_LOCALE;
        }
    }
}
