import { Account } from '@minomarkt/shared/shapes/account';
import { AddressesAnswer } from '@minomarkt/shared/shapes/addresses';
import type { Id } from '@minomarkt/shared/shapes/basics';

import { type Asking, askOwn } from '~/lib/query/ask-own';
import { apiRoutes } from '~/lib/routes';

export function askAccount(owner: Id, asking: Asking): Promise<Account> {
    return askOwn(owner, apiRoutes.account.details, Account, asking);
}

export function askAddresses(
    owner: Id,
    asking: Asking,
): Promise<AddressesAnswer> {
    return askOwn(owner, apiRoutes.account.addresses, AddressesAnswer, asking);
}
