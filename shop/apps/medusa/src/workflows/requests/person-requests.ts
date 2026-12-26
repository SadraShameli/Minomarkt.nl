import type { MedusaContainer } from '@medusajs/framework/types';
import type { MailRequest } from '@minomarkt/emails/lib/values';
import { cleanPhone } from '@minomarkt/shared/phone';
import { FormKind } from '@minomarkt/shared/values/requests';

import { SmallLock } from '../../lib/locks.ts';
import { REQUESTS_MODULE } from '../../modules/requests/index.ts';
import type { RequestsService } from '../../modules/requests/service.ts';
import { eraseSignups, forgetSignups } from '../newsletter/end-signups.ts';
import { showRequest } from './show-request.ts';

export interface RequestPerson {
    readonly email?: string | null;
    readonly phone?: string | null;
}

export async function findRequestsOfPerson(
    scope: MedusaContainer,
    { email, phone }: RequestPerson,
): Promise<MailRequest[]> {
    const address = email?.trim().toLowerCase();
    const number = phone ? cleanPhone(phone) : null;
    const contacts = [
        ...(address ? [{ email: address }] : []),
        ...(number === null ? [] : [{ phone: number }]),
    ];
    if (contacts.length === 0) {
        return [];
    }
    const requests = await scope
        .resolve<RequestsService>(REQUESTS_MODULE)
        .listFormRequests(
            { $or: contacts },
            { order: { created_at: 'ASC' } },
        );
    return requests.map(showRequest);
}

export async function eraseRequestsOfPerson(
    scope: MedusaContainer,
    person: RequestPerson,
): Promise<number> {
    const requests = scope.resolve<RequestsService>(REQUESTS_MODULE);
    const found = await findRequestsOfPerson(scope, person);
    for (const { form, id } of found) {
        const isSignup = form === FormKind.Newsletter;
        if (isSignup) {
            await forgetSignups(scope, { request_id: id });
        }
        await requests.underLock(SmallLock.request(id), (context) =>
            requests.deleteFormRequests([id], context),
        );
        if (isSignup) {
            await eraseSignups(scope, { request_id: id });
        }
    }
    return found.length;
}
