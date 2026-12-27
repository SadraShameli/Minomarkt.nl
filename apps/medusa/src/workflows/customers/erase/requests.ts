import type { MedusaContainer } from '@medusajs/framework/types';

import { eraseSignups } from '~/workflows/newsletter/end-signups';
import {
    eraseRequestsOfPerson,
    findRequestsOfPerson,
    type RequestPerson,
} from '~/workflows/requests/person-requests';

import { keysOf } from './people.ts';
import {
    done,
    lines,
    momentText,
    part,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

const FORM_NAMES = {
    catering: 'Catering',
    contact: 'Contact',
    newsletter: 'Nieuwsbrief',
} as const;

function contactsOf({ emails, phones }: PersonData): RequestPerson[] {
    return [
        ...emails.map((email) => ({ email })),
        ...phones.map((phone) => ({ phone })),
    ];
}

async function findAll(scope: MedusaContainer, person: PersonData) {
    const found = await Promise.all(
        contactsOf(person).map((contact) =>
            findRequestsOfPerson(scope, contact),
        ),
    );
    return [...new Map(found.flat().map((one) => [one.id, one])).values()];
}

export const requests: PersonSource = {
    erase: async (scope, person) => {
        let erased = 0;
        for (const contact of contactsOf(person)) {
            erased += await eraseRequestsOfPerson(scope, contact);
        }
        for (const emailKey of keysOf(person).emailKeys) {
            await eraseSignups(scope, { email_key: emailKey });
        }
        return done(erased);
    },
    export: async (scope, person) =>
        part(
            'Aanvragen en berichten aan ons',
            (await findAll(scope, person)).map((request) => ({
                lines: [
                    ...lines({
                        Verstuurd: momentText(request.sentAt),
                        Naam: request.name,
                        'E-mailadres': request.email,
                        Telefoonnummer: request.phone,
                    }),
                    ...request.answers,
                ],
                title: FORM_NAMES[request.form],
            })),
        ),
    name: PersonSourceName.Requests,
    tables: ['form_request', 'form_request_event', 'newsletter_signup'],
};
