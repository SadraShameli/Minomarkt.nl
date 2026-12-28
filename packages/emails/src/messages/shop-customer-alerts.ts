import {
    defineAlertMail,
    toCustomer,
    toOrder,
} from '@minomarkt/emails/layout/alert-mail';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { POINTS_BOOKING_NAMES } from '@minomarkt/emails/lib/names';
import { always } from '@minomarkt/emails/lib/useful';
import { momentText } from '@minomarkt/shared/format';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, PrivacyKind } from '@minomarkt/shared/values/people';

export const shopAccountNew = defineAlertMail({
    kind: MessageKind.ShopAccountNew,
    label: 'Nieuw account',
    values: ALERT_VALUES[AlertKind.AccountNew],
    content: ({ customerId, email, name, registeredAt }, shop) => ({
        button: toCustomer(customerId, shop),
        facts: [
            ...(name === '' ? [] : [{ label: 'Naam', value: name }]),
            { label: 'E-mail', value: email },
            { label: 'Geregistreerd', value: momentText(registeredAt) },
        ],
        paragraphs: [],
        subject: `Nieuw account: ${fromPerson(name || email)}`,
        title: 'Nieuw account aangemaakt',
    }),
    isStillUseful: always,
});

export const shopPasswordChanged = defineAlertMail({
    kind: MessageKind.ShopPasswordChanged,
    label: 'Wachtwoord gewijzigd',
    values: ALERT_VALUES[AlertKind.PasswordChanged],
    content: ({ account, accountId, changedAt, email, name }, shop) => ({
        button:
            account === ActorKind.Customer
                ? toCustomer(accountId, shop)
                : {
                      href: inDashboard(DashboardPage.Staff, shop),
                      text: 'Medewerkers bekijken',
                  },
        facts: [
            ...(name === '' ? [] : [{ label: 'Naam', value: name }]),
            { label: 'E-mail', value: email },
            { label: 'Gewijzigd op', value: momentText(changedAt) },
        ],
        paragraphs: [
            `${fromPerson(name || email)} heeft via een link een nieuw wachtwoord ingesteld.`,
        ],
        title:
            account === ActorKind.Customer
                ? 'Wachtwoord van een klant gewijzigd'
                : 'Wachtwoord van een medewerker gewijzigd',
    }),
    isStillUseful: always,
});

export const shopStaffEmailChanged = defineAlertMail({
    kind: MessageKind.ShopStaffEmailChanged,
    label: 'Inlogadres van een medewerker gewijzigd',
    values: ALERT_VALUES[AlertKind.StaffEmailChanged],
    content: ({ name, newEmail, oldEmail }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Staff, shop),
            text: 'Medewerkers bekijken',
        },
        facts: [
            { label: 'Naam', value: name },
            { label: 'Oude e-mailadres', value: oldEmail },
            { label: 'Nieuwe e-mailadres', value: newEmail },
        ],
        paragraphs: [
            `${name} logt vanaf nu in met een ander e-mailadres.`,
            'Klopt dit niet? Zet deze medewerker dan uit, dan kan niemand met dit account inloggen.',
        ],
        title: 'Inlogadres van een medewerker gewijzigd',
    }),
    isStillUseful: always,
});

export const shopEmailByHand = defineAlertMail({
    kind: MessageKind.ShopEmailByHand,
    label: 'E-mailadres handmatig terugzetten',
    values: ALERT_VALUES[AlertKind.EmailByHand],
    content: ({ customerId, name, oldEmail }, shop) => ({
        button: toCustomer(customerId, shop),
        facts: [
            ...(name === '' ? [] : [{ label: 'Klant', value: name }]),
            { label: 'Oude e-mailadres', value: oldEmail },
        ],
        paragraphs: [
            'Een klant klikte op ‘Dit was ik niet’, maar het oude e-mailadres kon niet worden teruggezet. Doe dit zelf bij de klant.',
        ],
        subject: 'E-mailadres van een klant handmatig terugzetten',
        title: 'E-mailadres handmatig terugzetten',
    }),
    isStillUseful: always,
});

export const shopPrivacyRequest = defineAlertMail({
    kind: MessageKind.ShopPrivacyRequest,
    label: 'Gegevensverzoek bevestigd',
    values: ALERT_VALUES[AlertKind.PrivacyRequest],
    content: ({ confirmedAt, request }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.PersonalData, shop),
            text: 'Verzoek bekijken',
        },
        facts: [
            {
                label: 'Verzoek',
                value:
                    request === PrivacyKind.Copy
                        ? 'Kopie van de gegevens'
                        : 'Gegevens wissen',
            },
            { label: 'Bevestigd op', value: momentText(confirmedAt) },
        ],
        paragraphs: [
            'Een klant heeft een verzoek over persoonsgegevens bevestigd.',
        ],
        title: 'Gegevensverzoek bevestigd',
    }),
    isStillUseful: always,
});

export const shopOptOutFailed = defineAlertMail({
    kind: MessageKind.ShopOptOutFailed,
    label: 'Nieuwsbrief-afmelding verwerken',
    values: ALERT_VALUES[AlertKind.OptOutFailed],
    content: ({ customerId, email, isGivenUp }, shop) => ({
        button: {
            href: customerId
                ? inDashboard(DashboardPage.Customers, shop, customerId)
                : inDashboard(DashboardPage.PersonalData, shop),
            text: 'Klant bekijken',
        },
        paragraphs: [
            isGivenUp
                ? `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit niet over. De winkel probeert het niet meer. Haal het adres daar zelf van de lijst.`
                : `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit na 1 dag nog niet over. De winkel blijft het proberen tot 7 dagen na de afmelding. Kijk of Brevo goed is gekoppeld.`,
        ],
        ...(isGivenUp && {
            subject: 'Nieuwsbrief-afmelding handmatig verwerken bij Brevo',
        }),
        title: isGivenUp
            ? 'Nieuwsbrief-afmelding handmatig verwerken'
            : 'Nieuwsbrief-afmelding wacht op Brevo',
    }),
    isStillUseful: always,
});

export const shopReviewNew = defineAlertMail({
    kind: MessageKind.ShopReviewNew,
    label: 'Nieuwe beoordeling',
    values: ALERT_VALUES[AlertKind.ReviewNew],
    content: ({ dish, name, realBuyer, stars, text }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Reviews, shop),
            text: 'Beoordeling bekijken',
        },
        dish,
        facts: [
            { label: 'Beoordeling', value: `${stars} van 5 sterren` },
            { label: 'Naam', value: name },
            { label: 'Echte koper', value: realBuyer ? 'Ja' : 'Nee' },
        ],
        paragraphs: ['Er wacht een nieuwe beoordeling op je goedkeuring.'],
        quote: text,
        title: `Nieuwe beoordeling: ${dish.name}`,
    }),
    isStillUseful: always,
});

export const shopPointsFailed = defineAlertMail({
    kind: MessageKind.ShopPointsFailed,
    label: 'Mino Punten-boeking mislukt',
    values: ALERT_VALUES[AlertKind.PointsFailed],
    content: (values, shop) => ({
        facts: [
            {
                label: 'Boeking',
                value: POINTS_BOOKING_NAMES[values.booking],
            },
        ],
        ...('number' in values
            ? {
                  button: toOrder(
                      values.orderId,
                      shop,
                      'Bestelling en puntensaldo controleren',
                  ),
                  paragraphs: [
                      `De punten van bestelling #${values.number} konden niet worden geboekt. Controleer de bestelling en het puntensaldo.`,
                  ],
                  subject: `Mino Punten-boeking mislukt: bestelling #${values.number}`,
                  title: 'Mino Punten-boeking mislukt',
              }
            : {
                  button: toCustomer(
                      values.customerId,
                      shop,
                      'Puntensaldo van de klant controleren',
                  ),
                  paragraphs: [
                      'De punten van een klant konden niet worden geboekt. Controleer het puntensaldo.',
                  ],
                  title: 'Mino Punten-boeking mislukt bij een klant',
              }),
    }),
    isStillUseful: always,
});

export const shopPointsSkipped = defineAlertMail({
    kind: MessageKind.ShopPointsSkipped,
    label: 'Mino Punten-boeking overgeslagen',
    values: ALERT_VALUES[AlertKind.PointsSkipped],
    content: ({ booking, number, orderId }, shop) => ({
        button: toOrder(orderId, shop, 'Bestelling en puntensaldo controleren'),
        facts: [{ label: 'Boeking', value: POINTS_BOOKING_NAMES[booking] }],
        paragraphs: [
            `De punten van bestelling #${number} konden niet worden geboekt. Controleer de bestelling en het puntensaldo.`,
        ],
        subject: `Mino Punten-boeking overgeslagen: bestelling #${number}`,
        title: 'Mino Punten-boeking overgeslagen',
    }),
    isStillUseful: always,
});

export const shopPointsShort = defineAlertMail({
    kind: MessageKind.ShopPointsShort,
    label: 'Mino Punten-saldo onvoldoende',
    values: ALERT_VALUES[AlertKind.PointsShort],
    content: ({ available, needed, number, orderId }, shop) => ({
        button: toOrder(orderId, shop, 'Bestelling en puntensaldo controleren'),
        facts: [
            {
                label: 'Details',
                value: `nodig ${needed} punten, beschikbaar ${available} punten`,
            },
        ],
        paragraphs: [
            `De klant van bestelling #${number} heeft te weinig punten.`,
        ],
        subject: `Mino Punten-saldo onvoldoende: bestelling #${number}`,
        title: 'Mino Punten-saldo onvoldoende',
    }),
    isStillUseful: always,
});

export const shopPointsNegative = defineAlertMail({
    kind: MessageKind.ShopPointsNegative,
    label: 'Negatief Mino Punten-saldo',
    values: ALERT_VALUES[AlertKind.PointsNegative],
    content: ({ balance, customerId, name, orderNumber }, shop) => ({
        button: toCustomer(customerId, shop),
        facts: [
            { label: 'Klant', value: name },
            { label: 'Saldo', value: `${balance} punten` },
            ...(orderNumber
                ? [{ label: 'Bestelling', value: `#${orderNumber}` }]
                : []),
        ],
        paragraphs: ['Een klant heeft een saldo onder nul.'],
        subject: orderNumber
            ? `Negatief Mino Punten-saldo: bestelling #${orderNumber}`
            : 'Negatief Mino Punten-saldo',
        title: 'Negatief Mino Punten-saldo',
    }),
    isStillUseful: always,
});
