import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';

import { defineOutsideCopy } from '../lib/outside-copy.ts';
import {
    alertAboutOptOut,
    sendOptOut,
} from '../workflows/newsletter/send-opt-out.ts';

const OPT_OUT = 'opt-out:';

export function optOutSubject(customerId: string): string {
    return `${OPT_OUT}${customerId}`;
}

function customerOf(subject: string): string {
    if (!subject.startsWith(OPT_OUT)) {
        throw new Error(`Brevo has no work called ${subject}`);
    }
    return subject.slice(OPT_OUT.length);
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
    send: (scope, subject) => sendOptOut(scope, customerOf(subject)),
    whenClosed: (scope, subject) =>
        alertAboutOptOut(scope, customerOf(subject)),
});
