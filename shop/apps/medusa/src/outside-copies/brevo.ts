import type { MedusaContainer } from '@medusajs/framework/types';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { subDays } from 'date-fns';

import {
    defineOutsideCopy,
    readOutsideCopy,
    type SentCopy,
} from '../lib/outside-copy.ts';
import {
    alertAboutOptOut,
    type OptOut,
    sendOptOut,
} from '../workflows/newsletter/send-opt-out.ts';
import {
    findPickupsToSend,
    updateContact,
} from '../workflows/newsletter/update-contact.ts';

const service = OutsideCopyService.Brevo;

const OPT_OUT = 'opt-out:';
const PICKUP = 'pickup:';
const MOST_DAYS = 7;

export function optOutSubject({ customerId, signupId }: OptOut): string {
    return `${OPT_OUT}${customerId}:${signupId}`;
}

export function pickupSubject(orderId: string): string {
    return `${PICKUP}${orderId}`;
}

function optOutOf(subject: string): OptOut {
    const [customerId, signupId] = subject.startsWith(OPT_OUT)
        ? subject.slice(OPT_OUT.length).split(':')
        : [];
    if (!customerId || !signupId) {
        throw new Error(`Brevo has no work called ${subject}`);
    }
    return { customerId, signupId };
}

async function alertAbout(
    scope: MedusaContainer,
    subject: string,
    isGivenUp: boolean,
): Promise<void> {
    if (!subject.startsWith(PICKUP)) {
        await alertAboutOptOut(scope, optOutOf(subject), isGivenUp);
    }
}

async function sendPickup(
    scope: MedusaContainer,
    subject: string,
): Promise<SentCopy | null> {
    const row = await readOutsideCopy(scope, { service, subject });
    if (row !== null && row.sent_at !== null) {
        return null;
    }
    const { result } = await updateContact(scope).run({
        input: { orderId: subject.slice(PICKUP.length) },
    });
    return result;
}

export default defineOutsideCopy({
    service,
    waits: [
        { minutes: 5 },
        { minutes: 10 },
        { minutes: 20 },
        { minutes: 40 },
        { hours: 1 },
    ],
    maximumAge: { days: MOST_DAYS },
    send: (scope, subject) =>
        subject.startsWith(PICKUP)
            ? sendPickup(scope, subject)
            : sendOptOut(scope, optOutOf(subject)),
    findMissing: async (_since, scope) =>
        (await findPickupsToSend(scope, subDays(new Date(), MOST_DAYS))).map(
            pickupSubject,
        ),
    late: {
        after: { days: 1 },
        tell: (scope, subject) => alertAbout(scope, subject, false),
    },
    whenClosed: (scope, subject) => alertAbout(scope, subject, true),
});
