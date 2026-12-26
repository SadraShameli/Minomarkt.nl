import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';

import { defineOutsideCopy } from '../lib/outside-copy.ts';
import {
    alertAboutOptOut,
    type OptOut,
    sendOptOut,
} from '../workflows/newsletter/send-opt-out.ts';

const OPT_OUT = 'opt-out:';

export function optOutSubject({ customerId, signupId }: OptOut): string {
    return `${OPT_OUT}${customerId}:${signupId}`;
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

export default defineOutsideCopy({
    service: OutsideCopyService.Brevo,
    waits: [
        { minutes: 5 },
        { minutes: 10 },
        { minutes: 20 },
        { minutes: 40 },
        { hours: 1 },
    ],
    maximumAge: { days: 7 },
    send: (scope, subject) => sendOptOut(scope, optOutOf(subject)),
    whenClosed: (scope, subject) =>
        alertAboutOptOut(scope, optOutOf(subject)),
});
