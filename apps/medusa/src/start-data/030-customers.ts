import { createCustomersWorkflow } from '@medusajs/core-flows';
import type { ExecArgs } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    type Customer,
    customers,
} from '@minomarkt/infra/start-data/data/customers';
import { ActorKind } from '@minomarkt/shared/values/people';

import { PEOPLE_MODULE } from '../modules/people';
import type { PeopleService } from '../modules/people/service';
import { saveAllergens } from '../workflows/menu/save-allergens';
import { pick, readDishIds, readTermIds } from './example-shop';
import { Account, ensureSignIn, readPassword } from './sign-in';

type Container = ExecArgs['container'];

const PASSWORD_SETTING = 'LOCAL_CUSTOMER_PASSWORD';
const NEWSLETTER_TEXT = 'Ja, stuur mij de nieuwsbrief van de proefkeuken.';
const ALLERGENS_TEXT =
    'Ja, bewaar mijn allergenen. Dit zijn verzonnen gegevens van de proefkeuken.';

async function ensureCustomer(
    container: Container,
    customer: Customer,
): Promise<string> {
    const { addresses, email, firstName, lastName, phone } = customer;
    const [known] = await container
        .resolve(Modules.CUSTOMER)
        .listCustomers({ email, has_account: true });
    if (known) {
        return known.id;
    }
    const account = {
        addresses: addresses.map((address) => ({
            address_1: `${address.street} ${address.houseNumber}`,
            address_name: address.label,
            city: address.city,
            company: address.company || null,
            country_code: 'nl',
            first_name: address.firstName,
            is_default_shipping: address.isDefault,
            last_name: address.lastName,
            phone: address.phone,
            postal_code: address.postcode,
        })),
        email,
        first_name: firstName,
        has_account: true,
        last_name: lastName,
        phone,
    };
    const { result } = await createCustomersWorkflow(container).run({
        input: { customersData: [account] },
    });
    const [made] = result;
    if (!made) {
        throw new Error(`No customer was made for ${email}`);
    }
    return made.id;
}

async function ensureProfile(
    service: PeopleService,
    customerId: string,
    customer: Customer,
): Promise<void> {
    const [known] = await service.listCustomerProfiles({
        customer_id: customerId,
    });
    if (known) {
        return;
    }
    await service.createCustomerProfiles({
        confirmed_email: customer.isEmailConfirmed ? customer.email : null,
        customer_id: customerId,
        newsletter_consent: customer.wantsNewsletter,
        newsletter_consent_at: customer.wantsNewsletter ? new Date() : null,
        newsletter_consent_text: customer.wantsNewsletter
            ? NEWSLETTER_TEXT
            : null,
        preferred_pickup_time: customer.preferredPickupTime,
        refused_measuring: customer.refusesMeasuring,
    });
}

async function ensureAvoidedAllergens(
    container: Container,
    service: PeopleService,
    customerId: string,
    allergenIds: string[],
): Promise<void> {
    const [profile] = await service.listCustomerProfiles({
        customer_id: customerId,
    });
    if (allergenIds.length > 0 && (profile?.allergens ?? null) === null) {
        await saveAllergens(container).run({
            input: {
                actor: { customerId, kind: ActorKind.Customer },
                wish: {
                    allergenIds,
                    consent: true,
                    consentText: ALLERGENS_TEXT,
                },
            },
        });
    }
}

async function ensureSavedDishes(
    service: PeopleService,
    customerId: string,
    dishIds: readonly string[],
): Promise<void> {
    const known = await service.listSavedDishes({ customer_id: customerId });
    const saved = new Set(known.map(({ dish_id: id }) => id));
    await service.createSavedDishes(
        dishIds
            .filter((id) => !saved.has(id))
            .map((id) => ({ customer_id: customerId, dish_id: id })),
    );
}

export default async function loadCustomers({
    container,
}: ExecArgs): Promise<void> {
    const service = container.resolve<PeopleService | undefined>(
        PEOPLE_MODULE,
        { allowUnregistered: true },
    );
    const dishIds = await readDishIds(container);
    const termIds = await readTermIds(container);
    for (const customer of customers) {
        const id = await ensureCustomer(container, customer);
        if (customer.hasPassword) {
            await ensureSignIn(container, {
                account: Account.Customer,
                email: customer.email,
                id,
                password: readPassword(PASSWORD_SETTING),
            });
        }
        if (service) {
            await ensureProfile(service, id, customer);
            await ensureAvoidedAllergens(
                container,
                service,
                id,
                pick(termIds, customer.avoidedAllergens),
            );
            await ensureSavedDishes(
                service,
                id,
                customer.savedDishes.flatMap((key) => dishIds.get(key) ?? []),
            );
        }
    }
    if (!service) {
        container
            .resolve(ContainerRegistrationKeys.LOGGER)
            .warn(
                'Overgeslagen: de profielen, want module people is nog niet gekoppeld',
            );
    }
}
