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
import {
    DashboardPage,
    inDashboard,
    LinkAddress,
    onSite,
} from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { momentText } from '../../lib/dutch.ts';
import { always } from '../../lib/useful.ts';
import type { MailRequest } from '../../lib/values.ts';

function formContent(
    request: MailRequest,
    shop: ShopDetails,
    doubtful: boolean,
): AlertContent {
    const { answers, form, id, page, phone, sentAt } = request;
    const name = RequestForms[form].title;
    const title = doubtful
        ? `Te controleren: ${name}`
        : `Nieuw formulier: ${name}`;
    const isOwnPage = LinkAddress.safeParse(page).success;
    const review = [
        'We konden niet automatisch controleren of deze inzending echt is.',
        ...(form === FormKind.Contact
            ? ['De afzender kreeg geen bevestiging per e-mail.']
            : []),
        'Is de inzending echt? Kies dan Terug naar inbox. Anders kies je Spam.',
    ].join(' ');

    return {
        button: {
            href: inDashboard(DashboardPage.Requests, shop, id),
            text: 'Bekijk inzending in het dashboard',
        },
        facts: answers.filter(({ value }) => value !== phone),
        hasColons: false,
        opening: [
            ...(phone
                ? [{ href: `tel:${phone}`, label: 'Telefoon', value: phone }]
                : []),
            { isStrong: true, label: 'Formulier', value: name },
            { label: 'Ingestuurd', value: momentText(sentAt) },
            {
                href: isOwnPage ? onSite(page, shop) : undefined,
                label: 'Pagina',
                value: isOwnPage
                    ? `${new URL(shop.siteUrl).host}${page.replace(/\/$/, '')}`
                    : page,
            },
        ],
        paragraphs: doubtful ? [review] : [],
        subject: title,
        title,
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
