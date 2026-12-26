import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '../../lib/problem.ts';
import { cleanAddress } from './email-address.ts';

export interface AccountContact {
    readonly customerId: string;
    readonly email: string;
    readonly firstName: string;
    readonly name: string;
}

export async function readContact(
    scope: MedusaContainer,
    customerId: string,
): Promise<AccountContact> {
    const [customer] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers({ has_account: true, id: customerId }, { take: 1 });
    if (!customer) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const { email, first_name, last_name } = customer;
    return {
        customerId,
        email: cleanAddress(email),
        firstName: first_name ?? '',
        name: [first_name, last_name].filter(Boolean).join(' '),
    };
}

export async function readContactOfLink(
    scope: MedusaContainer,
    {
        subject,
        target,
    }: { readonly subject: string | null; readonly target: string | null },
): Promise<AccountContact> {
    const contact = await readContact(
        scope,
        subject ?? throwProblem(ProblemCode.LinkUnknown, {}),
    );
    return contact.email === cleanAddress(target)
        ? contact
        : throwProblem(ProblemCode.LinkUnknown, {});
}
