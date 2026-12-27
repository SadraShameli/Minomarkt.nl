import {
    OrderSource,
    OrderState,
    PayMethod,
    PayState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';

import type { ChoiceKey } from './choices.ts';
import type { CouponKey } from './coupons.ts';
import type { Contact, CustomerKey } from './customers.ts';
import type { DishKey } from './dishes.ts';
import type { Moment } from './moment.ts';
import type { PackageKey } from './packages.ts';

export const PaymentAnswer = {
    Open: 'open',
    Paid: 'paid',
    Failed: 'failed',
    Expired: 'expired',
    Cancelled: 'cancelled',
    Late: 'late',
    Double: 'double',
    NoAnswer: 'no_answer',
} as const;

export type PaymentAnswer = (typeof PaymentAnswer)[keyof typeof PaymentAnswer];

export const RefundAnswer = {
    Done: 'done',
    Refused: 'refused',
    Queued: 'queued',
} as const;

export type RefundAnswer = (typeof RefundAnswer)[keyof typeof RefundAnswer];

export type OrderLine = {
    dish: DishKey;
    amount: number;
    choices: readonly ChoiceKey[];
};

export type OrderPackage = {
    package: PackageKey;
    choices: readonly { dish: DishKey; choices: readonly ChoiceKey[] }[];
};

export type OrderPayment =
    | { way: typeof WayToPay.Cash }
    | {
          way: typeof WayToPay.Online;
          attempts: readonly { method: PayMethod; answer: PaymentAnswer }[];
      };

export type OrderRefund = {
    of:
        | { kind: 'all' }
        | { kind: 'lines'; lines: readonly { dish: DishKey; amount: number }[] }
        | { kind: 'amount'; amountCents: number };
    way: RefundWay;
    answer: RefundAnswer;
    reason: string;
};

export type Order = {
    key: string;
    givenNumber: number | null;
    buyer: { customer: CustomerKey } | { guest: Contact };
    channel: typeof Channel.Site | typeof Channel.Dashboard;
    source: OrderSource;
    placedAt: Moment;
    pickupAt: Moment;
    lines: readonly OrderLine[];
    packages: readonly OrderPackage[];
    coupons: readonly CouponKey[];
    points: number;
    payment: OrderPayment;
    state: OrderState;
    payState: PayState;
    refunds: readonly OrderRefund[];
    isChargedBack: boolean;
    customerNote: string;
    staffNotes: readonly string[];
};

const plain = {
    givenNumber: null,
    channel: Channel.Site,
    source: OrderSource.Direct,
    packages: [],
    coupons: [],
    points: 0,
    refunds: [],
    isChargedBack: false,
    customerNote: '',
    staffNotes: [],
} as const satisfies Partial<Order>;

const paidByIdeal: OrderPayment = {
    way: WayToPay.Online,
    attempts: [{ method: PayMethod.Ideal, answer: PaymentAnswer.Paid }],
};

const paidByCard: OrderPayment = {
    way: WayToPay.Online,
    attempts: [{ method: PayMethod.CreditCard, answer: PaymentAnswer.Paid }],
};

const cash: OrderPayment = { way: WayToPay.Cash };

const guestWithEmail: Contact = {
    firstName: 'Gijs',
    lastName: 'Gast',
    email: 'gijs@example.test',
    phone: '+31200000010',
};

const guestWithoutEmail: Contact = {
    firstName: 'Femke',
    lastName: '',
    email: null,
    phone: '+31200000011',
};

export const orders: readonly Order[] = [
    {
        ...plain,
        key: 'wacht-op-betaling',
        buyer: { guest: guestWithEmail },
        placedAt: { daysFromNow: 0, time: '12:05' },
        pickupAt: { daysFromNow: 1, time: '17:30' },
        lines: [
            {
                dish: 'pizza-zonnewijzer',
                amount: 1,
                choices: ['bodem-dun', 'drankje-ja', 'welk-vlierwolk'],
            },
            { dish: 'salade-boomgaard', amount: 1, choices: [] },
        ],
        payment: {
            way: WayToPay.Online,
            attempts: [{ method: PayMethod.Ideal, answer: PaymentAnswer.Open }],
        },
        state: OrderState.WaitingForPayment,
        payState: PayState.ToPay,
    },
    {
        ...plain,
        key: 'wacht-op-antwoord',
        buyer: { customer: 'bram' },
        placedAt: { daysFromNow: 0, time: '12:10' },
        pickupAt: { daysFromNow: 1, time: '17:45' },
        lines: [{ dish: 'calzone-vuurtoren', amount: 2, choices: [] }],
        payment: {
            way: WayToPay.Online,
            attempts: [
                { method: PayMethod.CreditCard, answer: PaymentAnswer.Failed },
                { method: PayMethod.Ideal, answer: PaymentAnswer.NoAnswer },
            ],
        },
        state: OrderState.WaitingForPayment,
        payState: PayState.ToPay,
    },
    {
        ...plain,
        key: 'betaling-verlopen',
        buyer: { customer: 'yara' },
        source: OrderSource.Instagram,
        placedAt: { daysFromNow: 0, time: '09:00' },
        pickupAt: { daysFromNow: 1, time: '18:00' },
        lines: [{ dish: 'burger-moestuin', amount: 2, choices: [] }],
        payment: {
            way: WayToPay.Online,
            attempts: [
                { method: PayMethod.Ideal, answer: PaymentAnswer.Cancelled },
                { method: PayMethod.Ideal, answer: PaymentAnswer.Expired },
            ],
        },
        state: OrderState.PaymentExpired,
        payState: PayState.ToPay,
    },
    {
        ...plain,
        key: 'ontvangen-online',
        buyer: { customer: 'noor' },
        source: OrderSource.GoogleBusiness,
        placedAt: { daysFromNow: 0, time: '12:20' },
        pickupAt: { daysFromNow: 1, time: '18:15' },
        lines: [
            {
                dish: 'pizza-kompas',
                amount: 1,
                choices: ['bodem-gevuld', 'beleg-kaas', 'beleg-paprika'],
            },
            { dish: 'limonade-vlierwolk', amount: 3, choices: [] },
        ],
        points: 60,
        payment: paidByIdeal,
        state: OrderState.Received,
        payState: PayState.Paid,
        customerNote: 'Graag niet te donker gebakken.',
    },
    {
        ...plain,
        key: 'ontvangen-contant',
        buyer: { guest: guestWithoutEmail },
        source: OrderSource.QrCode,
        placedAt: { daysFromNow: 0, time: '12:25' },
        pickupAt: { daysFromNow: 1, time: '12:30' },
        lines: [
            {
                dish: 'rol-noorderwind',
                amount: 1,
                choices: ['saus-peper', 'beleg-ui', 'beleg-paprika'],
            },
            { dish: 'water-bron', amount: 1, choices: [] },
        ],
        payment: cash,
        state: OrderState.Received,
        payState: PayState.ToPay,
    },
    {
        ...plain,
        key: 'ontvangen-na-te-late-betaling',
        buyer: { customer: 'bram' },
        placedAt: { daysFromNow: 0, time: '09:30' },
        pickupAt: { daysFromNow: 1, time: '19:00' },
        lines: [{ dish: 'bak-driehoog', amount: 1, choices: [] }],
        payment: {
            way: WayToPay.Online,
            attempts: [{ method: PayMethod.Ideal, answer: PaymentAnswer.Late }],
        },
        state: OrderState.Received,
        payState: PayState.Paid,
    },
    {
        ...plain,
        key: 'ontvangen-dubbel-betaald',
        buyer: { guest: guestWithEmail },
        placedAt: { daysFromNow: 0, time: '12:30' },
        pickupAt: { daysFromNow: 2, time: '16:00' },
        lines: [{ dish: 'plaatbrood-molenwiek', amount: 4, choices: [] }],
        payment: {
            way: WayToPay.Online,
            attempts: [
                { method: PayMethod.Ideal, answer: PaymentAnswer.Double },
            ],
        },
        state: OrderState.Received,
        payState: PayState.Paid,
    },
    {
        ...plain,
        key: 'ontvangen-gratis',
        buyer: { customer: 'noor' },
        placedAt: { daysFromNow: 0, time: '12:35' },
        pickupAt: { daysFromNow: 2, time: '16:15' },
        lines: [{ dish: 'taart-honingraat', amount: 1, choices: [] }],
        points: 84,
        payment: { way: WayToPay.Online, attempts: [] },
        state: OrderState.Received,
        payState: PayState.ToPay,
    },
    {
        ...plain,
        key: 'ontvangen-vooraf-besteld',
        buyer: { customer: 'noor' },
        source: OrderSource.Campaign,
        placedAt: { daysFromNow: 0, time: '12:40' },
        pickupAt: { daysFromNow: 4, time: '17:00' },
        lines: [
            { dish: 'feestschaal-lantaarn', amount: 1, choices: [] },
            { dish: 'thee-ochtendmist', amount: 6, choices: [] },
        ],
        payment: paidByCard,
        state: OrderState.Received,
        payState: PayState.Paid,
    },
    {
        ...plain,
        key: 'ontvangen-door-eigenaar',
        buyer: {
            guest: {
                firstName: 'Teun',
                lastName: 'Telefoon',
                email: null,
                phone: '+31200000012',
            },
        },
        channel: Channel.Dashboard,
        source: OrderSource.Admin,
        placedAt: { daysFromNow: 0, time: '12:45' },
        pickupAt: { daysFromNow: 1, time: '20:00' },
        lines: [
            { dish: 'gehakt-per-kilo', amount: 2, choices: [] },
            { dish: 'linnen-tas', amount: 1, choices: [] },
        ],
        payment: cash,
        state: OrderState.Received,
        payState: PayState.ToPay,
        staffNotes: ['Telefonisch besteld.'],
    },
    {
        ...plain,
        key: 'in-voorbereiding',
        buyer: { customer: 'yara' },
        source: OrderSource.SearchEngine,
        placedAt: { daysFromNow: 0, time: '12:00' },
        pickupAt: { daysFromNow: 1, time: '12:15' },
        lines: [{ dish: 'salade-boomgaard', amount: 1, choices: [] }],
        packages: [
            {
                package: 'duo',
                choices: [{ dish: 'burger-tractor', choices: ['beleg-kaas'] }],
            },
        ],
        coupons: ['procent', 'bedrag'],
        payment: paidByIdeal,
        state: OrderState.Preparing,
        payState: PayState.Paid,
        staffNotes: [
            'Belt als de parkeerplaats vol is.',
            'Extra servetten meegeven.',
        ],
    },
    {
        ...plain,
        key: 'staat-klaar',
        buyer: { guest: guestWithEmail },
        placedAt: { daysFromNow: 0, time: '12:00' },
        pickupAt: { daysFromNow: 1, time: '12:00' },
        lines: [
            {
                dish: 'kumpir-wolkenveld',
                amount: 2,
                choices: ['topping-mais', 'topping-kool', 'topping-ui'],
            },
        ],
        payment: paidByCard,
        state: OrderState.Ready,
        payState: PayState.Paid,
    },
    {
        ...plain,
        key: 'staat-klaar-contant',
        buyer: { guest: guestWithoutEmail },
        placedAt: { daysFromNow: 0, time: '12:00' },
        pickupAt: { daysFromNow: 1, time: '12:00' },
        lines: [],
        packages: [
            {
                package: 'lunch',
                choices: [{ dish: 'rol-noorderwind', choices: ['saus-geen'] }],
            },
        ],
        payment: cash,
        state: OrderState.Ready,
        payState: PayState.ToPay,
    },
    {
        ...plain,
        key: 'staat-klaar-vandaag',
        buyer: {
            guest: {
                firstName: 'Vera',
                lastName: 'Vandaag',
                email: 'vera@example.test',
                phone: '+31600000014',
            },
        },
        placedAt: { daysFromNow: 0, time: '12:00' },
        pickupAt: { daysFromNow: 0, time: '20:30' },
        lines: [{ dish: 'rol-tuinhek', amount: 1, choices: ['saus-munt'] }],
        payment: cash,
        state: OrderState.Ready,
        payState: PayState.ToPay,
    },
    {
        ...plain,
        key: 'opgehaald-online',
        buyer: { customer: 'noor' },
        source: OrderSource.Email,
        placedAt: { daysFromNow: -3, time: '14:10' },
        pickupAt: { daysFromNow: -3, time: '17:15' },
        lines: [{ dish: 'pudding-schemer', amount: 1, choices: [] }],
        packages: [
            {
                package: 'gezin',
                choices: [
                    {
                        dish: 'pizza-zonnewijzer',
                        choices: ['bodem-dik', 'beleg-ui'],
                    },
                    { dish: 'pizza-kompas', choices: ['bodem-dun'] },
                ],
            },
        ],
        payment: paidByIdeal,
        state: OrderState.PickedUp,
        payState: PayState.Paid,
    },
    {
        ...plain,
        key: 'opgehaald-contant',
        buyer: { customer: 'nieuw' },
        source: OrderSource.ReorderLink,
        placedAt: { daysFromNow: -6, time: '15:00' },
        pickupAt: { daysFromNow: -6, time: '18:30' },
        lines: [
            {
                dish: 'schaal-kampvuur',
                amount: 1,
                choices: ['schaalsaus-yoghurt', 'schaalsaus-mosterd'],
            },
            { dish: 'yoghurtdrank-sneeuw', amount: 2, choices: [] },
        ],
        coupons: ['welkom'],
        payment: cash,
        state: OrderState.PickedUp,
        payState: PayState.Paid,
    },
    {
        ...plain,
        key: 'opgehaald-deel-terugbetaald',
        buyer: { customer: 'noor' },
        placedAt: { daysFromNow: -9, time: '13:20' },
        pickupAt: { daysFromNow: -9, time: '16:45' },
        lines: [
            { dish: 'burger-tractor', amount: 2, choices: ['beleg-kaas'] },
            { dish: 'linnen-tas', amount: 1, choices: [] },
        ],
        coupons: ['alleen-gerecht'],
        payment: paidByIdeal,
        state: OrderState.PickedUp,
        payState: PayState.PartRefunded,
        refunds: [
            {
                of: {
                    kind: 'lines',
                    lines: [{ dish: 'burger-tractor', amount: 1 }],
                },
                way: RefundWay.Online,
                answer: RefundAnswer.Done,
                reason: 'Verkeerde burger meegegeven',
            },
            {
                of: { kind: 'amount', amountCents: 150 },
                way: RefundWay.Online,
                answer: RefundAnswer.Queued,
                reason: 'Tegoed voor het wachten',
            },
        ],
    },
    {
        ...plain,
        key: 'opgehaald-alles-terugbetaald',
        buyer: { guest: guestWithEmail },
        placedAt: { daysFromNow: -12, time: '16:00' },
        pickupAt: { daysFromNow: -12, time: '19:15' },
        lines: [{ dish: 'rol-tuinhek', amount: 1, choices: ['saus-munt'] }],
        payment: cash,
        state: OrderState.PickedUp,
        payState: PayState.Refunded,
        refunds: [
            {
                of: { kind: 'all' },
                way: RefundWay.ByHand,
                answer: RefundAnswer.Done,
                reason: 'De rol was koud',
            },
        ],
    },
    {
        ...plain,
        key: 'opgehaald-teruggeboekt',
        buyer: { guest: guestWithEmail },
        source: OrderSource.Referral,
        placedAt: { daysFromNow: -20, time: '17:00' },
        pickupAt: { daysFromNow: -20, time: '20:30' },
        lines: [{ dish: 'calzone-vuurtoren', amount: 1, choices: [] }],
        payment: paidByCard,
        state: OrderState.PickedUp,
        payState: PayState.ChargedBack,
        isChargedBack: true,
    },
    {
        ...plain,
        key: 'met-eigen-nummer',
        givenNumber: 90_417,
        buyer: {
            guest: {
                firstName: 'Otto',
                lastName: 'Verzonnen',
                email: 'otto@example.test',
                phone: '+31200000013',
            },
        },
        placedAt: { daysFromNow: -45, time: '15:00' },
        pickupAt: { daysFromNow: -45, time: '18:00' },
        lines: [
            {
                dish: 'pizza-zonnewijzer',
                amount: 1,
                choices: ['bodem-dik', 'beleg-ui'],
            },
        ],
        payment: cash,
        state: OrderState.PickedUp,
        payState: PayState.Paid,
    },
    {
        ...plain,
        key: 'niet-opgehaald-contant',
        buyer: { guest: guestWithoutEmail },
        source: OrderSource.Facebook,
        placedAt: { daysFromNow: -2, time: '12:30' },
        pickupAt: { daysFromNow: -2, time: '15:00' },
        lines: [{ dish: 'plaatbrood-molenwiek', amount: 2, choices: [] }],
        payment: cash,
        state: OrderState.NotPickedUp,
        payState: PayState.ToPay,
        staffNotes: ['Niet te bereiken.'],
    },
    {
        ...plain,
        key: 'niet-opgehaald-online',
        buyer: { customer: 'yara' },
        source: OrderSource.TikTok,
        placedAt: { daysFromNow: -4, time: '12:30' },
        pickupAt: { daysFromNow: -4, time: '13:30' },
        lines: [{ dish: 'thee-ochtendmist', amount: 2, choices: [] }],
        payment: paidByIdeal,
        state: OrderState.NotPickedUp,
        payState: PayState.Paid,
    },
    {
        ...plain,
        key: 'annulering-geweigerd',
        buyer: { customer: 'bram' },
        source: OrderSource.GoogleAds,
        placedAt: { daysFromNow: 0, time: '10:00' },
        pickupAt: { daysFromNow: 1, time: '14:00' },
        lines: [{ dish: 'taart-honingraat', amount: 2, choices: [] }],
        payment: paidByCard,
        state: OrderState.CancelRequested,
        payState: PayState.Paid,
        refunds: [
            {
                of: { kind: 'all' },
                way: RefundWay.Online,
                answer: RefundAnswer.Refused,
                reason: 'Klant kan niet komen',
            },
        ],
    },
    {
        ...plain,
        key: 'geannuleerd-terugbetaald',
        buyer: { customer: 'noor' },
        placedAt: { daysFromNow: -1, time: '11:00' },
        pickupAt: { daysFromNow: 1, time: '15:30' },
        lines: [{ dish: 'burger-moestuin', amount: 1, choices: [] }],
        payment: paidByIdeal,
        state: OrderState.Cancelled,
        payState: PayState.Refunded,
        refunds: [
            {
                of: { kind: 'all' },
                way: RefundWay.Online,
                answer: RefundAnswer.Done,
                reason: 'Klant vergiste zich in de dag',
            },
        ],
    },
    {
        ...plain,
        key: 'geannuleerd-niet-betaald',
        buyer: { guest: guestWithoutEmail },
        source: OrderSource.Unknown,
        placedAt: { daysFromNow: 0, time: '10:30' },
        pickupAt: { daysFromNow: 1, time: '15:45' },
        lines: [{ dish: 'rol-tuinhek', amount: 1, choices: ['saus-peper'] }],
        payment: cash,
        state: OrderState.Cancelled,
        payState: PayState.ToPay,
    },
];
