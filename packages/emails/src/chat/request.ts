import { momentText } from '@minomarkt/shared/format';
import { RequestForms } from '@minomarkt/shared/request-forms';
import { AlertKind, ChatTopic } from '@minomarkt/shared/values/message-kinds';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';

import { DashboardPage } from '../lib/addresses.ts';
import { fromPerson } from '../lib/dutch.ts';
import type { MailRequest } from '../lib/values.ts';
import { defineAlert, toPage, toRequest } from './alert.ts';
import { bold, italic, type Line } from './markup.ts';
import { Sign } from './texts.ts';

const LONGEST_ANSWER = 700;
const HALF_SIGN = /[\uD800-\uDBFF]$/;

type Answer = MailRequest['answers'][number];

function whyDoubtful({ box, form }: MailRequest): string[] {
    if (box !== RequestBox.Doubtful) {
        return [];
    }
    return [
        [
            'We konden niet automatisch controleren of deze inzending echt is.',
            ...(form === FormKind.Contact
                ? ['De afzender kreeg geen bevestiging per e-mail.']
                : []),
            'Is de inzending echt? Kies dan Terug naar inbox. Anders kies je Spam.',
        ].join(' '),
    ];
}

export function answerLines({ label, value }: Answer): Line[] {
    const name = bold(`${label}: `);
    if (value.length <= LONGEST_ANSWER) {
        return [[name, fromPerson(value)]];
    }
    const start = value.slice(0, LONGEST_ANSWER).replace(HALF_SIGN, '');
    return [
        [name, fromPerson(`${start.trimEnd()}…`)],
        [italic('Lees het volledige antwoord in het dashboard.')],
    ];
}

export const requestNew = defineAlert(AlertKind.RequestNew, {
    isPersonal: true,
    isSilent: true,
    label: 'Nieuwe inzending',
    tell: ({ request }) => {
        const { answers, box, form, id, phone, sentAt } = request;
        const { title } = RequestForms[form];
        const isDoubtful = box === RequestBox.Doubtful;
        return {
            links: [toRequest(id), toPage(DashboardPage.Requests, id)],
            paragraphs: [
                ...whyDoubtful(request),
                ...(phone === null
                    ? []
                    : [[`${Sign.Phone} `, bold(phone)] as const]),
                `Ingediend op ${momentText(sentAt)}`,
                ...answers
                    .filter(({ value }) => value !== phone)
                    .flatMap(answerLines),
            ],
            sign: isDoubtful ? Sign.Warning : Sign.Form,
            title: isDoubtful
                ? `Te controleren: ${title}`
                : `Nieuwe inzending: ${title}`,
        };
    },
    topic: ChatTopic.Forms,
});
