import { RequestForms } from '@minomarkt/shared/shapes/requests';
import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';

import type { ShopDetails } from '@minomarkt/emails/define';
import {
    type AlertContent,
    defineAlertMail,
} from '@minomarkt/emails/layout/alert-mail';
import {
    DashboardPage,
    inDashboard,
    LinkAddress,
    onSite,
} from '@minomarkt/emails/lib/addresses';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { always } from '@minomarkt/emails/lib/useful';
import type { MailRequest } from '@minomarkt/emails/lib/values';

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
