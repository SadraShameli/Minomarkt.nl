import { amountText } from '@minomarkt/shared/amounts';
import {
    dateText,
    dayText,
    momentText,
    numberText,
} from '@minomarkt/shared/format';
import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import {
    DAYS_OF_MAIL_MONTH,
    MAIL_MONTHS,
    MailMonth,
    MAILS_PER_MONTH,
} from '@minomarkt/shared/mail-month';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    type AlertValues,
    CheckoutIssue,
    KeyedService,
    KeyFault,
    SentBackCause,
} from './alerts.ts';
import { KEY_FAULT_TEXTS, PAY_METHOD_NAMES, SERVICE_NAMES } from './names.ts';

export interface AlertText {
    title: string;
    paragraphs: readonly string[];
}

export type DueValues = AlertValues<
    typeof AlertKind.OrderDue | typeof AlertKind.OrderOverdue
>;

export type PaymentCheckValues = AlertValues<
    | typeof AlertKind.PaidOnlineAfterAll
    | typeof AlertKind.PaymentSentBack
    | typeof AlertKind.PaymentCheck
>;

export type SetupValues = AlertValues<
    | typeof AlertKind.DishNoVat
    | typeof AlertKind.PreorderNoLimit
    | typeof AlertKind.PublishRefused
    | typeof AlertKind.KeysUnreadable
    | typeof AlertKind.OrderingStillOff
>;

export type TelegramValues = AlertValues<
    | typeof AlertKind.BotRemoved
    | typeof AlertKind.BotBlocked
    | typeof AlertKind.BotPromoted
    | typeof AlertKind.ChatRenumbered
>;

export type TechnicalValues = AlertValues<
    | typeof AlertKind.ChoiceStockWrong
    | typeof AlertKind.SearchRefreshRefused
    | typeof AlertKind.PaymentAvailability
    | typeof AlertKind.CardUnavailable
    | typeof AlertKind.GoogleFailed
    | typeof AlertKind.FiguresDiffer
    | typeof AlertKind.EraseFailed
    | typeof AlertKind.JobFailed
    | typeof AlertKind.MailLimitReached
>;

function minutesText(minutes: number): string {
    return minutes === 1 ? '1 minuut' : `${minutes} minuten`;
}

function collectLines(cents: number): string[] {
    return cents > 0
        ? [`Nog te ontvangen: ${amountText(cents)}, contant bij het afhalen.`]
        : [];
}

export function dueText({
    alert,
    minutes,
    number,
    state,
    toCollectCents,
}: DueValues): AlertText {
    if (alert === AlertKind.OrderDue) {
        return {
            title: `Maak bestelling #${number} klaar`,
            paragraphs: [
                `De klant kan over ${minutesText(minutes)} afhalen.`,
                ...collectLines(toCollectCents),
            ],
        };
    }

    return {
        title: `Bestelling #${number} is te laat`,
        paragraphs: [
            state === OrderState.Ready
                ? `De bestelling staat klaar, maar de klant is ${minutesText(minutes)} te laat.`
                : `De bestelling is nog niet klaar. Het afhaalmoment is ${minutesText(minutes)} voorbij.`,
            ...collectLines(toCollectCents),
        ],
    };
}

const CHECKOUT_WARNINGS = {
    [CheckoutIssue.Start]: 'De betaling kon niet worden gestart of bevestigd.',
    [CheckoutIssue.Redirect]: 'De betaalpagina kon niet worden geopend.',
    [CheckoutIssue.EarlyReturn]:
        'De bestelpagina is direct weer geopend. De betaling staat nog open.',
    [CheckoutIssue.Unpaid]:
        'Na vijf minuten is er nog geen betaling. ' +
        'De klant kan ook zelf zijn gestopt.',
} as const;

export function paymentCheckText(values: PaymentCheckValues): AlertText {
    switch (values.alert) {
        case AlertKind.PaidOnlineAfterAll: {
            return {
                title: `Bestelling #${values.number} is online betaald`,
                paragraphs: [
                    `Bestelling #${values.number} zou contant worden betaald, maar de klant heeft ${amountText(values.amountCents)} online betaald.`,
                    'Laat de klant niet nog een keer betalen, ook niet als er contant op de bon staat.',
                ],
            };
        }
        case AlertKind.PaymentSentBack: {
            return {
                title: `Betaling van bestelling #${values.number} teruggestuurd`,
                paragraphs: [
                    `${amountText(values.amountCents)} is vanzelf terugbetaald, omdat ${
                        values.cause === SentBackCause.PaidTwice
                            ? 'de bestelling al was betaald'
                            : 'de bestelling was geannuleerd'
                    }.`,
                    values.tellsCustomer
                        ? 'De klant krijgt hierover een e-mail. Je hoeft niets te doen.'
                        : 'De klant krijgt geen bericht. Bel de klant zelf. Je hoeft niets terug te betalen.',
                ],
            };
        }
        case AlertKind.PaymentCheck: {
            if (values.checkout) {
                const { issue, method } = values.checkout;
                const name = method ? PAY_METHOD_NAMES[method] : 'Mollie';
                return {
                    title: `${name} controleren voor #${values.number}`,
                    paragraphs: [
                        CHECKOUT_WARNINGS[issue],
                        'Controleer de betaling bij Mollie en de betaalpagina.',
                    ],
                };
            }
            return {
                title: `Controleer de betaling van bestelling #${values.number}`,
                paragraphs: [
                    values.received
                        ? `Er kwam een betaling binnen voor bestelling #${values.number} die niet vanzelf past. Verwacht: ${amountText(values.expectedCents)}. Ontvangen: ${amountText(values.received.amountCents, values.received)}.`
                        : `Mollie geeft geen antwoord over de betaling van ${amountText(values.expectedCents)} voor bestelling #${values.number}.`,
                    values.received
                        ? 'Er is niets geboekt. Controleer de betaling bij Mollie en bel de klant.'
                        : 'De afhaaltijd blijft bezet tot er antwoord is. Controleer de betaling bij Mollie.',
                ],
            };
        }
    }
}

const OWN_SETTINGS: Readonly<Partial<Record<KeyedService, SettingGroup>>> = {
    [KeyedService.Algolia]: SettingGroup.Search,
    [KeyedService.Brevo]: SettingGroup.Newsletter,
    [KeyedService.Google]: SettingGroup.Google,
    [KeyedService.Telegram]: SettingGroup.Telegram,
};

export function settingsOfService(service: KeyedService): SettingGroup {
    return OWN_SETTINGS[service] ?? SettingGroup.Keys;
}

function keyTodo({
    fault,
    service,
}: AlertValues<typeof AlertKind.KeysUnreadable>): string {
    if (fault === KeyFault.MailsRefused) {
        return 'De mails blijven wachten en gaan weg zodra het weer kan. Kijk bij Lettermint wat er aan de hand is.';
    }
    if (fault === KeyFault.QuotaUsed) {
        return 'Je hoeft niets in te vullen. Het werkt vanzelf weer als het nieuwe tegoed begint, of eerder met een groter abonnement bij de dienst.';
    }
    return service === KeyedService.Google && fault === KeyFault.PermissionGone
        ? 'Verbind Google opnieuw bij de instellingen.'
        : 'Controleer de koppeling bij de instellingen.';
}

export function setupText(values: SetupValues): AlertText {
    switch (values.alert) {
        case AlertKind.DishNoVat: {
            return {
                title: 'Gerecht zonder btw-tarief',
                paragraphs: [
                    `${values.name} heeft geen btw-tarief.`,
                    'Vul het tarief in bij het gerecht.',
                ],
            };
        }
        case AlertKind.PreorderNoLimit: {
            return {
                title: 'Pre-order zonder maximum',
                paragraphs: [
                    `${values.name} is een pre-order zonder voorraad, dus er is geen maximum.`,
                    'Vul bij het gerecht in hoeveel je er kunt maken.',
                ],
            };
        }
        case AlertKind.OrderingStillOff: {
            return {
                title: 'Online bestellen staat nog uit',
                paragraphs: [
                    `Je wilde weer open op ${momentText(values.reopensAt)}, maar dat gaat niet vanzelf.`,
                    'Zet bestellen weer aan bij de instellingen.',
                ],
            };
        }
        case AlertKind.PublishRefused: {
            return {
                title: 'Niet online gezet',
                paragraphs: [
                    `${values.name} zou nu op de site komen, maar dat is niet gelukt. ${values.reason}`,
                    'Los het op, dan komt het binnen een kwartier vanzelf online.',
                ],
            };
        }
        case AlertKind.KeysUnreadable: {
            return {
                title: `${SERVICE_NAMES[values.service]} werkt niet`,
                paragraphs: [KEY_FAULT_TEXTS[values.fault], keyTodo(values)],
            };
        }
    }
}

export function telegramText(values: TelegramValues): AlertText {
    switch (values.alert) {
        case AlertKind.BotRemoved: {
            return {
                title: 'Telegram-bot verwijderd',
                paragraphs: [
                    `De bot is verwijderd uit ${values.chat}. Daar komen geen bestellingen en meldingen meer binnen.`,
                    'Voeg de bot opnieuw toe als dit niet de bedoeling was.',
                ],
            };
        }
        case AlertKind.BotBlocked: {
            return {
                title: 'Telegram-bot geblokkeerd',
                paragraphs: [
                    `De bot kan niets meer sturen naar ${values.chat}. Daar komen geen bestellingen en meldingen meer binnen.`,
                    'Hef de blokkade op in Telegram.',
                ],
            };
        }
        case AlertKind.BotPromoted: {
            return {
                title: 'Telegram-bot is beheerder',
                paragraphs: [
                    `De bot is beheerder van ${values.chat}. De onderwerpen worden nu gemaakt.`,
                ],
            };
        }
        case AlertKind.ChatRenumbered: {
            return {
                title: 'Telegram-groep heeft een nieuw nummer',
                paragraphs: [
                    `${values.chat} heeft een nieuw nummer gekregen. Dat is vanzelf aangepast, je hoeft niets te doen.`,
                ],
            };
        }
    }
}

type MailLimit = AlertValues<typeof AlertKind.MailLimitReached>['limit'];

function mailLimitText(limit: MailLimit): AlertText {
    switch (limit) {
        case LimitName.AccountMailTotal: {
            return {
                title: 'Even geen mails voor accounts',
                paragraphs: [
                    `Er zijn ${numberText(LIMITS[limit].number)} mails voor accounts gevraagd in een dag. Meer gaan er niet uit, dus klanten krijgen even geen link om in te loggen of een wachtwoord te kiezen.`,
                    'Inloggen met Google en mails over bestellingen werken gewoon. Morgen gaan er weer links uit, zolang er deze maand nog mails over zijn.',
                ],
            };
        }
        case LimitName.NewAddressMailTotal: {
            return {
                title: 'Even geen mails voor nieuwe accounts',
                paragraphs: [
                    `Er zijn ${numberText(LIMITS[limit].number)} links voor een nieuw account gevraagd in een dag. Meer gaan er niet uit. Misschien vult iemand verzonnen adressen in.`,
                    'Klanten met een account krijgen hun mails gewoon. Een account maken met Google werkt ook.',
                ],
            };
        }
        case MailMonth.Accounts: {
            return {
                title: 'Voorlopig geen mails voor accounts',
                paragraphs: [
                    `Er zijn ${numberText(MAIL_MONTHS[limit])} mails voor accounts verstuurd in ${DAYS_OF_MAIL_MONTH} dagen. Klanten krijgen voorlopig geen link om in te loggen of een wachtwoord te kiezen.`,
                    'Inloggen met een wachtwoord of met Google en mails over bestellingen werken gewoon. Misschien vraagt iemand expres veel links aan.',
                ],
            };
        }
        case MailMonth.Strangers: {
            return {
                title: 'Voorlopig geen mails van formulieren',
                paragraphs: [
                    `Er zijn ${numberText(MAIL_MONTHS[limit])} mails verstuurd over formulieren, reviews en nieuwe accounts in ${DAYS_OF_MAIL_MONTH} dagen. Meer gaan er voorlopig niet uit. Misschien vult iemand ze expres in.`,
                    'Formulieren en reviews staan gewoon in het dashboard. Een account maken met Google werkt ook.',
                ],
            };
        }
        case MailMonth.Shop: {
            return {
                title: 'Minder meldingen per mail',
                paragraphs: [
                    `Er zijn ${numberText(MAIL_MONTHS[limit])} meldingen aan de winkel gemaild in ${DAYS_OF_MAIL_MONTH} dagen. Meldingen die je ook in Telegram krijgt, komen voorlopig niet meer per mail.`,
                    'Meldingen over bestellingen en betalingen blijven ook per mail komen.',
                ],
            };
        }
        case MailMonth.Reviews: {
            return {
                title: 'Voorlopig geen vraag om een beoordeling',
                paragraphs: [
                    `Er zijn ${numberText(MAIL_MONTHS[limit])} mails met de vraag om een beoordeling verstuurd in ${DAYS_OF_MAIL_MONTH} dagen. De volgende wachten tot er weer ruimte is, of gaan niet meer als dat langer dan een week duurt.`,
                    'Alle andere mails gaan gewoon door.',
                ],
            };
        }
        case MailMonth.All: {
            return {
                title: 'De mails van deze maand zijn bijna op',
                paragraphs: [
                    `Er zijn ${numberText(MAIL_MONTHS[limit])} van de ${numberText(MAILS_PER_MONTH)} mails van een maand gebruikt. De rest is voor bestellingen, dus andere mails gaan er voorlopig bijna niet uit.`,
                    'Zijn alle mails op, dan wachten ook de mails over bestellingen tot er weer ruimte is.',
                ],
            };
        }
    }
}

export function technicalText(values: TechnicalValues): AlertText {
    switch (values.alert) {
        case AlertKind.ChoiceStockWrong: {
            return {
                title: 'Voorraad van een keuze klopt niet',
                paragraphs: [
                    `De voorraad van ${values.choice} bij ${values.name} kon niet worden hersteld${
                        values.orderNumber
                            ? ` voor bestelling #${values.orderNumber}`
                            : ''
                    }.`,
                    'Controleer het aantal bij het gerecht.',
                ],
            };
        }
        case AlertKind.SearchRefreshRefused: {
            return {
                title: 'Zoeklijst niet vernieuwd',
                paragraphs: [
                    `De nieuwe zoeklijst had ${values.found} regels, de huidige heeft er ${values.present}. Daarom blijft de huidige staan.`,
                    'Controleer of alle gerechten en pagina’s er nog zijn.',
                ],
            };
        }
        case AlertKind.PaymentAvailability: {
            if (values.unknown) {
                return {
                    title: 'Betaalmethoden niet te controleren',
                    paragraphs: [
                        'Controleer de live sleutel en de Mollie-verbinding.',
                        'Het is onbekend welke betaalmethoden nu werken.',
                    ],
                };
            }
            if (values.missing.length === 0) {
                return {
                    title: 'Betaalmethoden weer beschikbaar',
                    paragraphs: [
                        'Mollie biedt alle ingestelde betaalmethoden weer aan.',
                    ],
                };
            }
            return {
                title: 'Betaalmethoden ontbreken bij Mollie',
                paragraphs: [
                    ...values.missing.map(({ method, amountCents }) => {
                        const name = PAY_METHOD_NAMES[method];
                        return `${name} bij ${amountText(amountCents)}`;
                    }),
                    'Controleer de betaalmethoden in de winkel en bij Mollie.',
                ],
            };
        }
        case AlertKind.CardUnavailable: {
            return {
                title: 'Kaartbetaling niet beschikbaar',
                paragraphs: [
                    'Een browser kon de kaartbetaling niet starten.',
                    'Controleer het kaartformulier bij het afrekenen.',
                ],
            };
        }
        case AlertKind.GoogleFailed: {
            return {
                title: 'Google niet bijgewerkt',
                paragraphs: [
                    `${values.dish ?? 'Het menu'} kon niet naar Google worden gestuurd.`,
                    'We proberen het vanzelf opnieuw. Controleer de koppeling met Google als dit blijft gebeuren.',
                ],
            };
        }
        case AlertKind.FiguresDiffer: {
            return {
                title: 'Cijfers kloppen niet',
                paragraphs: [
                    `Twee manieren van optellen verschillen ${amountText(values.differenceCents)} over ${dayText(values.from)} tot en met ${dayText(values.until)}.`,
                    'Gebruik deze cijfers nog niet voor de aangifte.',
                ],
            };
        }
        case AlertKind.EraseFailed: {
            return {
                title: 'Gegevens nog niet gewist',
                paragraphs: [
                    `Het verzoek van ${dateText(values.confirmedAt)} om gegevens te wissen is na 7 dagen nog niet klaar.`,
                    'Bekijk het verzoek en probeer het opnieuw.',
                ],
            };
        }
        case AlertKind.JobFailed: {
            return {
                title: 'Taak mislukt',
                paragraphs: [
                    `De taak ${values.job}${
                        values.part ? ` (${values.part})` : ''
                    } is mislukt op ${momentText(values.failedAt)}.`,
                    'Bekijk de status van de taken.',
                ],
            };
        }
        case AlertKind.MailLimitReached: {
            return mailLimitText(values.limit);
        }
    }
}

export function messageFailedText({
    message,
    orderNumber,
}: AlertValues<typeof AlertKind.MessageFailed>): AlertText {
    return {
        title: 'Bericht niet verstuurd',
        paragraphs: [
            `Het bericht "${message}"${
                orderNumber ? ` bij bestelling #${orderNumber}` : ''
            } kon na meerdere pogingen niet worden verstuurd.`,
            'Bekijk de status en probeer het daar opnieuw.',
        ],
    };
}
