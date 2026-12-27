export interface FlowHome {
    readonly folder: string;
    readonly part: string;
}

export interface Flow {
    readonly number: number;
    readonly story: string;
    readonly tag: FlowTag;
    readonly writtenIn: readonly FlowHome[];
}

export const FlowTag = {
    PayOnline: '@pay-online',
    PayInTheShop: '@pay-in-the-shop',
    PayAgain: '@pay-again',
    LastPlace: '@last-place',
    LowerPrices: '@lower-prices',
    Preorder: '@preorder',
    OrderSteps: '@order-steps',
    RefundAndChange: '@refund-and-change',
    Printing: '@printing',
    Account: '@account',
    EverydayChanges: '@everyday-changes',
    CookieChoices: '@cookie-choices',
    Forms: '@forms',
    MenuDesigns: '@menu-designs',
} as const;

export type FlowTag = (typeof FlowTag)[keyof typeof FlowTag];

const Home = {
    Account: { folder: 'tests/e2e/account', part: 'P14' },
    Cart: { folder: 'tests/e2e/cart', part: 'P12' },
    Catalogue: { folder: 'tests/e2e/catalogue', part: 'P10' },
    Checkout: { folder: 'tests/e2e/checkout', part: 'P13' },
    Content: { folder: 'tests/e2e/content', part: 'P06' },
    Measuring: { folder: 'tests/e2e/measuring', part: 'P26' },
    Menu: { folder: 'tests/e2e/menu', part: 'P11' },
    MenuDesigns: { folder: 'tests/e2e/menu-designs', part: 'P24' },
    Messages: { folder: 'tests/e2e/messages', part: 'P20' },
    Printing: { folder: 'tests/e2e/printing', part: 'P18' },
    Requests: { folder: 'tests/e2e/requests', part: 'P22' },
    Settings: { folder: 'tests/e2e/settings', part: 'P28' },
    StaffOrders: { folder: 'tests/e2e/staff-orders', part: 'P16' },
    Telegram: { folder: 'tests/telegram', part: 'P17' },
} as const satisfies Readonly<Record<string, FlowHome>>;

export const FLOWS: readonly Flow[] = [
    {
        number: 1,
        story: 'Order a dish with a required choice and a paid extra; pay online; the order page says paid.',
        tag: FlowTag.PayOnline,
        writtenIn: [Home.Checkout],
    },
    {
        number: 2,
        story: 'The same with paying in the shop, without an email address: the page says that no message comes and gives the link to keep, and staff read that they must call.',
        tag: FlowTag.PayInTheShop,
        writtenIn: [Home.Checkout, Home.Messages],
    },
    {
        number: 3,
        story: 'A payment that fails, is paid again, and is paid after the hold ended. The dishes stay in the cart, and "Bestelling wijzigen" opens them again.',
        tag: FlowTag.PayAgain,
        writtenIn: [Home.Checkout],
    },
    {
        number: 4,
        story: 'Two people take the last place, and the last portion.',
        tag: FlowTag.LastPlace,
        writtenIn: [Home.Checkout],
    },
    {
        number: 5,
        story: 'A package, a coupon with each of its conditions, points and the welcome offer; each refusal with its text.',
        tag: FlowTag.LowerPrices,
        writtenIn: [Home.Cart],
    },
    {
        number: 6,
        story: 'A preorder dish, and one for another day.',
        tag: FlowTag.Preorder,
        writtenIn: [Home.Checkout],
    },
    {
        number: 7,
        story: 'New order to picked up, delayed, not picked up, and cancelled with a refund, in the dashboard and in Telegram; several orders at once; a wrong step put right.',
        tag: FlowTag.OrderSteps,
        writtenIn: [Home.StaffOrders, Home.Telegram],
    },
    {
        number: 8,
        story: 'Refund one dish; enter an order; change a paid order.',
        tag: FlowTag.RefundAndChange,
        writtenIn: [Home.StaffOrders],
    },
    {
        number: 9,
        story: 'Print, print again, and a printer that does not answer.',
        tag: FlowTag.Printing,
        writtenIn: [Home.Printing],
    },
    {
        number: 10,
        story: 'New account, sign-in link, Google, another email address and its undo, order again, saved dishes, allergens.',
        tag: FlowTag.Account,
        writtenIn: [Home.Account, Home.Menu],
    },
    {
        number: 11,
        story: "The owner's ten everyday changes.",
        tag: FlowTag.EverydayChanges,
        writtenIn: [Home.Catalogue, Home.Content, Home.Settings],
    },
    {
        number: 12,
        story: 'Cookie choices, and what is loaded after each.',
        tag: FlowTag.CookieChoices,
        writtenIn: [Home.Measuring],
    },
    {
        number: 13,
        story: 'Catering, contact and newsletter.',
        tag: FlowTag.Forms,
        writtenIn: [Home.Requests],
    },
    {
        number: 14,
        story: 'The six menu designs and their files.',
        tag: FlowTag.MenuDesigns,
        writtenIn: [Home.MenuDesigns],
    },
];
