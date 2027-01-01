import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { Account } from '@minomarkt/shared/shapes/account';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { textOrNull } from '~/lib/text-or-null';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { POINTS_MODULE } from '~/modules/points/index';
import type { PointsService } from '~/modules/points/service';
import { readSettings } from '~/modules/system/settings/read';

import { isConfirmed } from './email-address';
import { GOOGLE_PROVIDER } from './move-identities';
import { PASSWORD_PROVIDER, readIdentitiesOf } from './password-identity';
import { readMessageChoices } from './save-messages';
import { keepOffered, readOfferedTimes } from './save-pickup-time';

function nameToShow(
    displayName: string | null | undefined,
    firstName: string | null | undefined,
    email: string,
): string {
    const [beforeAt = ''] = email.split('@', 1);
    return textOrNull(displayName) ?? textOrNull(firstName) ?? beforeAt;
}

async function readProviders(
    scope: MedusaContainer,
    customerId: string,
): Promise<ReadonlySet<string>> {
    const identities = await readIdentitiesOf(scope, customerId);
    return new Set(
        identities.flatMap(({ provider_identities }) =>
            (provider_identities ?? []).map(({ provider }) => provider),
        ),
    );
}

async function readBalance(
    scope: MedusaContainer,
    customerId: string,
): Promise<Account['points']> {
    const { enabled } = await readSettings(SettingGroup.Points);
    if (!enabled) {
        return null;
    }
    const { balance, pending } = await scope
        .resolve<PointsService>(POINTS_MODULE)
        .readBalance(customerId);
    return { balance, pending };
}

async function readPerson(scope: MedusaContainer, customerId: string) {
    const [customer, [profile]] = await Promise.all([
        scope.resolve(Modules.CUSTOMER).retrieveCustomer(customerId),
        scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles({ customer_id: customerId }, { take: 1 }),
    ]);
    const messages = await readMessageChoices(
        scope,
        customer.email,
        profile?.newsletter_consent ?? false,
    );
    return { customer, messages, profile };
}

export async function readAccount(
    scope: MedusaContainer,
    customerId: string,
): Promise<Account> {
    const [
        {
            customer: { email, first_name, last_name, phone },
            messages,
            profile,
        },
        providers,
        points,
        pickupTimes,
    ] = await Promise.all([
        readPerson(scope, customerId),
        readProviders(scope, customerId),
        readBalance(scope, customerId),
        readOfferedTimes(),
    ]);
    return {
        customerId,
        displayName: nameToShow(profile?.display_name, first_name, email),
        email,
        emailConfirmed: isConfirmed(email, profile?.confirmed_email),
        firstName: first_name ?? '',
        googleConnected: providers.has(GOOGLE_PROVIDER),
        hasPassword: providers.has(PASSWORD_PROVIDER),
        lastName: last_name ?? '',
        messages,
        phone: phone ?? '',
        pickupTime: keepOffered(profile?.preferred_pickup_time, pickupTimes),
        pickupTimes,
        points,
    };
}
