import { Modules } from '@medusajs/framework/utils';
import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { makeSession } from '@minomarkt/medusa/src/workflows/account/customer-token';
import { openContent } from '@minomarkt/medusa/src/workflows/messages/saved-content';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    type MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import type { StartedShop } from '../start.ts';

export const PASSWORD = 'geheim-woord';
export function newAddress(): string {
    return `noor-${crypto.randomUUID()}@example.test`;
}

export async function problemOf(work: Promise<unknown>) {
    const error = await work.then(
        () => null,
        (error: unknown) => error,
    );
    return readProblem(error)?.code;
}

export function accountsOf(shop: StartedShop) {
    let lastVisitor = 0;
    const auth = shop.scope.resolve(Modules.AUTH);
    const customers = shop.scope.resolve(Modules.CUSTOMER);
    const people = shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
    const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);

    return {
        async tokenOf(customerId: string, staySignedIn = false) {
            const session = { customerId, staySignedIn };
            return (await makeSession(shop.scope, session)).token;
        },
        async mailLanguages(customerId: string, kind: MessageKind) {
            const messages = await system.listMessages({
                channel: MessageChannel.Email,
                kind,
                subject: `customer:${customerId}`,
            });
            return messages.map(
                ({ values }) => openContent(values ?? '').language,
            );
        },
        async post(
            path: string,
            body: object,
            token?: string,
            language?: Locale,
        ) {
            lastVisitor += 1;
            const response = await shop.ask(`/store/shop/${path}`, {
                body: JSON.stringify(body),
                headers: {
                    'content-type': 'application/json',
                    ...(language && { 'x-medusa-locale': language }),
                    'x-visitor-ip': `203.0.113.${lastVisitor % 250}`,
                    ...(token && { authorization: `Bearer ${token}` }),
                },
                method: 'POST',
            });
            const answer: unknown = await response.json();
            return { answer, status: response.status };
        },
        async isSignedIn(token: string) {
            const response = await shop.ask('/store/customers/me', {
                headers: { authorization: `Bearer ${token}` },
            });
            return response.status === 200;
        },
        async addPassword(email: string, customerId: string, password: string) {
            const { authIdentity } = await auth.register('emailpass', {
                body: { email, password },
            });
            await auth.updateAuthIdentities({
                app_metadata: { customer_id: customerId },
                id: authIdentity?.id ?? '',
            });
        },
        addGoogle(
            email: string,
            number: string,
            customerId?: string,
            isWithoutAddress = false,
        ) {
            return auth.createAuthIdentities({
                app_metadata: customerId ? { customer_id: customerId } : {},
                provider_identities: [
                    {
                        entity_id: number,
                        provider: 'google',
                        user_metadata: isWithoutAddress
                            ? {}
                            : { email, given_name: 'Noor' },
                    },
                ],
            });
        },
        async makeAccount(email: string, isConfirmed = true) {
            const { id } = await customers.createCustomers({
                email,
                first_name: 'Noor',
                has_account: true,
            });
            await people.changeProfile(id, {
                confirmed_email: isConfirmed ? email : null,
            });
            return id;
        },
        async profileOf(customerId: string) {
            const [profile] = await people.listCustomerProfiles({
                customer_id: customerId,
            });
            return profile;
        },
        async providersOf(customerId: string) {
            const identities = await auth.listAuthIdentities(
                { app_metadata: { customer_id: customerId } },
                { relations: ['provider_identities'] },
            );
            return identities
                .flatMap(({ provider_identities }) =>
                    (provider_identities ?? []).map(
                        ({ entity_id, provider }) => `${provider}:${entity_id}`,
                    ),
                )
                .toSorted();
        },
        async kindsAbout(customerId: string) {
            const messages = await system.listMessages({
                subject: `customer:${customerId}`,
            });
            return [...new Set(messages.map(({ kind }) => kind))].toSorted();
        },
        accountsWith: (email: string) =>
            customers.listCustomers({ email, has_account: true }),
        auth,
        customers,
        people,
    };
}
