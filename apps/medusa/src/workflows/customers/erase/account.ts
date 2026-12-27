import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { deleteCustomersWorkflow } from '@medusajs/medusa/core-flows';
import { z } from 'zod';

import { textOrNull } from '~/lib/text-or-null';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { WAY_OF_PROVIDER } from '~/workflows/customers/read/person';

import {
    done,
    lines,
    momentText,
    part,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source';

const CUSTOMER_KEY = 'customer_id';
const RELATIONS = { relations: ['provider_identities'] };

const Actors = z.record(z.string(), z.unknown()).nullish();

const Removed = z.number();

const Holders = z.array(z.object({ account_holder_id: z.string() }));

function belongsToOthers(metadata: unknown): boolean {
    return Object.entries(Actors.parse(metadata) ?? {}).some(
        ([key, value]) =>
            key !== CUSTOMER_KEY && value !== null && value !== undefined,
    );
}

function customersOf(
    scope: MedusaContainer,
    { customerIds }: PersonData,
    relations: string[] = [],
) {
    return scope
        .resolve(Modules.CUSTOMER)
        .listCustomers({ id: [...customerIds] }, { relations, take: null });
}

async function findIdentities(
    scope: MedusaContainer,
    { customerIds, emails }: PersonData,
) {
    const auth = scope.resolve(Modules.AUTH);
    const [linked, sameAddress] = await Promise.all([
        Promise.all(
            customerIds.map((id) =>
                auth.listAuthIdentities(
                    { app_metadata: { [CUSTOMER_KEY]: id } },
                    RELATIONS,
                ),
            ),
        ),
        Promise.all(
            emails.map((email) =>
                auth.listAuthIdentities(
                    { provider_identities: { entity_id: email } },
                    RELATIONS,
                ),
            ),
        ),
    ]);
    const loose = sameAddress.flat().filter(({ app_metadata: metadata }) => {
        const customerId = Actors.parse(metadata)?.[CUSTOMER_KEY];
        return !belongsToOthers(metadata) && !customerId;
    });
    const all = [...linked.flat(), ...loose];
    return [...new Map(all.map((one) => [one.id, one])).values()];
}

async function eraseIdentities(
    scope: MedusaContainer,
    person: PersonData,
): Promise<number> {
    const auth = scope.resolve(Modules.AUTH);
    const identities = await findIdentities(scope, person);
    for (const { app_metadata: metadata, id } of identities) {
        await (belongsToOthers(metadata)
            ? auth.updateAuthIdentities({
                  app_metadata: { [CUSTOMER_KEY]: null },
                  id,
              })
            : auth.deleteAuthIdentities([id]));
    }
    return identities.length;
}

async function eraseHiddenRows(
    scope: MedusaContainer,
    { customerIds }: PersonData,
): Promise<number> {
    return scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .transaction(async (database) => {
            const links = Holders.parse(
                await database('customer_account_holder')
                    .whereIn('customer_id', customerIds)
                    .delete('account_holder_id'),
            );
            await database('account_holder')
                .whereIn(
                    'id',
                    links.map((link) => link.account_holder_id),
                )
                .delete();
            for (const table of [
                'customer_address',
                'customer_group_customer',
            ]) {
                await database(table)
                    .whereIn('customer_id', customerIds)
                    .delete();
            }
            return Removed.parse(
                await database('customer').whereIn('id', customerIds).delete(),
            );
        });
}

export const account: PersonSource = {
    erase: async (scope, person) => {
        const { customerIds } = person;
        const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
        const customers = await customersOf(scope, person);
        for (const { has_account: hasAccount, id } of customers) {
            if (hasAccount) {
                await people.changeProfile(id, {
                    sessions_valid_after: new Date(),
                });
            }
        }
        const identities = await eraseIdentities(scope, person);
        if (customers.length > 0) {
            await deleteCustomersWorkflow(scope).run({
                input: { ids: customers.map(({ id }) => id) },
            });
        }
        const removed = await eraseHiddenRows(scope, person);
        await people.deleteCustomerProfiles({ customer_id: [...customerIds] });
        return done(removed + identities);
    },
    export: async (scope, person, words) => {
        const { t } = words;
        const [customers, identities] = await Promise.all([
            customersOf(scope, person, ['addresses']),
            findIdentities(scope, person),
        ]);
        const ways = identities
            .flatMap(({ provider_identities: own }) => own ?? [])
            .flatMap(({ provider }) => WAY_OF_PROVIDER.get(provider) ?? [])
            .map((way) => t(`file.signInWays.${way}`));
        return [
            ...part(
                t('file.titles.accountAndContact'),
                customers.map((customer) => ({
                    lines: lines(words, {
                        firstName: customer.first_name,
                        lastName: customer.last_name,
                        company: customer.company_name,
                        email: customer.email,
                        phone: customer.phone,
                        customerSince: momentText(words, customer.created_at),
                        waysToSignIn: customer.has_account
                            ? [...new Set(ways)].join(', ')
                            : null,
                    }),
                    title: customer.has_account
                        ? t('file.titles.account')
                        : t('file.titles.noAccount'),
                })),
            ),
            ...part(
                t('file.titles.addresses'),
                customers.flatMap(({ addresses }) =>
                    addresses.map((address) => ({
                        lines: lines(words, {
                            name: [address.first_name, address.last_name]
                                .filter(Boolean)
                                .join(' '),
                            company: address.company,
                            address: [address.address_1, address.address_2]
                                .filter(Boolean)
                                .join(' '),
                            postcode: address.postal_code,
                            city: address.city,
                            phone: address.phone,
                        }),
                        title:
                            textOrNull(address.address_name) ??
                            t('file.titles.address'),
                    })),
                ),
            ),
        ];
    },
    name: PersonSourceName.Account,
    tables: [
        'account_holder',
        'auth_identity',
        'auth_mfa_factor',
        'auth_password_reset_token',
        'auth_verification',
        'customer',
        'customer_address',
        'customer_profile',
        'provider_identity',
    ],
};
