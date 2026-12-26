import { createCustomersWorkflow } from '@medusajs/core-flows';
import type { ExecArgs } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';

import {
    type Customer,
    customers,
} from '../../../../infra/start-data/data/customers.ts';
import {
    type DishKey,
    dishes,
} from '../../../../infra/start-data/data/dishes.ts';
import { PEOPLE_MODULE } from '../modules/people';
import type { PeopleService } from '../modules/people/service';
import { Account, ensureSignIn, readPassword } from './sign-in';

type Container = ExecArgs['container'];

const PASSWORD_SETTING = 'LOCAL_CUSTOMER_PASSWORD';
const CONSENT_TEXT = 'Ja, stuur mij de nieuwsbrief van de proefkeuken.';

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

async function readDishIds(
    container: Container,
): Promise<ReadonlyMap<DishKey, string>> {
    const products = await container.resolve(Modules.PRODUCT).listProducts(
        { handle: dishes.map(({ address }) => address) },
        { select: ['id', 'handle'], take: dishes.length },
    );
    const ids = new Map(products.map(({ handle, id }) => [handle, id]));
    return new Map(
        dishes.flatMap(({ address, key }) => {
            const id = ids.get(address);
            return id ? [[key, id] as const] : [];
        }),
    );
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
            ? CONSENT_TEXT
            : null,
        preferred_pickup_time: customer.preferredPickupTime,
        refused_measuring: customer.refusesMeasuring,
    });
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
