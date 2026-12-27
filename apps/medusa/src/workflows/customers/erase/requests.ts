import type { MedusaContainer } from '@medusajs/framework/types';
import type { MailRequest } from '@minomarkt/emails/lib/values';
import { RequestForms } from '@minomarkt/shared/shapes/requests';

import { eraseSignups } from '~/workflows/newsletter/end-signups';
import {
    eraseRequestsOfPerson,
    findRequestsOfPerson,
    type RequestPerson,
} from '~/workflows/requests/person-requests';

import { keysOf } from './people';
import {
    done,
    lines,
    momentText,
    part,
    type ExportedLine,
    type ExportWords,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source';

const FORM_NAMES = {
    catering: 'file.titles.catering',
    contact: 'file.titles.contact',
    newsletter: 'file.titles.newsletter',
} as const;

function contactsOf({ emails, phones }: PersonData): RequestPerson[] {
    return [
        ...emails.map((email) => ({ email })),
        ...phones.map((phone) => ({ phone })),
    ];
}

function answersOf(
    { answers, form }: MailRequest,
    { t }: ExportWords,
): ExportedLine[] {
    return answers.map(({ label, value }) => {
        const field = RequestForms[form].fields.find(
            (known) => known.label === label,
        );
        return {
            label: field ? t(`file.answers.${field.name}`) : label,
            value,
        };
    });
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
    export: async (scope, person, words) =>
        part(
            words.t('file.titles.requests'),
            (await findAll(scope, person)).map((request) => ({
                lines: [
                    ...lines(words, {
                        sent: momentText(words, request.sentAt),
                        name: request.name,
                        email: request.email,
                        phone: request.phone,
                    }),
                    ...answersOf(request, words),
                ],
                title: words.t(FORM_NAMES[request.form]),
            })),
        ),
    name: PersonSourceName.Requests,
    tables: ['form_request', 'form_request_event', 'newsletter_signup'],
};
