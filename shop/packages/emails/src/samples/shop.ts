import {
    AlertKind,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import {
    LatePayment,
    OrderState,
    PayMethod,
    PayState,
    PointsKind,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, PrivacyKind } from '@minomarkt/shared/values/people';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';

import type { MailOrSmsKind } from '../define.ts';
import {
    ALERT_MAILS,
    type AlertValues,
    BackupPart,
    KeyedService,
    KeyFault,
    SentBackCause,
    SmsFault,
} from '../lib/alerts.ts';
import type { MailRequest } from '../lib/values.ts';
import type { Sample, Samples } from './index.ts';
import { inventShopOrder, PICKUP, PLACED_AT } from './orders.ts';

type AlertSamples = {
    readonly [Kind in AlertKind]: readonly {
        name: string;
        values: AlertValues<Kind>;
    }[];
};

const NOW = '2027-01-09T16:00:00.000Z';
const usual = 'Gewoon';
const order = { orderId: 'order_1042', number: '1042' };
const customer = { customerId: 'cus_voorbeeld', name: 'Noor Voorbeeld' };
const chat = 'Groep Voorbeeld';
const check = { dishId: 'prod_pizza', name: 'Pizza Voorbeeld' };
const dish = {
    id: 'prod_pizza',
    name: 'Pizza Voorbeeld',
    photo: null,
    choices: [],
    priceCents: 1150,
};

const contactRequest: MailRequest = {
    id: 'aanvraag_1',
    form: FormKind.Contact,
    box: RequestBox.Active,
    name: 'Noor Voorbeeld',
    email: 'noor@example.test',
    phone: null,
    answers: [
        { label: 'Naam', value: 'Noor Voorbeeld' },
        { label: 'E-mailadres', value: 'noor@example.test' },
        { label: 'Bericht', value: 'Hebben jullie ook glutenvrije pizza?' },
    ],
    page: '/contact/',
    sentAt: NOW,
};
const cateringRequest: MailRequest = {
    ...contactRequest,
    form: FormKind.Catering,
    email: null,
    phone: '+31200001042',
    answers: [
        { label: 'Naam', value: 'Noor Voorbeeld' },
        { label: 'Telefoon', value: '+31200001042' },
        { label: 'Datum', value: '30/01/2027' },
        { label: 'Aantal personen', value: '25' },
    ],
    page: '/catering/',
};
const newsletterRequest: MailRequest = {
    ...contactRequest,
    form: FormKind.Newsletter,
    name: '',
    answers: [{ label: 'E-mailadres', value: 'noor@example.test' }],
    page: '/',
};

const doubtfulRequests = [
    {
        name: 'Twijfelachtig',
        values: {
            request: { ...contactRequest, box: RequestBox.Doubtful },
        },
    },
];

export const alertSamples: AlertSamples = {
    [AlertKind.OrderNew]: [
        { name: usual, values: { order: inventShopOrder() } },
        {
            name: 'Contant, afgehaald door een ander',
            values: {
                order: inventShopOrder({
                    collector: { name: 'Sem Voorbeeld', phone: '+31200001043' },
                    method: null,
                    paidCents: 0,
                    payments: [],
                    payState: PayState.ToPay,
                    way: WayToPay.Cash,
                }),
            },
        },
    ],
    [AlertKind.OrderCancelled]: [
        {
            name: usual,
            values: { order: inventShopOrder({ state: OrderState.Cancelled }) },
        },
    ],
    [AlertKind.OrderFailed]: [
        {
            name: usual,
            values: {
                order: inventShopOrder({
                    heldUntil: '2027-01-09T11:20:00.000Z',
                    openCents: 2830,
                    paidCents: 0,
                    payments: [],
                    payState: PayState.ToPay,
                    state: OrderState.WaitingForPayment,
                }),
            },
        },
    ],
    [AlertKind.OrderDue]: [
        {
            name: 'Over een uur',
            values: {
                ...order,
                alert: AlertKind.OrderDue,
                minutes: 60,
                pickup: PICKUP,
                state: OrderState.Received,
                toCollectCents: 0,
            },
        },
    ],
    [AlertKind.OrderOverdue]: [
        {
            name: 'Nog niet klaar',
            values: {
                ...order,
                alert: AlertKind.OrderOverdue,
                minutes: 10,
                pickup: PICKUP,
                state: OrderState.Preparing,
                toCollectCents: 0,
            },
        },
        {
            name: 'Klant is te laat',
            values: {
                ...order,
                alert: AlertKind.OrderOverdue,
                minutes: 10,
                pickup: PICKUP,
                state: OrderState.Ready,
                toCollectCents: 1370,
            },
        },
    ],
    [AlertKind.RefundFailed]: [
        {
            name: usual,
            values: {
                ...order,
                amountCents: 2830,
                cancelRequested: true,
                reason: 'Mollie weigert de terugbetaling.',
            },
        },
    ],
    [AlertKind.Chargeback]: [
        {
            name: 'Teruggehaald',
            values: {
                ...order,
                alert: AlertKind.Chargeback,
                amountCents: 2830,
                day: '2027-01-20',
                mustGoBack: false,
            },
        },
        {
            name: 'Terug van de bank na een annulering',
            values: {
                ...order,
                alert: AlertKind.Chargeback,
                amountCents: 2830,
                day: '2027-01-27',
                mustGoBack: true,
            },
        },
    ],
    [AlertKind.OutsideRefund]: [
        {
            name: 'Terugbetaald bij Mollie',
            values: {
                ...order,
                alert: AlertKind.OutsideRefund,
                amountCents: 1150,
                day: '2027-01-20',
            },
        },
    ],
    [AlertKind.LatePayment]: [
        {
            name: 'Moment is vol',
            values: { ...order, amountCents: 2830, late: LatePayment.Full },
        },
        {
            name: 'Moment is voorbij',
            values: { ...order, amountCents: 2830, late: LatePayment.Over },
        },
    ],
    [AlertKind.PaidOnlineAfterAll]: [
        {
            name: 'Contante bestelling online betaald',
            values: {
                ...order,
                alert: AlertKind.PaidOnlineAfterAll,
                amountCents: 2830,
            },
        },
    ],
    [AlertKind.PaymentSentBack]: [
        {
            name: 'Dubbel betaald',
            values: {
                ...order,
                alert: AlertKind.PaymentSentBack,
                amountCents: 2830,
                cause: SentBackCause.PaidTwice,
            },
        },
        {
            name: 'Geannuleerde bestelling betaald',
            values: {
                ...order,
                alert: AlertKind.PaymentSentBack,
                amountCents: 2830,
                cause: SentBackCause.OrderCancelled,
            },
        },
    ],
    [AlertKind.PaymentCheck]: [
        {
            name: 'Ander bedrag',
            values: {
                ...order,
                alert: AlertKind.PaymentCheck,
                expectedCents: 2830,
                received: { amountCents: 2000, currency: 'EUR' },
            },
        },
        {
            name: 'Geen antwoord',
            values: {
                ...order,
                alert: AlertKind.PaymentCheck,
                expectedCents: 2830,
                received: null,
            },
        },
    ],
    [AlertKind.StockLow]: [{ name: usual, values: { dish, left: 2 } }],
    [AlertKind.StockOut]: [
        {
            name: 'Met keuze',
            values: { dish: { ...dish, choices: ['Dikke bodem'] } },
        },
    ],
    [AlertKind.StockBelow]: [
        { name: usual, values: { ...order, dish, short: 1 } },
    ],
    [AlertKind.PointsFailed]: [
        { name: usual, values: { ...order, booking: PointsKind.Earned } },
        {
            name: 'Bij een klant',
            values: {
                booking: PointsKind.Expired,
                customerId: customer.customerId,
            },
        },
    ],
    [AlertKind.PointsSkipped]: [
        { name: usual, values: { ...order, booking: PointsKind.Redeemed } },
    ],
    [AlertKind.PointsShort]: [
        { name: usual, values: { ...order, available: 80, needed: 120 } },
    ],
    [AlertKind.PointsNegative]: [
        {
            name: usual,
            values: { ...customer, balance: -40, orderNumber: '1042' },
        },
    ],
    [AlertKind.WelcomeTwice]: [
        { name: usual, values: { ...order, earlierNumber: '1007' } },
    ],
    [AlertKind.RequestNew]: [
        { name: 'Contact', values: { request: contactRequest } },
        { name: 'Catering', values: { request: cateringRequest } },
        ...doubtfulRequests,
        {
            name: 'Lang bericht',
            values: {
                request: {
                    ...contactRequest,
                    answers: [
                        {
                            label: 'Bericht',
                            value: 'Een lang bericht. '.repeat(250).trim(),
                        },
                    ],
                },
            },
        },
    ],
    [AlertKind.ReviewNew]: [
        {
            name: usual,
            values: {
                dish,
                name: 'Noor',
                realBuyer: true,
                reviewId: 'beoordeling_1',
                stars: 5,
                text: 'Heerlijke pizza!',
            },
        },
    ],
    [AlertKind.AccountNew]: [
        {
            name: usual,
            values: {
                ...customer,
                email: 'noor@example.test',
                registeredAt: NOW,
            },
        },
    ],
    [AlertKind.PasswordChanged]: [
        {
            name: 'Klant',
            values: {
                account: ActorKind.Customer,
                accountId: 'cus_voorbeeld',
                changedAt: NOW,
                email: 'noor@example.test',
                name: 'Noor Voorbeeld',
            },
        },
        {
            name: 'Medewerker',
            values: {
                account: ActorKind.Staff,
                accountId: 'user_voorbeeld',
                changedAt: NOW,
                email: 'sem@example.test',
                name: 'Sem Voorbeeld',
            },
        },
    ],
    [AlertKind.EmailByHand]: [
        { name: usual, values: { ...customer, oldEmail: 'oud@example.test' } },
    ],
    [AlertKind.PrivacyRequest]: [
        {
            name: 'Kopie',
            values: {
                confirmedAt: NOW,
                request: PrivacyKind.Copy,
                requestId: 'verzoek_1',
            },
        },
        {
            name: 'Wissen',
            values: {
                confirmedAt: NOW,
                request: PrivacyKind.Erase,
                requestId: 'verzoek_2',
            },
        },
    ],
    [AlertKind.Withdrawal]: [
        {
            name: 'Binnen de bedenktijd',
            values: {
                ...order,
                askedAt: NOW,
                email: 'noor@example.test',
                name: 'Noor Voorbeeld',
                periodOver: false,
                placedAt: PLACED_AT,
            },
        },
        {
            name: 'Bedenktijd voorbij',
            values: {
                ...order,
                askedAt: NOW,
                email: null,
                name: 'Noor Voorbeeld',
                periodOver: true,
                placedAt: PLACED_AT,
            },
        },
    ],
    [AlertKind.OptOutFailed]: [
        {
            name: usual,
            values: {
                customerId: 'cus_voorbeeld',
                email: 'noor@example.test',
                isGivenUp: true,
            },
        },
        {
            name: 'na 1 dag',
            values: {
                customerId: 'cus_voorbeeld',
                email: 'noor@example.test',
                isGivenUp: false,
            },
        },
    ],
    [AlertKind.SmsFailed]: [
        {
            name: usual,
            values: {
                ...order,
                fault: SmsFault.Refused,
                message: 'Klaar om op te halen',
                phone: '+31200001042',
            },
        },
    ],
    [AlertKind.MessageFailed]: [
        {
            name: usual,
            values: {
                channel: MessageChannel.Email,
                lastTriedAt: NOW,
                message: 'Afhaalbevestiging',
                orderNumber: '1042',
            },
        },
    ],
    [AlertKind.BotRemoved]: [
        { name: 'Verwijderd', values: { alert: AlertKind.BotRemoved, chat } },
    ],
    [AlertKind.BotBlocked]: [
        { name: 'Geblokkeerd', values: { alert: AlertKind.BotBlocked, chat } },
    ],
    [AlertKind.BotPromoted]: [
        { name: 'Beheerder', values: { alert: AlertKind.BotPromoted, chat } },
    ],
    [AlertKind.ChatRenumbered]: [
        {
            name: 'Nieuw nummer',
            values: { alert: AlertKind.ChatRenumbered, chat },
        },
    ],
    [AlertKind.DishNoVat]: [
        {
            name: 'Geen btw-tarief',
            values: { ...check, alert: AlertKind.DishNoVat },
        },
    ],
    [AlertKind.PreorderNoLimit]: [
        {
            name: 'Pre-order zonder maximum',
            values: { ...check, alert: AlertKind.PreorderNoLimit },
        },
    ],
    [AlertKind.PublishRefused]: [
        {
            name: 'Niet online gezet',
            values: {
                ...check,
                alert: AlertKind.PublishRefused,
                reason: 'Dit kan nog niet op de site. Er ontbreekt nog: een prijs.',
            },
        },
    ],
    [AlertKind.KeysUnreadable]: [
        {
            name: 'Sleutel geweigerd',
            values: {
                alert: AlertKind.KeysUnreadable,
                fault: KeyFault.Refused,
                service: KeyedService.Mollie,
            },
        },
    ],
    [AlertKind.MailboxConfirm]: [
        {
            name: usual,
            values: { address: '/winkelmail/?code=voorbeeld', expiresAt: NOW },
        },
    ],
    [AlertKind.MailboxChanged]: [
        { name: usual, values: { newEmail: 'nieuw@example.test' } },
    ],
    [AlertKind.PaymentWayOn]: [
        { name: usual, values: { way: PayMethod.Bancontact } },
    ],
    [AlertKind.OrderingStillOff]: [
        {
            name: 'Bestellen staat nog uit',
            values: { alert: AlertKind.OrderingStillOff, reopensAt: NOW },
        },
    ],
    [AlertKind.ChoiceStockWrong]: [
        {
            name: 'Voorraad van een keuze',
            values: {
                ...check,
                alert: AlertKind.ChoiceStockWrong,
                choice: 'Dikke bodem',
                orderNumber: '1042',
            },
        },
    ],
    [AlertKind.SearchRefreshRefused]: [
        {
            name: 'Zoeklijst',
            values: {
                alert: AlertKind.SearchRefreshRefused,
                found: 3,
                present: 100,
            },
        },
    ],
    [AlertKind.GoogleFailed]: [
        {
            name: 'Google',
            values: { alert: AlertKind.GoogleFailed, dish: null },
        },
    ],
    [AlertKind.FiguresDiffer]: [
        {
            name: 'Cijfers',
            values: {
                alert: AlertKind.FiguresDiffer,
                differenceCents: 5,
                from: '2027-01-01',
                until: '2027-01-31',
            },
        },
    ],
    [AlertKind.EraseFailed]: [
        {
            name: 'Wissen',
            values: {
                alert: AlertKind.EraseFailed,
                confirmedAt: NOW,
                requestId: 'verzoek_2',
            },
        },
    ],
    [AlertKind.JobFailed]: [
        {
            name: 'Taak',
            values: {
                alert: AlertKind.JobFailed,
                failedAt: NOW,
                job: 'reminders',
                part: null,
            },
        },
    ],
    [AlertKind.BackupLate]: [
        {
            name: 'Reservekopie',
            values: {
                alert: AlertKind.BackupLate,
                lastGoodAt: NOW,
                part: BackupPart.Copy,
            },
        },
    ],
    [AlertKind.RestoreCheck]: [
        {
            name: 'Betalingen zonder bestelling',
            values: { alert: AlertKind.RestoreCheck, payments: 2 },
        },
    ],
};

const mailSamples: Partial<Record<MailOrSmsKind, readonly Sample[]>> = {};
for (const alert of Object.values(AlertKind)) {
    const mail = ALERT_MAILS[alert];
    if (mail !== null) {
        mailSamples[mail] = [
            ...(mailSamples[mail] ?? []),
            ...alertSamples[alert],
        ];
    }
}

export const shopSamples: Samples<MailOrSmsKind> = {
    ...mailSamples,
    [MessageKind.ShopFormNew]: alertSamples[AlertKind.RequestNew].filter(
        ({ values }) => values.request.box === RequestBox.Active,
    ),
    [MessageKind.ShopFormDoubtful]: doubtfulRequests,
    [MessageKind.ShopFormNewsletter]: [
        { name: usual, values: { request: newsletterRequest } },
        {
            name: 'Twijfelachtig',
            values: {
                request: { ...newsletterRequest, box: RequestBox.Doubtful },
            },
        },
    ],
};
