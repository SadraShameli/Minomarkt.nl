import { RequestForms } from '@minomarkt/shared/shapes/requests';
import { AlertKind, ChatTopic } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, PrivacyKind } from '@minomarkt/shared/values/people';
import { RequestBox } from '@minomarkt/shared/values/requests';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { ChatAudience, type ChatMessage } from '../define.ts';
import { DashboardPage } from '../lib/addresses.ts';
import {
    dueText,
    messageFailedText,
    setupText,
    technicalText,
    telegramText,
} from '../lib/alert-texts.ts';
import { momentText } from '../lib/dutch.ts';
import {
    PAY_METHOD_NAMES,
    POINTS_BOOKING_NAMES,
    SMS_FAULT_TEXTS,
} from '../lib/names.ts';
import { IN_THE_KITCHEN, untilExpired, whileOrderIs } from '../lib/useful.ts';
import {
    defineAlert,
    toCustomer,
    toOrder,
    toPage,
    toSettings,
} from './alert.ts';
import { bold } from './markup.ts';
import { ButtonText } from './texts.ts';

function pointsText(number: string, booking: string): string[] {
    return [
        `Bestelling #${number}: ${booking.toLowerCase()} is niet gelukt.`,
        'Controleer de bestelling en het puntensaldo.',
    ];
}

export const generalAlerts: readonly ChatMessage[] = [
    defineAlert(AlertKind.OrderNew, {
        label: 'Nieuwe bestelling',
        tell: ({ order }) => ({
            links: [toOrder(order.number)],
            paragraphs: ['Er is een nieuwe bestelling binnen.'],
            title: `Nieuwe bestelling #${order.number}`,
        }),
        topic: ChatTopic.Orders,
    }),
    defineAlert(AlertKind.OrderCancelled, {
        label: 'Bestelling geannuleerd',
        tell: ({ order }) => ({
            links: [toOrder(order.number)],
            paragraphs: ['Deze bestelling hoef je niet te maken.'],
            title: `Bestelling #${order.number} geannuleerd`,
        }),
        topic: ChatTopic.Orders,
    }),
    defineAlert(AlertKind.OrderDue, {
        isStillUseful: whileOrderIs(
            OrderState.Received,
            OrderState.Preparing,
        ),
        label: 'Bestelling binnen een uur klaarmaken',
        tell: (values) => ({
            ...dueText(values),
            links: [toOrder(values.number)],
        }),
        topic: ChatTopic.Orders,
    }),
    defineAlert(AlertKind.OrderOverdue, {
        isStillUseful: whileOrderIs(...IN_THE_KITCHEN),
        label: 'Bestelling over de afhaaltijd',
        tell: (values) => ({
            ...dueText(values),
            links: [toOrder(values.number)],
        }),
    }),
    defineAlert(AlertKind.StockLow, {
        isSilent: true,
        label: 'Gerecht bijna op',
        tell: ({ dish, left }) => ({
            links: [toDish(dish.id)],
            paragraphs: [
                `Voorraad: ${left}. Zet het product op tijd ook uit op Thuisbezorgd.`,
            ],
            title: `${dish.name} is bijna op`,
        }),
    }),
    defineAlert(AlertKind.StockOut, {
        label: 'Gerecht uitverkocht',
        tell: ({ dish }) => ({
            links: [toDish(dish.id)],
            paragraphs: [
                'Voorraad: 0. Zet het product ook uit op Thuisbezorgd.',
            ],
            title: `${dish.name} is uitverkocht op de website`,
        }),
    }),
    defineAlert(AlertKind.StockBelow, {
        label: 'Meer besteld dan er is',
        tell: ({ dish, number, orderId, short }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `Er zijn er ${short} te weinig voor bestelling #${number}.`,
                'Bel de klant als het niet meer lukt.',
            ],
            title: `Te weinig voorraad: ${dish.name}`,
        }),
    }),
    defineAlert(AlertKind.PointsFailed, {
        label: 'Puntenboeking mislukt',
        tell: ({ booking, number, orderId }) => ({
            links: [toOrder(number)],
            paragraphs: pointsText(number, POINTS_BOOKING_NAMES[booking]),
            title: 'Mino Punten-boeking mislukt',
        }),
    }),
    defineAlert(AlertKind.PointsSkipped, {
        label: 'Puntenboeking overgeslagen',
        tell: ({ booking, number, orderId }) => ({
            links: [toOrder(number)],
            paragraphs: [
                'Het saldo werd op dat moment door iets anders bijgewerkt.',
                ...pointsText(number, POINTS_BOOKING_NAMES[booking]),
            ],
            title: 'Mino Punten-boeking overgeslagen',
        }),
    }),
    defineAlert(AlertKind.PointsShort, {
        label: 'Te weinig punten',
        tell: ({ available, needed, number, orderId }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `Bestelling #${number}: nodig ${needed} punten, beschikbaar ${available} punten.`,
                'Controleer de bestelling en het puntensaldo.',
            ],
            title: 'Mino Punten-saldo onvoldoende',
        }),
    }),
    defineAlert(AlertKind.PointsNegative, {
        isPersonal: true,
        label: 'Puntensaldo onder nul',
        tell: ({ balance, customerId, name, orderNumber }) => ({
            links: [toCustomer(customerId)],
            paragraphs: [
                `${name} staat op ${balance} punten${
                    orderNumber === null
                        ? ''
                        : ` na bestelling #${orderNumber}`
                }.`,
                'Controleer de geschiedenis en corrigeer het saldo zo nodig.',
            ],
            title: 'Negatief Mino Punten-saldo',
        }),
    }),
    defineAlert(AlertKind.WelcomeTwice, {
        label: 'Welkomstkorting een tweede keer gebruikt',
        tell: ({ earlierNumber, number, orderId }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `Deze klant heeft ook betaald voor bestelling #${earlierNumber}.`,
                'Er is niets geannuleerd. Beslis zelf of je de korting laat staan.',
            ],
            title: `Welkomstkorting op een extra bestelling: #${number}`,
        }),
    }),
    defineAlert(AlertKind.RequestNew, {
        isPersonal: true,
        isSilent: true,
        label: 'Nieuwe inzending',
        tell: ({ request: { answers, box, form, id, phone, sentAt } }) => ({
            link: {
                page: DashboardPage.Requests,
                part: id,
                text: LinkText.Request,
            },
            paragraphs: [
                ...(box === RequestBox.Doubtful
                    ? [
                          'Let op: deze inzending is twijfelachtig. Controleer hem voordat je antwoordt.',
                      ]
                    : []),
                momentText(sentAt),
                ...(phone === null ? [] : [`Telefoon: ${phone}`]),
                ...answers.map(({ label, value }) => [
                    bold(`${label}: `),
                    value,
                ]),
            ],
            title: `Nieuwe inzending: ${RequestForms[form].title}`,
        }),
        topic: ChatTopic.Forms,
    }),
    defineAlert(AlertKind.ReviewNew, {
        isPersonal: true,
        isSilent: true,
        label: 'Nieuwe beoordeling',
        tell: ({ dish, name, realBuyer, stars, text }) => ({
            link: { page: DashboardPage.Reviews, text: LinkText.Reviews },
            paragraphs: [
                `${stars} van 5 sterren van ${name}, ${
                    realBuyer ? 'een echte koper' : 'niet als koper herkend'
                }.`,
                ...(text === '' ? [] : [text]),
                'Keur de beoordeling goed of af.',
            ],
            title: `Nieuwe beoordeling: ${dish.name}`,
        }),
    }),
    defineAlert(AlertKind.AccountNew, {
        isPersonal: true,
        isSilent: true,
        label: 'Nieuw account',
        tell: ({ customerId, name, registeredAt }) => ({
            links: [toCustomer(customerId)],
            paragraphs: [
                `${name} heeft op ${momentText(registeredAt)} een account gemaakt.`,
            ],
            title: 'Nieuw account',
        }),
    }),
    defineAlert(AlertKind.PasswordChanged, {
        label: 'Wachtwoord gewijzigd',
        tell: ({ account, accountId, changedAt }) => ({
            links: [
                account === ActorKind.Customer
                    ? toCustomer(accountId)
                    : toPage(DashboardPage.Staff),
            ],
            paragraphs: [
                `Dat gebeurde via een link op ${momentText(changedAt)}.`,
                'Herken je dit niet? Neem dan contact op met deze persoon.',
            ],
            title:
                account === ActorKind.Customer
                    ? 'Wachtwoord van een klant gewijzigd'
                    : 'Wachtwoord van een medewerker gewijzigd',
        }),
    }),
    defineAlert(AlertKind.EmailByHand, {
        isPersonal: true,
        label: 'E-mailadres met de hand terugzetten',
        tell: ({ customerId, name }) => ({
            links: [toCustomer(customerId)],
            paragraphs: [
                `${name} klikte op ‘Dit was ik niet’, maar het oude e-mailadres kon niet worden teruggezet.`,
                'Corrigeer het adres zelf bij de klant.',
            ],
            title: 'E-mailadres met de hand terugzetten',
        }),
    }),
    defineAlert(AlertKind.PrivacyRequest, {
        label: 'Gegevensverzoek bevestigd',
        tell: ({ confirmedAt, request }) => ({
            links: [toPage(DashboardPage.PersonalData)],
            paragraphs: [
                `${
                    request === PrivacyKind.Copy
                        ? 'Iemand vroeg een kopie van de gegevens'
                        : 'Iemand vroeg om gegevens te wissen'
                } en bevestigde dat op ${momentText(confirmedAt)}.`,
                'Het verzoek wordt vanzelf uitgevoerd. Je kunt het volgen in het dashboard.',
            ],
            title: 'Gegevensverzoek bevestigd',
        }),
    }),
    defineAlert(AlertKind.Withdrawal, {
        label: 'Herroeping aangevraagd',
        tell: ({ askedAt, number, orderId, periodOver }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `Op ${momentText(askedAt)} vroeg de klant om deze bestelling te herroepen.`,
                ...(periodOver ? ['Let op: de bedenktijd is voorbij.'] : []),
                'Bekijk het verzoek en antwoord de klant.',
            ],
            title: `Herroeping van bestelling #${number} aangevraagd`,
        }),
    }),
    defineAlert(AlertKind.OptOutFailed, {
        isPersonal: true,
        label: 'Afmelding niet verwerkt bij Brevo',
        tell: ({ customerId, email }) => ({
            links: [toCustomer(customerId)],
            paragraphs: [
                `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit niet over.`,
                'Haal het adres daar zelf van de lijst.',
            ],
            title: 'Nieuwsbrief-afmelding met de hand verwerken',
        }),
    }),
    defineAlert(AlertKind.SmsFailed, {
        isPersonal: true,
        label: 'Sms niet verstuurd',
        tell: ({ fault, message, number, orderId, phone }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `De sms ‘${message}’ is niet aangekomen. ${SMS_FAULT_TEXTS[fault]}`,
                ...(phone === '' ? [] : [`Telefoon: ${phone}`]),
            ],
            title: `Bel de klant van bestelling #${number}`,
        }),
    }),
    defineAlert(AlertKind.MessageFailed, {
        label: 'Bericht blijft mislukken',
        tell: (values) => ({
            ...messageFailedText(values),
            links: [toPage(DashboardPage.Status)],
        }),
    }),
    defineAlert(AlertKind.BotRemoved, {
        label: 'Bot verwijderd uit een chat',
        tell: (values) => ({
            ...telegramText(values),
            links: [toSettings(SettingGroup.Telegram)],
        }),
    }),
    defineAlert(AlertKind.BotBlocked, {
        label: 'Bot geblokkeerd',
        tell: (values) => ({
            ...telegramText(values),
            links: [toSettings(SettingGroup.Telegram)],
        }),
    }),
    defineAlert(AlertKind.BotPromoted, {
        label: 'Bot is beheerder van een chat',
        tell: (values) => ({
            ...telegramText(values),
            links: [toSettings(SettingGroup.Telegram)],
        }),
    }),
    defineAlert(AlertKind.ChatRenumbered, {
        label: 'Groep heeft een nieuw nummer',
        tell: (values) => ({
            ...telegramText(values),
            links: [toSettings(SettingGroup.Telegram)],
        }),
    }),
    defineAlert(AlertKind.DishNoVat, {
        isSilent: true,
        label: 'Gerecht zonder btw-tarief',
        tell: (values) => ({
            ...setupText(values),
            links: [toPage(DashboardPage.Dishes, values.dishId)],
        }),
    }),
    defineAlert(AlertKind.PreorderNoLimit, {
        isSilent: true,
        label: 'Pre-order zonder maximum',
        tell: (values) => ({
            ...setupText(values),
            links: [toPage(DashboardPage.Dishes, values.dishId)],
        }),
    }),
    defineAlert(AlertKind.KeysUnreadable, {
        label: 'Koppeling werkt niet',
        tell: (values) => ({
            ...setupText(values),
            links: [
                toSettings(SettingGroup.Keys, ButtonText.OpenDashboard),
            ],
        }),
    }),
    defineAlert(AlertKind.MailboxConfirm, {
        isStillUseful: untilExpired,
        label: 'Nieuw adres voor meldingen bevestigen',
        tell: ({ expiresAt }) => ({
            links: [toSettings(SettingGroup.Messages)],
            paragraphs: [
                'Iemand vulde een nieuw adres in voor de meldingen van de winkel.',
                `Het geldt pas na bevestigen, en dat kan tot ${momentText(expiresAt)}. Klopt dit niet? Controleer dan de instellingen.`,
            ],
            title: 'Nieuw adres voor meldingen',
        }),
    }),
    defineAlert(AlertKind.MailboxChanged, {
        label: 'Adres voor meldingen gewijzigd',
        tell: () => ({
            links: [toSettings(SettingGroup.Messages)],
            paragraphs: [
                'Meldingen van de winkel gaan vanaf nu naar een ander adres.',
                'Klopt dit niet? Zet het dan terug bij de instellingen.',
            ],
            title: 'Adres voor meldingen gewijzigd',
        }),
    }),
    defineAlert(AlertKind.PaymentWayOn, {
        label: 'Betaalmethode ingeschakeld',
        tell: ({ way }) => ({
            links: [toSettings(SettingGroup.Ordering)],
            paragraphs: [
                'Heeft niemand van jullie dit gedaan? Log dan in en zet hem uit.',
            ],
            title: `Betaalmethode ingeschakeld: ${PAY_METHOD_NAMES[way]}`,
        }),
    }),
    defineAlert(AlertKind.ChoiceStockWrong, {
        label: 'Voorraad van een keuze klopt niet',
        tell: (values) => ({
            ...technicalText(values),
            links: [toPage(DashboardPage.Dishes, values.dishId)],
        }),
    }),
    defineAlert(AlertKind.SearchRefreshRefused, {
        label: 'Zoeklijst niet vernieuwd',
        tell: (values) => ({
            ...technicalText(values),
            links: [toPage(DashboardPage.Status)],
        }),
    }),
    defineAlert(AlertKind.GoogleFailed, {
        label: 'Google niet bijgewerkt',
        tell: (values) => ({
            ...technicalText(values),
            links: [toPage(DashboardPage.Status)],
        }),
    }),
    defineAlert(AlertKind.FiguresDiffer, {
        audience: ChatAudience.Owners,
        label: 'Cijfers kloppen niet',
        tell: (values) => ({
            ...technicalText(values),
            links: [toPage(DashboardPage.Figures)],
        }),
    }),
    defineAlert(AlertKind.EraseFailed, {
        audience: ChatAudience.Owners,
        label: 'Gegevens nog niet gewist',
        tell: (values) => ({
            ...technicalText(values),
            links: [toPage(DashboardPage.PersonalData)],
        }),
    }),
    defineAlert(AlertKind.JobFailed, {
        label: 'Taak mislukt',
        tell: (values) => ({
            ...technicalText(values),
            links: [toPage(DashboardPage.Status)],
        }),
    }),
    defineAlert(AlertKind.BackupLate, {
        label: 'Reservekopie loopt achter',
        tell: (values) => ({
            ...technicalText(values),
            links: [toPage(DashboardPage.Status)],
        }),
    }),
    defineAlert(AlertKind.RestoreCheck, {
        label: 'Betalingen zonder bestelling',
        tell: (values) => ({
            ...technicalText(values),
            links: [toPage(DashboardPage.Status)],
        }),
    }),
];
