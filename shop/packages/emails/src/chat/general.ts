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
import { PAY_METHOD_NAMES } from '../lib/names.ts';
import { IN_THE_KITCHEN, untilExpired, whileOrderIs } from '../lib/useful.ts';
import {
    defineAlert,
    toCustomer,
    toOrder,
    toPage,
    toRequest,
    toReviews,
    toSettings,
} from './alert.ts';
import { bold } from './markup.ts';
import { ButtonText } from './texts.ts';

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
    defineAlert(AlertKind.WelcomeTwice, {
        label: 'Welkomstkorting een tweede keer gebruikt',
        tell: ({ earlierNumber, number }) => ({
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
            links: [toRequest(id)],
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
            links: [toReviews()],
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
        tell: ({ askedAt, number, periodOver }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `Op ${momentText(askedAt)} vroeg de klant om deze bestelling te herroepen.`,
                ...(periodOver ? ['Let op: de bedenktijd is voorbij.'] : []),
                'Bekijk het verzoek en antwoord de klant.',
            ],
            title: `Herroeping van bestelling #${number} aangevraagd`,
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
