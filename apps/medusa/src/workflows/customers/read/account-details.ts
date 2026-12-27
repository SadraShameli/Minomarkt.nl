import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { MessageChoices } from '@minomarkt/shared/shapes/account';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { Contact } from '@minomarkt/shared/shapes/people';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { RefusalKind } from '@minomarkt/shared/values/people';

import { personKeys } from '~/lib/person-key';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { readMessages } from '~/workflows/account/save-messages';
import {
    readAddresses,
    savedStateOfAddress,
} from '~/workflows/customers/correct-address';
import type { CustomerAddressInput } from '~/workflows/customers/correction-input';

export interface MessageChoice {
    readonly isOn: boolean;
    readonly refusedAt: Moment | null;
    readonly since: Moment | null;
}

export interface BookedAddress extends Omit<
    CustomerAddressInput,
    'is_default_shipping'
> {
    readonly id: string;
    readonly isDefault: boolean;
    readonly savedState: string;
}

export interface AccountDetails {
    readonly addresses: readonly BookedAddress[];
    readonly allergens: {
        readonly agreedAt: Moment | null;
        readonly names: readonly string[];
    };
    readonly messages: Readonly<Record<keyof MessageChoices, MessageChoice>>;
    readonly refusedMeasuring: boolean;
    readonly savedDishes: readonly {
        readonly id: string;
        readonly name: string;
    }[];
}

async function readAddressBook(
    scope: MedusaContainer,
    customerId: string,
): Promise<BookedAddress[]> {
    const addresses = await readAddresses(scope, customerId);
    return addresses
        .map((address) => ({
            address_1: address.address_1 ?? '',
            address_2: address.address_2 ?? '',
            address_name: address.address_name ?? '',
            city: address.city ?? '',
            company: address.company ?? '',
            first_name: address.first_name ?? '',
            id: address.id,
            isDefault: address.is_default_shipping,
            last_name: address.last_name ?? '',
            phone: address.phone ?? '',
            postal_code: address.postal_code ?? '',
            savedState: savedStateOfAddress(address),
        }))
        .toSorted(
            (one, other) => Number(other.isDefault) - Number(one.isDefault),
        );
}

async function readSavedDishes(
    scope: MedusaContainer,
    people: PeopleService,
    customerId: string,
): Promise<AccountDetails['savedDishes']> {
    const saved = await people.listSavedDishes(
        { customer_id: customerId },
        { order: { created_at: 'DESC', id: 'DESC' } },
    );
    if (saved.length === 0) {
        return [];
    }
    const products = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id: saved.map((row) => row.dish_id) },
            { select: ['id', 'title'], take: saved.length },
        );
    const names = new Map(products.map(({ id, title }) => [id, title]));
    return saved.flatMap(({ dish_id: id }) => {
        const name = names.get(id);
        return name === undefined ? [] : [{ id, name }];
    });
}

async function readAllergenNames(
    scope: MedusaContainer,
    ids: readonly string[],
): Promise<string[]> {
    if (ids.length === 0) {
        return [];
    }
    const terms = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms(
            { id: [...ids], kind: TermKind.Allergen },
            { order: { position: 'ASC', name: 'ASC' } },
        );
    return terms.map(({ name }) => name);
}

async function readRefusedAt(
    people: PeopleService,
    { email, phone }: Pick<Contact, 'email' | 'phone'>,
): Promise<(kind: RefusalKind) => Moment | null> {
    const { emailKey, phoneKey } = personKeys({ email, phone });
    const owners = [
        ...(emailKey ? [{ email_key: emailKey }] : []),
        ...(phoneKey ? [{ phone_key: phoneKey }] : []),
    ];
    const rows =
        owners.length === 0
            ? []
            : await people.listMessageRefusals(
                  { $or: owners },
                  { order: { time: 'DESC' } },
              );
    return (kind) =>
        rows.find((row) => row.kind === kind)?.time.toISOString() ?? null;
}

export async function readAccountDetails(
    scope: MedusaContainer,
    customerId: string,
    contact: Contact,
): Promise<AccountDetails> {
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    const [[profile], addresses, choices, refusedAt, savedDishes] =
        await Promise.all([
            people.listCustomerProfiles(
                { customer_id: customerId },
                { take: 1 },
            ),
            readAddressBook(scope, customerId),
            readMessages(scope, customerId),
            readRefusedAt(people, contact),
            readSavedDishes(scope, people, customerId),
        ]);
    const choiceOf = (
        isOn: boolean,
        kind: RefusalKind,
        since: Moment | null,
    ): MessageChoice => ({
        isOn,
        refusedAt: isOn ? null : refusedAt(kind),
        since: isOn ? since : null,
    });
    return {
        addresses,
        allergens: {
            agreedAt: profile?.allergens_consent_at?.toISOString() ?? null,
            names: await readAllergenNames(scope, profile?.allergens ?? []),
        },
        messages: {
            newsletter: choiceOf(
                choices.newsletter,
                RefusalKind.Newsletter,
                profile?.newsletter_consent_at?.toISOString() ?? null,
            ),
            reminder: choiceOf(choices.reminder, RefusalKind.Reminder, null),
            reviewRequest: choiceOf(
                choices.reviewRequest,
                RefusalKind.Review,
                null,
            ),
        },
        refusedMeasuring: profile?.refused_measuring ?? false,
        savedDishes,
    };
}
