import { momentText } from '@minomarkt/shared/format';
import { AlertKind, ChatTopic } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, PrivacyKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { ChatAudience, type ChatMessage } from '../define.ts';
import { DashboardPage } from '../lib/addresses.ts';
import {
    messageFailedText,
    settingsOfService,
    setupText,
    technicalText,
    telegramText,
    type TelegramValues,
} from '../lib/alert-texts.ts';
import { fromPerson } from '../lib/dutch.ts';
import { PAY_METHOD_NAMES } from '../lib/names.ts';
import { untilExpired } from '../lib/useful.ts';
import {
    defineAlert,
    toCustomer,
    type Told,
    toOrder,
    toPage,
    toReviews,
    toSettings,
} from './alert.ts';
import { ButtonText, Sign } from './texts.ts';

function tellBot(values: TelegramValues): Told {
    return {
        ...telegramText(values),
        links: [toSettings(SettingGroup.Telegram)],
    };
}

export const generalAlerts: readonly ChatMessage[] = [
    defineAlert(AlertKind.ReviewNew, {
        isPersonal: true,
        isSilent: true,
        label: 'Nieuwe beoordeling',
        tell: ({ dish, name, realBuyer, stars, text }) => ({
            links: [toReviews()],
            paragraphs: [
                `${stars} van 5 sterren van ${fromPerson(name) || 'een bezoeker'}, ${
                    realBuyer ? 'een echte koper' : 'niet als koper herkend'
                }.`,
                ...(text === '' ? [] : [fromPerson(text)]),
                'Keur de beoordeling goed of af.',
            ],
            sign: Sign.Review,
            title: `Nieuwe beoordeling: ${dish.name}`,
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
        tell: tellBot,
    }),
    defineAlert(AlertKind.BotBlocked, {
        label: 'Bot geblokkeerd',
        tell: tellBot,
    }),
    defineAlert(AlertKind.BotPromoted, {
        label: 'Bot is beheerder van een chat',
        tell: tellBot,
    }),
    defineAlert(AlertKind.ChatRenumbered, {
        label: 'Groep heeft een nieuw nummer',
        tell: tellBot,
    }),
    defineAlert(AlertKind.KeysUnreadable, {
        label: 'Koppeling werkt niet',
        tell: (values) => ({
            ...setupText(values),
            links: [
                toSettings(
                    settingsOfService(values.service),
                    ButtonText.OpenDashboard,
                ),
            ],
        }),
    }),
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
    defineAlert(AlertKind.StaffEmailChanged, {
        label: 'Inlogadres van een medewerker gewijzigd',
        tell: () => ({
            links: [toPage(DashboardPage.Staff)],
            paragraphs: [
                'Een medewerker logt vanaf nu in met een ander e-mailadres.',
                'Klopt dit niet? Zet deze medewerker dan uit in het dashboard.',
            ],
            title: 'Inlogadres van een medewerker gewijzigd',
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
    defineAlert(AlertKind.OrderingStillOff, {
        label: 'Online bestellen staat nog uit',
        tell: (values) => ({
            ...setupText(values),
            links: [toSettings(SettingGroup.Ordering)],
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
    defineAlert(AlertKind.PaymentAvailability, {
        label: 'Beschikbaarheid betaalmethoden',
        tell: (values) => ({
            ...technicalText(values),
            links: [toSettings(SettingGroup.Ordering)],
        }),
    }),
    defineAlert(AlertKind.CardUnavailable, {
        label: 'Kaartbetaling niet beschikbaar',
        tell: (values) => ({
            ...technicalText(values),
            links: [toSettings(SettingGroup.Ordering)],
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
    defineAlert(AlertKind.MailLimitReached, {
        label: 'Te veel mails',
        tell: (values) => ({
            ...technicalText(values),
            links: [toPage(DashboardPage.Status)],
        }),
    }),
];
