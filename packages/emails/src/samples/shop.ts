import { LimitName } from '@minomarkt/shared/limits';
import { MailMonth } from '@minomarkt/shared/mail-month';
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
    CheckoutIssue,
    KeyedService,
    KeyFault,
    SentBackCause,
    SmsFault,
} from '../lib/alerts.ts';
import type { MailRequest } from '../lib/values.ts';
import { inventShopOrder, PICKUP } from './orders.ts';
import { named, type Sample, type Samples, usual } from './sample.ts';

type AlertSamples = {
    readonly [Kind in AlertKind]: readonly Sample<AlertValues<Kind>>[];
};

const NOW = '2027-01-09T16:00:00.000Z';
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
    named('Twijfelachtig', {
        request: { ...contactRequest, box: RequestBox.Doubtful },
    }),
];

export const alertSamples: AlertSamples = {
    [AlertKind.OrderNew]: [
        named('Gewoon', { order: inventShopOrder() }),
        named('Contant, afgehaald door een ander', {
            order: inventShopOrder({
                collector: { name: 'Sem Voorbeeld', phone: '+31200001043' },
                method: null,
                paidCents: 0,
                payments: [],
                payState: PayState.ToPay,
                way: WayToPay.Cash,
            }),
        }),
    ],
    [AlertKind.OrderCancelled]: usual({
        order: inventShopOrder({ state: OrderState.Cancelled }),
    }),
    [AlertKind.OrderFailed]: usual({
        order: inventShopOrder({
            heldUntil: '2027-01-09T11:20:00.000Z',
            openCents: 2830,
            paidCents: 0,
            payments: [],
            payState: PayState.ToPay,
            state: OrderState.WaitingForPayment,
        }),
    }),
    [AlertKind.OrderDue]: [
        named('Over een uur', {
            ...order,
            alert: AlertKind.OrderDue,
            minutes: 60,
            pickup: PICKUP,
            state: OrderState.Received,
            toCollectCents: 0,
        }),
    ],
    [AlertKind.OrderOverdue]: [
        named('Nog niet klaar', {
            ...order,
            alert: AlertKind.OrderOverdue,
            minutes: 10,
            pickup: PICKUP,
            state: OrderState.Preparing,
            toCollectCents: 0,
        }),
        named('Klant is te laat', {
            ...order,
            alert: AlertKind.OrderOverdue,
            minutes: 10,
            pickup: PICKUP,
            state: OrderState.Ready,
            toCollectCents: 1370,
        }),
    ],
    [AlertKind.RefundFailed]: usual({
        ...order,
        amountCents: 2830,
        cancelRequested: true,
        reason: 'Mollie weigert de terugbetaling.',
    }),
    [AlertKind.Chargeback]: [
        named('Teruggehaald', {
            ...order,
            alert: AlertKind.Chargeback,
            amountCents: 2830,
            day: '2027-01-20',
            isCancelled: false,
            mustGoBack: false,
        }),
        named('Terug van de bank na een annulering', {
            ...order,
            alert: AlertKind.Chargeback,
            amountCents: 2830,
            day: '2027-01-27',
            isCancelled: true,
            mustGoBack: true,
        }),
        named('Terug van de bank voor een gerecht dat weg is', {
            ...order,
            alert: AlertKind.Chargeback,
            amountCents: 550,
            day: '2027-01-27',
            isCancelled: false,
            mustGoBack: true,
        }),
    ],
    [AlertKind.OutsideRefund]: [
        named('Terugbetaald bij Mollie', {
            ...order,
            alert: AlertKind.OutsideRefund,
            amountCents: 1150,
            day: '2027-01-20',
        }),
    ],
    [AlertKind.LatePayment]: [
        named('Moment is vol', {
            ...order,
            amountCents: 2830,
            late: LatePayment.Full,
        }),
        named('Moment is voorbij', {
            ...order,
            amountCents: 2830,
            late: LatePayment.Over,
        }),
    ],
    [AlertKind.PaidOnlineAfterAll]: [
        named('Contante bestelling online betaald', {
            ...order,
            alert: AlertKind.PaidOnlineAfterAll,
            amountCents: 2830,
        }),
    ],
    [AlertKind.PaymentSentBack]: [
        named('Dubbel betaald', {
            ...order,
            alert: AlertKind.PaymentSentBack,
            amountCents: 2830,
            cause: SentBackCause.PaidTwice,
            tellsCustomer: true,
        }),
        named('Geannuleerde bestelling betaald', {
            ...order,
            alert: AlertKind.PaymentSentBack,
            amountCents: 2830,
            cause: SentBackCause.OrderCancelled,
            tellsCustomer: false,
        }),
    ],
    [AlertKind.PaymentCheck]: [
        named('Betaalpagina', {
            ...order,
            alert: AlertKind.PaymentCheck,
            checkout: {
                issue: CheckoutIssue.Redirect,
                method: PayMethod.Ideal,
            },
            expectedCents: 2830,
            received: null,
        }),
        named('Ander bedrag', {
            ...order,
            alert: AlertKind.PaymentCheck,
            checkout: null,
            expectedCents: 2830,
            received: { amountCents: 2000, currency: 'EUR' },
        }),
        named('Geen antwoord', {
            ...order,
            alert: AlertKind.PaymentCheck,
            checkout: null,
            expectedCents: 2830,
            received: null,
        }),
    ],
    [AlertKind.StockLow]: usual({ dish, left: 2 }),
    [AlertKind.StockOut]: [
        named('Met keuze', { dish: { ...dish, choices: ['Dikke bodem'] } }),
    ],
    [AlertKind.StockBelow]: usual({ ...order, dish, short: 1 }),
    [AlertKind.PointsFailed]: [
        named('Gewoon', { ...order, booking: PointsKind.Earned }),
        named('Bij een klant', {
            booking: PointsKind.Expired,
            customerId: customer.customerId,
        }),
    ],
    [AlertKind.PointsSkipped]: usual({
        ...order,
        booking: PointsKind.Redeemed,
    }),
    [AlertKind.PointsShort]: usual({ ...order, available: 80, needed: 120 }),
    [AlertKind.PointsNegative]: usual({
        ...customer,
        balance: -40,
        orderNumber: '1042',
    }),
    [AlertKind.WelcomeTwice]: usual({ ...order, earlierNumber: '1007' }),
    [AlertKind.RequestNew]: [
        named('Contact', { request: contactRequest }),
        named('Catering', { request: cateringRequest }),
        ...doubtfulRequests,
        named('Lang bericht', {
            request: {
                ...contactRequest,
                answers: [
                    {
                        label: 'Bericht',
                        value: 'Een lang bericht. '.repeat(250).trim(),
                    },
                ],
            },
        }),
    ],
    [AlertKind.ReviewNew]: usual({
        dish,
        name: 'Noor',
        realBuyer: true,
        reviewId: 'beoordeling_1',
        stars: 5,
        text: 'Heerlijke pizza!',
    }),
    [AlertKind.AccountNew]: usual({
        ...customer,
        email: 'noor@example.test',
        registeredAt: NOW,
    }),
    [AlertKind.PasswordChanged]: [
        named('Klant', {
            account: ActorKind.Customer,
            accountId: 'cus_voorbeeld',
            changedAt: NOW,
            email: 'noor@example.test',
            name: 'Noor Voorbeeld',
        }),
        named('Medewerker', {
            account: ActorKind.Staff,
            accountId: 'user_voorbeeld',
            changedAt: NOW,
            email: 'sem@example.test',
            name: 'Sem Voorbeeld',
        }),
    ],
    [AlertKind.StaffEmailChanged]: usual({
        name: 'Sem Voorbeeld',
        newEmail: 'nieuw@example.test',
        oldEmail: 'sem@example.test',
        staffId: 'staff_voorbeeld',
    }),
    [AlertKind.EmailByHand]: usual({
        ...customer,
        oldEmail: 'oud@example.test',
    }),
    [AlertKind.PrivacyRequest]: [
        named('Kopie', {
            confirmedAt: NOW,
            request: PrivacyKind.Copy,
            requestId: 'verzoek_1',
        }),
        named('Wissen', {
            confirmedAt: NOW,
            request: PrivacyKind.Erase,
            requestId: 'verzoek_2',
        }),
    ],
    [AlertKind.OptOutFailed]: [
        named('Gewoon', {
            customerId: 'cus_voorbeeld',
            email: 'noor@example.test',
            isGivenUp: true,
        }),
        named('na 1 dag', {
            customerId: 'cus_voorbeeld',
            email: 'noor@example.test',
            isGivenUp: false,
        }),
    ],
    [AlertKind.SmsFailed]: usual({
        ...order,
        fault: SmsFault.Refused,
        message: 'Klaar om op te halen',
        phone: '+31200001042',
    }),
    [AlertKind.MessageFailed]: usual({
        channel: MessageChannel.Email,
        lastTriedAt: NOW,
        message: 'Afhaalbevestiging',
        orderNumber: '1042',
    }),
    [AlertKind.BotRemoved]: [
        named('Verwijderd', { alert: AlertKind.BotRemoved, chat }),
    ],
    [AlertKind.BotBlocked]: [
        named('Geblokkeerd', { alert: AlertKind.BotBlocked, chat }),
    ],
    [AlertKind.BotPromoted]: [
        named('Beheerder', { alert: AlertKind.BotPromoted, chat }),
    ],
    [AlertKind.ChatRenumbered]: [
        named('Nieuw nummer', { alert: AlertKind.ChatRenumbered, chat }),
    ],
    [AlertKind.DishNoVat]: [
        named('Geen btw-tarief', { ...check, alert: AlertKind.DishNoVat }),
    ],
    [AlertKind.PreorderNoLimit]: [
        named('Pre-order zonder maximum', {
            ...check,
            alert: AlertKind.PreorderNoLimit,
        }),
    ],
    [AlertKind.PublishRefused]: [
        named('Niet online gezet', {
            ...check,
            alert: AlertKind.PublishRefused,
            reason: 'Dit kan nog niet op de site. Er ontbreekt nog: een prijs.',
        }),
    ],
    [AlertKind.KeysUnreadable]: [
        named('Sleutel geweigerd', {
            alert: AlertKind.KeysUnreadable,
            fault: KeyFault.Refused,
            service: KeyedService.Mollie,
        }),
    ],
    [AlertKind.MailboxConfirm]: usual({
        address: '/winkelmail/?code=voorbeeld',
        expiresAt: NOW,
    }),
    [AlertKind.MailboxChanged]: usual({ newEmail: 'nieuw@example.test' }),
    [AlertKind.PaymentWayOn]: usual({ way: PayMethod.Bancontact }),
    [AlertKind.OrderingStillOff]: [
        named('Bestellen staat nog uit', {
            alert: AlertKind.OrderingStillOff,
            reopensAt: NOW,
        }),
    ],
    [AlertKind.ChoiceStockWrong]: [
        named('Voorraad van een keuze', {
            ...check,
            alert: AlertKind.ChoiceStockWrong,
            choice: 'Dikke bodem',
            orderNumber: '1042',
        }),
    ],
    [AlertKind.SearchRefreshRefused]: [
        named('Zoeklijst', {
            alert: AlertKind.SearchRefreshRefused,
            found: 3,
            present: 100,
        }),
    ],
    [AlertKind.PaymentAvailability]: [
        named('Ontbreekt', {
            alert: AlertKind.PaymentAvailability,
            missing: [{ method: PayMethod.Ideal, amountCents: 2500 }],
            unknown: false,
        }),
        named('Onbekend', {
            alert: AlertKind.PaymentAvailability,
            missing: [],
            unknown: true,
        }),
        named('Hersteld', {
            alert: AlertKind.PaymentAvailability,
            missing: [],
            unknown: false,
        }),
    ],
    [AlertKind.CardUnavailable]: [
        named('Kaartbetaling', { alert: AlertKind.CardUnavailable }),
    ],
    [AlertKind.GoogleFailed]: [
        named('Google', { alert: AlertKind.GoogleFailed, dish: null }),
    ],
    [AlertKind.FiguresDiffer]: [
        named('Cijfers', {
            alert: AlertKind.FiguresDiffer,
            differenceCents: 5,
            from: '2027-01-01',
            until: '2027-01-31',
        }),
    ],
    [AlertKind.EraseFailed]: [
        named('Wissen', {
            alert: AlertKind.EraseFailed,
            confirmedAt: NOW,
            requestId: 'verzoek_2',
        }),
    ],
    [AlertKind.JobFailed]: [
        named('Taak', {
            alert: AlertKind.JobFailed,
            failedAt: NOW,
            job: 'reminders',
            part: null,
        }),
    ],
    [AlertKind.MailLimitReached]: [
        named('Mails voor accounts', {
            alert: AlertKind.MailLimitReached,
            limit: LimitName.AccountMailTotal,
        }),
        named('Mails voor nieuwe accounts', {
            alert: AlertKind.MailLimitReached,
            limit: LimitName.NewAddressMailTotal,
        }),
        named('Accounts deze maand', {
            alert: AlertKind.MailLimitReached,
            limit: MailMonth.Accounts,
        }),
        named('Formulieren deze maand', {
            alert: AlertKind.MailLimitReached,
            limit: MailMonth.Strangers,
        }),
        named('Meldingen deze maand', {
            alert: AlertKind.MailLimitReached,
            limit: MailMonth.Shop,
        }),
        named('Beoordelingen deze maand', {
            alert: AlertKind.MailLimitReached,
            limit: MailMonth.Reviews,
        }),
        named('Bijna alles deze maand', {
            alert: AlertKind.MailLimitReached,
            limit: MailMonth.All,
        }),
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
        named('Gewoon', { request: newsletterRequest }),
        named('Twijfelachtig', {
            request: { ...newsletterRequest, box: RequestBox.Doubtful },
        }),
    ],
};
