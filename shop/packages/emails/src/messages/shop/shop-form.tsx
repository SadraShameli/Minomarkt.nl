import { RequestForms } from '@minomarkt/shared/shapes/requests';
import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';

import type { ShopDetails } from '../../define.ts';
import {
    type AlertContent,
    defineAlertMail,
} from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { momentText } from '../../lib/dutch.ts';
import { always } from '../../lib/useful.ts';
import type { MailRequest } from '../../lib/values.ts';

function formContent(
    request: MailRequest,
    shop: ShopDetails,
    doubtful: boolean,
): AlertContent {
    const title = RequestForms[request.form].title;

    return {
        button: {
            href: inDashboard(DashboardPage.Requests, shop, request.id),
            text: 'Aanvraag bekijken',
        },
        facts: [
            ...(request.phone
                ? [
                      {
                          label: 'Telefoon',
                          value: request.phone,
                          href: `tel:${request.phone}`,
                      },
                  ]
                : []),
            { label: 'Formulier', value: title },
            { label: 'Ingestuurd', value: momentText(request.sentAt) },
            { label: 'Pagina', value: request.page },
            ...request.answers,
        ],
        paragraphs: doubtful
            ? [
                  'We konden niet automatisch controleren of deze inzending echt is.',
                  ...(request.form === FormKind.Contact
                      ? ['De afzender kreeg geen bevestiging per e-mail.']
                      : []),
                  'Is de inzending echt? Kies dan Terug naar inbox. Anders kies je Spam.',
              ]
            : [],
        title: doubtful
            ? `Controleer deze inzending: ${title}`
            : `Nieuw formulier: ${title}`,
    };
}

export const shopFormNew = defineAlertMail({
    kind: MessageKind.ShopFormNew,
    label: 'Nieuwe aanvraag',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.RequestNew],
    content: ({ request }, shop) => formContent(request, shop, false),
    isStillUseful: always,
});

export const shopFormDoubtful = defineAlertMail({
    kind: MessageKind.ShopFormDoubtful,
    label: 'Twijfelachtige aanvraag',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.RequestNew],
    content: ({ request }, shop) => formContent(request, shop, true),
    isStillUseful: always,
});

export const shopFormNewsletter = defineAlertMail({
    kind: MessageKind.ShopFormNewsletter,
    label: 'Aanmelding voor de nieuwsbrief',
    startsOn: false,
    values: ALERT_VALUES[AlertKind.RequestNew],
    content: ({ request }, shop) => formContent(request, shop, 
        request.box === RequestBox.Doubtful,
    ),
    isStillUseful: always,
});
