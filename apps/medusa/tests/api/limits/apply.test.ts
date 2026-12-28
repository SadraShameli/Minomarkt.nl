import { EventEmitter } from 'node:events';

import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { Modules } from '@medusajs/framework/utils';
import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { applyLimits, limitsOf } from '~/api/limits/apply';
import { findRule, RULES } from '~/api/rules/index';
import { Access, Method, ProofPlace } from '~/api/rules/types';
import type { Address, Rule } from '~/api/rules/types';

const SITE_KEY = 'invented-site-key-with-enough-characters';
const VISITOR = '192.0.2.1';
const PROXY_VISITOR = '198.51.100.7';

const { counts, ways } = vi.hoisted(() => ({
    counts: new Map<string, number>(),
    ways: { hasCounter: true },
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({ SITE_KEY }),
}));

vi.mock('~/api/limits/count', () => {
    const keyOf = (name: LimitName, subject: string) => `${name}|${subject}`;
    const answer = (allowed: boolean) => ({
        allowed,
        waitSeconds: allowed ? 0 : 42,
    });
    const answerWithoutCounter = (name: LimitName) =>
        answer(LIMITS[name].withoutCounter === 'let_through');
    const change = (key: string, by: number) => {
        counts.set(key, (counts.get(key) ?? 0) + by);
        return counts.get(key) ?? 0;
    };
    return {
        answerWithoutCounter,
        countAttempt: (name: LimitName, subject: string) =>
            Promise.resolve(
                ways.hasCounter
                    ? answer(
                          change(keyOf(name, subject), 1) <=
                              LIMITS[name].number,
                      )
                    : answerWithoutCounter(name),
            ),
        giveBackAttempt: (name: LimitName, subject: string) =>
            Promise.resolve(void change(keyOf(name, subject), -1)),
        isReached: (name: LimitName, subject: string) =>
            Promise.resolve(
                answer(
                    (counts.get(keyOf(name, subject)) ?? 0) <
                        LIMITS[name].number,
                ),
            ),
    };
});

const { requireMonthRoom } = vi.hoisted(() => ({ requireMonthRoom: vi.fn() }));

vi.mock('~/workflows/messages/tell-mail-limit', () => ({ requireMonthRoom }));

interface Asked {
    readonly address?: string;
    readonly body?: Readonly<Record<string, unknown>>;
    readonly customerId?: string;
    readonly headers?: Readonly<Record<string, string>>;
    readonly query?: Readonly<Record<string, string>>;
    readonly staffId?: string;
}

const fromSite = { 'x-site-key': SITE_KEY, 'x-visitor-ip': VISITOR };

const services: Readonly<Record<string, object>> = {
    [Modules.CUSTOMER]: {
        retrieveCustomer: () =>
            Promise.resolve({ email: 'Customer@example.test' }),
    },
};

class Answer extends EventEmitter {
    public body: unknown;
    public readonly headers = new Map<string, string>();
    public statusCode = 200;

    public json(body: unknown): this {
        this.body = body;
        this.emit('finish');
        return this;
    }

    public set(name: string, value: string): this {
        this.headers.set(name, value);
        return this;
    }

    public status(code: number): this {
        this.statusCode = code;
        return this;
    }
}

function requestOf(rule: Rule, asked: Asked): MedusaRequest {
    const headers: Readonly<Record<string, string>> = asked.headers ?? fromSite;
    return {
        body: asked.body ?? {},
        get: (name: string) => headers[name],
        ip: PROXY_VISITOR,
        originalUrl: asked.address ?? rule.address,
        query: asked.query ?? {},
        scope: { resolve: (name: string) => services[name] },
    } as unknown as MedusaRequest;
}

async function ask(rule: Rule, asked: Asked = {}) {
    const response = new Answer();
    const goesOn = await applyLimits({
        customerId: asked.customerId,
        request: requestOf(rule, asked),
        response: response as unknown as MedusaResponse,
        rule,
        staffId: asked.staffId,
    });
    return { goesOn, response };
}

async function askAndAnswer(rule: Rule, status: number, asked: Asked = {}) {
    const { goesOn, response } = await ask(rule, asked);
    if (goesOn) {
        response.status(status).json({});
    }
    return goesOn;
}

function siteRule(
    address: Address,
    limit: readonly LimitName[],
    method: Method = Method.Post,
): Rule {
    return { address, limit, method, role: Access.Site };
}

function countOf(name: LimitName, subject: string): number {
    return counts.get(`${name}|${subject}`) ?? 0;
}

beforeEach(() => {
    counts.clear();
    ways.hasCounter = true;
    requireMonthRoom.mockReset().mockResolvedValue(undefined);
});

const CART = '/store/shop/cart/cart_1';
const ORDER = '/store/shop/orders/1001';
const ACCOUNT = '/store/shop/account';

const EXPECTED: readonly (readonly [string, string, readonly LimitName[]])[] = [
    ['POST', '/store/shop/cart', [LimitName.CartStart]],
    ['POST', `${CART}/packages`, [LimitName.CartPackage]],
    ['POST', `${CART}/packages/one`, [LimitName.CartChange]],
    ['DELETE', `${CART}/packages/one`, [LimitName.CartChange]],
    ['POST', `${CART}/coupon`, [LimitName.CartCoupon]],
    ['DELETE', `${CART}/coupon`, [LimitName.CartCoupon]],
    ['POST', `${CART}/welcome`, [LimitName.CartCoupon]],
    ['POST', `${CART}/dishes`, [LimitName.CartChange]],
    ['POST', `${CART}/lines/one`, [LimitName.CartChange]],
    ['DELETE', `${CART}/lines/one`, [LimitName.CartChange]],
    ['POST', `${CART}/lines/one/restore`, [LimitName.CartChange]],
    ['POST', `${CART}/points`, [LimitName.CartChange]],
    ['POST', `${CART}/visit`, [LimitName.CartChange]],
    ['POST', `${CART}/details`, [LimitName.CartChange]],
    ['GET', '/store/shop/me/dishes', [LimitName.CartChange]],
    ['POST', '/store/shop/me/dishes', [LimitName.CartChange]],
    ['GET', '/store/shop/me/allergens', [LimitName.CartChange]],
    ['POST', '/store/shop/me/allergens', [LimitName.CartChange]],
    ['POST', `${CART}/place`, [LimitName.CheckoutSubmit]],
    ['POST', '/store/shop/reviews', [LimitName.ProductReview]],
    ['POST', '/store/shop/requests', [LimitName.SiteForm]],
    ['POST', '/store/shop/newsletter', [LimitName.SiteForm]],
    ['POST', '/store/shop/stock-alerts', [LimitName.SiteForm]],
    ['POST', '/store/shop/stock-alerts/confirm', [LimitName.SiteForm]],
    ['POST', '/store/shop/stock-alerts/stop', [LimitName.SiteForm]],
    [
        'POST',
        '/store/shop/privacy',
        [LimitName.SiteForm, LimitName.MagicLinkEmailTotal],
    ],
    ['POST', '/store/shop/privacy/confirm', [LimitName.SiteForm]],
    ['POST', '/store/shop/privacy/file', [LimitName.SiteForm]],
    ['POST', '/store/shop/mailbox/confirm', [LimitName.SiteForm]],
    ['GET', '/store/shop/requests/challenge', [LimitName.FormStart]],
    ['POST', '/store/shop/requests/start', [LimitName.FormStart]],
    [
        'POST',
        `${ACCOUNT}/sign-in`,
        [LimitName.LoginIp, LimitName.LoginUser, LimitName.LoginUserTotal],
    ],
    [
        'POST',
        '/auth/user/emailpass',
        [LimitName.LoginIp, LimitName.LoginUser, LimitName.LoginUserTotal],
    ],
    [
        'POST',
        `${ACCOUNT}/password/change`,
        [
            LimitName.LoginUser,
            LimitName.LoginUserTotal,
            LimitName.PasswordChange,
        ],
    ],
    [
        'POST',
        `${ACCOUNT}/password`,
        [
            LimitName.LostPasswordIp,
            LimitName.LostPasswordIdentifier,
            LimitName.LostPasswordIdentifierTotal,
            LimitName.MagicLinkIpDay,
        ],
    ],
    [
        'POST',
        '/auth/user/emailpass/reset-password',
        [
            LimitName.LostPasswordIp,
            LimitName.LostPasswordIdentifier,
            LimitName.LostPasswordIdentifierTotal,
        ],
    ],
    ['POST', '/auth/user/emailpass/register', [LimitName.RegisterIp]],
    ['POST', `${ACCOUNT}/google/finish`, [LimitName.GoogleSignInIp]],
    ['POST', `${ORDER}/again`, [LimitName.Reorder]],
    ['POST', `${ORDER}/pay`, [LimitName.Reorder]],
    ['POST', `${ORDER}/way`, [LimitName.Reorder]],
    ['POST', `${ORDER}/cancel`, [LimitName.Reorder]],
    ['POST', `${ORDER}/change`, [LimitName.Reorder]],
    [
        'POST',
        `${ACCOUNT}/link`,
        [
            LimitName.MagicLinkIp,
            LimitName.MagicLinkEmail,
            LimitName.MagicLinkEmailTotal,
            LimitName.MagicLinkIpDay,
        ],
    ],
    [
        'POST',
        '/store/shop/me/claim',
        [LimitName.MagicLinkEmail, LimitName.MagicLinkEmailTotal],
    ],
    [
        'POST',
        `${ACCOUNT}/email`,
        [
            LimitName.EmailChange,
            LimitName.LoginUser,
            LimitName.LoginUserTotal,
            LimitName.MagicLinkEmail,
            LimitName.MagicLinkEmailTotal,
        ],
    ],
    [
        'POST',
        '/webhooks/telegram/orders',
        [LimitName.ChatWebhookVolume, LimitName.ChatWebhookAuthFail],
    ],
    ['POST', '/webhooks/brevo', [LimitName.NewsletterWebhook]],
    ['GET', '/store/shop/menu', [LimitName.ProductOptions]],
    ['GET', '/store/shop/menu/now', [LimitName.MenuNow]],
    ['GET', '/store/shop/reviews', [LimitName.ProductOptions]],
    ['GET', '/store/shop/postcode', [LimitName.Postcode]],
    ['GET', '/store/shop/pickup', [LimitName.PickupSlots]],
    ['GET', '/store/shop/cart/one/checkout', [LimitName.PickupSlots]],
    ['POST', '/store/shop/refusals', [LimitName.MeasuringRefusal]],
    ['GET', '/store/shop/search', [LimitName.OwnSearch]],
    ['POST', '/store/shop/search/words', [LimitName.OwnSearch]],
    ['POST', '/admin/shop/people/find', [LimitName.AdminPersonalData]],
    ['POST', '/admin/shop/people/export', [LimitName.AdminPersonalData]],
    ['POST', '/admin/shop/requests/one/read', [LimitName.AdminPersonalData]],
    ['GET', '/admin/customer-groups', [LimitName.AdminPersonList]],
    ['GET', '/admin/customer-groups/one', [LimitName.AdminPersonList]],
    ['GET', '/admin/customers', [LimitName.AdminPersonList]],
    ['GET', '/admin/orders', [LimitName.AdminPersonList]],
];

const ONLY_LOOKING = [
    '/admin/shop/dishes/one/preview',
    '/admin/shop/orders/one/change/preview',
    '/admin/shop/orders/one/refund/preview',
    '/admin/shop/orders/preview',
    '/admin/shop/packages/price',
] as const;

const AUTOMATIC: readonly LimitName[] = [
    LimitName.AdminInteraction,
    LimitName.AdminOwnRefresh,
    LimitName.AdminPersonList,
    LimitName.AdminPersonalData,
    LimitName.CounterWork,
    LimitName.CounterView,
];

const COUNTED_IN_THE_WORK: readonly LimitName[] = [
    LimitName.AccountMailTotal,
    LimitName.DoubtfulFormMail,
    LimitName.DoubtfulNewsletterEntry,
    LimitName.FormMailTotal,
    LimitName.FormReceipt,
    LimitName.NewAddressMailIp,
    LimitName.NewAddressMailTotal,
    LimitName.NewsletterInvite,
    LimitName.NewsletterInviteTotal,
    LimitName.PagePassword,
    LimitName.StaffPasswordMail,
    LimitName.UnknownPayment,
];

describe('the limits of every address', () => {
    it.each(EXPECTED)('%s %s has %j', (method, address, limits) => {
        expect(
            [...(findRule(method, address)?.limit ?? [])].toSorted(),
        ).toEqual([...limits].toSorted());
    });

    it('uses every limit that the work does not count itself', () => {
        const used = new Set([
            ...EXPECTED.flatMap((row) => row[2]),
            ...AUTOMATIC,
        ]);
        const others = Object.values(LimitName).filter(
            (name) => !used.has(name),
        );
        expect(others.toSorted()).toEqual(COUNTED_IN_THE_WORK.toSorted());
    });

    it('has no rule with a limit that is not in the table', () => {
        const known = new Set([
            ...EXPECTED.map(([method, address]) => findRule(method, address)),
            ...ONLY_LOOKING.map((address) => findRule('POST', address)),
        ]);
        expect(RULES.filter((rule) => rule.limit && !known.has(rule))).toEqual(
            [],
        );
    });
});

describe('a visitor who asked all links of a day', () => {
    const link = findRule('POST', `${ACCOUNT}/link`);
    const { number } = LIMITS[LimitName.MagicLinkIpDay];

    async function askLink(email: string) {
        if (link === null) {
            throw new Error('Nobody can ask a link');
        }
        return ask(link, { body: { email } });
    }

    beforeEach(() => {
        counts.set(`${LimitName.MagicLinkIpDay}|${VISITOR}`, number);
    });

    it('uses up nothing of the next address', async () => {
        const { goesOn, response } = await askLink('noor@example.test');
        expect(goesOn).toBe(false);
        expect(response.body).toMatchObject({
            code: 'too_many_attempts',
            values: { limit: LimitName.MagicLinkIpDay },
        });
        expect(
            countOf(LimitName.MagicLinkEmailTotal, 'noor@example.test'),
        ).toBe(0);
    });

    it('hears of the month when that is used up too', async () => {
        const month = new Error('The month has no room');
        requireMonthRoom.mockRejectedValue(month);
        await expect(askLink('noor@example.test')).rejects.toBe(month);
    });
});

describe('who is counted', () => {
    const rule = siteRule('/store/shop/cart', [LimitName.CartStart]);

    it('counts the visitor that the site names', async () => {
        expect((await ask(rule)).goesOn).toBe(true);
        expect(countOf(LimitName.CartStart, VISITOR)).toBe(1);
    });

    it('changes nothing for a made-up visitor on the staff address', async () => {
        const reset: Rule = {
            address: '/auth/user/emailpass/reset-password',
            limit: [LimitName.LostPasswordIp],
            method: Method.Post,
            role: Access.StaffSignIn,
        };
        for (const made of ['203.0.113.1', '203.0.113.2']) {
            await ask(reset, { headers: { 'x-visitor-ip': made } });
        }
        expect(
            countOf(LimitName.LostPasswordIp, `staff|${PROXY_VISITOR}`),
        ).toBe(2);
        expect(counts.size).toBe(1);
    });

    it('does not count a page that the site makes for its cache', async () => {
        const menu = siteRule(
            '/store/shop/menu',
            [LimitName.ProductOptions],
            Method.Get,
        );
        const headers = { 'x-site-key': SITE_KEY };
        expect((await ask(menu, { headers })).goesOn).toBe(true);
        expect(counts.size).toBe(0);
    });

    it('refuses a sign-in without a visitor', async () => {
        const link = siteRule('/store/shop/account/link', [
            LimitName.MagicLinkIp,
        ]);
        const headers = { 'x-site-key': SITE_KEY };
        expect((await ask(link, { headers })).goesOn).toBe(false);
    });

    it('counts each form apart, and no made-up form', async () => {
        const address = '/store/shop/requests';
        const requests = siteRule(address, [LimitName.SiteForm]);
        for (const form of ['catering', 'contact', 'one', 'two']) {
            await ask(requests, { body: { form } });
        }
        const subject = `${VISITOR}|${address}`;
        expect(countOf(LimitName.SiteForm, `${subject}|catering`)).toBe(1);
        expect(countOf(LimitName.SiteForm, `${subject}|contact`)).toBe(1);
        expect(countOf(LimitName.SiteForm, subject)).toBe(2);
    });

    it('uses the own address of a customer, whatever the call says', async () => {
        const claim: Rule = {
            address: '/store/shop/me/claim',
            limit: [LimitName.MagicLinkEmailTotal],
            method: Method.Post,
            role: Access.Customer,
        };
        await ask(claim, {
            body: { email: 'other@example.test' },
            customerId: 'cus_1',
        });
        expect(
            countOf(LimitName.MagicLinkEmailTotal, 'customer@example.test'),
        ).toBe(1);
    });

    it('counts a change of address for the customer and the new address', async () => {
        const change: Rule = {
            address: '/store/shop/account/email',
            limit: [
                LimitName.EmailChange,
                LimitName.MagicLinkEmail,
                LimitName.MagicLinkEmailTotal,
            ],
            method: Method.Post,
            role: Access.Customer,
        };
        await ask(change, {
            body: { email: ' New@example.test ' },
            customerId: 'cus_1',
        });
        expect(countOf(LimitName.EmailChange, 'cus_1')).toBe(1);
        expect(
            countOf(LimitName.MagicLinkEmail, `${VISITOR}|new@example.test`),
        ).toBe(1);
        expect(countOf(LimitName.MagicLinkEmailTotal, 'new@example.test')).toBe(
            1,
        );
    });

    it('reads the identifier of a staff password link', async () => {
        const reset: Rule = {
            address: '/auth/user/emailpass/reset-password',
            limit: [LimitName.LostPasswordIdentifierTotal],
            method: Method.Post,
            role: Access.StaffSignIn,
        };
        await ask(reset, {
            body: {
                email: 'made@example.test',
                identifier: 'staff@example.test',
            },
        });
        expect(
            countOf(
                LimitName.LostPasswordIdentifierTotal,
                'staff|staff@example.test',
            ),
        ).toBe(1);
    });
});

describe('a refusal', () => {
    it('is 429 with the limit and the time to wait', async () => {
        const rule = siteRule('/store/shop/reviews', [LimitName.ProductReview]);
        for (let turn = 0; turn < 5; turn += 1) {
            expect((await ask(rule)).goesOn).toBe(true);
        }
        const { goesOn, response } = await ask(rule);
        expect(goesOn).toBe(false);
        expect(response.statusCode).toBe(429);
        expect(response.headers.get('Retry-After')).toBe('42');
        expect(response.body).toEqual({
            code: 'too_many_attempts',
            values: { limit: LimitName.ProductReview, waitSeconds: 42 },
        });
    });

    it("has a sentence for Medusa's own sign-in page", async () => {
        const headers = {};
        const body = { email: 'staff@example.test' };
        const signIn: Rule = {
            address: '/auth/user/emailpass',
            limit: [LimitName.LoginIp, LimitName.LoginUser],
            method: Method.Post,
            role: Access.StaffSignIn,
        };
        for (let turn = 0; turn < 5; turn += 1) {
            await askAndAnswer(signIn, 401, { body, headers });
        }
        const { response } = await ask(signIn, { body, headers });
        expect(response.statusCode).toBe(429);
        expect(response.body).toMatchObject({
            code: 'too_many_attempts',
            message:
                'Te veel inlogpogingen. Probeer het over een paar minuten opnieuw.',
        });
    });

    it('follows the column when there is no counter', async () => {
        ways.hasCounter = false;
        const cart = siteRule('/store/shop/cart', [LimitName.CartStart]);
        const link = siteRule('/store/shop/account/link', [
            LimitName.MagicLinkIp,
        ]);
        expect((await ask(cart)).goesOn).toBe(true);
        expect((await ask(link)).goesOn).toBe(false);
    });
});

describe('signing in', () => {
    const ACCOUNT_NAME = 'customer|customer@example.test';
    const rule = siteRule('/store/shop/account/sign-in', [
        LimitName.LoginIp,
        LimitName.LoginUser,
        LimitName.LoginUserTotal,
    ]);
    const body = { email: 'Customer@example.test' };
    const elsewhere = (place: number) => ({
        ...fromSite,
        'x-visitor-ip': `203.0.113.${place}`,
    });

    it('does not count a right password', async () => {
        for (let turn = 0; turn < 30; turn += 1) {
            expect(await askAndAnswer(rule, 200, { body })).toBe(true);
        }
        expect(countOf(LimitName.LoginUser, `${VISITOR}|${ACCOUNT_NAME}`)).toBe(
            0,
        );
    });

    it('refuses the sixth try of one visitor, not the customer', async () => {
        for (let turn = 0; turn < 5; turn += 1) {
            expect(await askAndAnswer(rule, 401, { body })).toBe(true);
        }
        expect(await askAndAnswer(rule, 401, { body })).toBe(false);
        expect(countOf(LimitName.LoginUser, `${VISITOR}|${ACCOUNT_NAME}`)).toBe(
            5,
        );
        expect(countOf(LimitName.LoginUserTotal, ACCOUNT_NAME)).toBe(5);
        expect(countOf(LimitName.LoginIp, VISITOR)).toBe(5);
        const headers = elsewhere(9);
        expect(await askAndAnswer(rule, 200, { body, headers })).toBe(true);
    });

    it('stops guessing one account from many places', async () => {
        const { number } = LIMITS[LimitName.LoginUserTotal];
        for (let turn = 0; turn < number; turn += 1) {
            const headers = elsewhere(Math.floor(turn / 5));
            expect(await askAndAnswer(rule, 401, { body, headers })).toBe(true);
        }
        const headers = elsewhere(250);
        expect(await askAndAnswer(rule, 401, { body, headers })).toBe(false);
    });

    it('gives a customer no name that counts for staff', async () => {
        await ask(rule, { body: { email: 'staff|owner@example.test' } });
        expect(
            countOf(LimitName.LoginUserTotal, 'staff|owner@example.test'),
        ).toBe(0);
    });

    it('counts staff apart from customers', async () => {
        for (let turn = 0; turn < 20; turn += 1) {
            await askAndAnswer(rule, 401, {
                body: { email: `${turn % 4}@example.test` },
                headers: { ...fromSite, 'x-visitor-ip': PROXY_VISITOR },
            });
        }
        const staff: Rule = {
            address: '/auth/user/emailpass',
            limit: rule.limit ?? [],
            method: Method.Post,
            role: Access.StaffSignIn,
        };
        const asked = { body: { email: '0@example.test' }, headers: {} };
        expect(await askAndAnswer(staff, 200, asked)).toBe(true);
    });

    it('counts the typed account for a customer who is signed in', async () => {
        await askAndAnswer(rule, 401, {
            body: { email: 'other@example.test' },
            customerId: 'cus_1',
        });
        expect(
            countOf(
                LimitName.LoginUser,
                `${VISITOR}|customer|other@example.test`,
            ),
        ).toBe(1);
    });

    it('refuses the sixth of many tries at the same moment', async () => {
        const tries = await Promise.all(
            Array.from({ length: 12 }, () => ask(rule, { body })),
        );
        expect(tries.filter(({ goesOn }) => goesOn)).toHaveLength(5);
    });
});

describe('asking a link by mail', () => {
    it.each([
        ['link', LimitName.MagicLinkEmail, LimitName.MagicLinkEmailTotal],
        [
            'password',
            LimitName.LostPasswordIdentifier,
            LimitName.LostPasswordIdentifierTotal,
        ],
    ] as const)(
        'account/%s leaves room for the owner of the address',
        async (path, own, total) => {
            const rule = siteRule(`/store/shop/account/${path}`, [own, total]);
            const askFrom = async (visitor: string, times: number) => {
                const passed: boolean[] = [];
                for (let turn = 0; turn < times; turn += 1) {
                    passed.push(
                        await askAndAnswer(rule, 200, {
                            body: { email: 'customer@example.test' },
                            headers: { ...fromSite, 'x-visitor-ip': visitor },
                        }),
                    );
                }
                return passed.filter(Boolean).length;
            };
            expect(await askFrom('203.0.113.1', 30)).toBe(5);
            expect(await askFrom('203.0.113.2', 1)).toBe(1);
            expect(await askFrom('203.0.113.3', 30)).toBe(5);
            expect(await askFrom('203.0.113.4', 30)).toBe(4);
            expect(await askFrom('203.0.113.5', 1)).toBe(0);
        },
    );
});

describe('placing an order', () => {
    const rule = siteRule('/store/shop/cart/:id/place', [
        LimitName.CheckoutSubmit,
    ]);

    it('counts an order and not a form with a mistake', async () => {
        for (let turn = 0; turn < 10; turn += 1) {
            expect(await askAndAnswer(rule, 400)).toBe(true);
        }
        expect(countOf(LimitName.CheckoutSubmit, VISITOR)).toBe(0);
        for (let turn = 0; turn < 5; turn += 1) {
            expect(await askAndAnswer(rule, 200)).toBe(true);
        }
        expect(await askAndAnswer(rule, 200)).toBe(false);
    });
});

describe('a machine address', () => {
    const secret = 'x-telegram-bot-api-secret-token';
    const rule: Rule = {
        address: '/webhooks/telegram/:channel',
        limit: [LimitName.ChatWebhookVolume, LimitName.ChatWebhookAuthFail],
        method: Method.Post,
        proof: { name: secret, place: ProofPlace.Header },
        role: Access.Machine,
    };
    const telegram = { ...fromSite, 'x-visitor-ip': '203.0.113.5' };

    it('leaves Telegram free after ten wrong secrets from elsewhere', async () => {
        for (let turn = 0; turn < 10; turn += 1) {
            expect(await askAndAnswer(rule, 401)).toBe(true);
        }
        expect(await askAndAnswer(rule, 401)).toBe(false);
        expect(await askAndAnswer(rule, 200, { headers: telegram })).toBe(true);
    });

    it('lets many right messages through at the same moment', async () => {
        const messages = await Promise.all(
            Array.from({ length: 40 }, () => ask(rule, { headers: telegram })),
        );
        expect(messages.every(({ goesOn }) => goesOn)).toBe(true);
    });

    it('counts by the proof when no visitor is known', async () => {
        const wrong = { 'x-site-key': SITE_KEY, [secret]: 'wrong' };
        for (let turn = 0; turn < 10; turn += 1) {
            await askAndAnswer(rule, 401, { headers: wrong });
        }
        expect(await askAndAnswer(rule, 401, { headers: wrong })).toBe(false);
        const right = { 'x-site-key': SITE_KEY, [secret]: 'right' };
        expect(await askAndAnswer(rule, 200, { headers: right })).toBe(true);
    });
});

describe('the dashboard', () => {
    const board: Rule = {
        address: '/admin/shop/board',
        method: Method.Get,
        role: Access.Staff,
        view: true,
    };
    const save: Rule = {
        address: '/admin/shop/settings/:group',
        method: Method.Post,
        role: Access.Owner,
    };
    const request: Rule = {
        address: '/admin/shop/requests/:id',
        method: Method.Get,
        role: Access.Staff,
        view: true,
    };
    const find: Rule = {
        address: '/admin/shop/people/find',
        limit: [LimitName.AdminPersonalData],
        method: Method.Post,
        role: Access.Staff,
    };

    function limits(rule: Rule, headers: Asked['headers'] = {}) {
        return limitsOf({ request: requestOf(rule, { headers }), rule });
    }

    it('counts every change and every view by itself', () => {
        expect(limits(save)).toEqual([LimitName.AdminInteraction]);
        expect(limits(request)).toEqual([LimitName.AdminPersonalData]);
        expect(limits(board)).toEqual([LimitName.CounterView]);
    });

    it.each(ONLY_LOOKING)('counts nothing at %s', async (address) => {
        const rule = findRule('POST', address);
        if (rule === null) {
            throw new Error(`No rule for ${address}`);
        }
        expect(rule.role).toBe(Access.Owner);
        for (let turn = 0; turn < 60; turn += 1) {
            const { goesOn } = await ask(rule, { staffId: 'staff_1' });
            expect(goesOn).toBe(true);
        }
        expect(counts.size).toBe(0);
    });

    it.each([
        '/admin/shop/orders',
        '/admin/shop/orders/one/change',
        '/admin/shop/orders/one/refund',
        '/admin/shop/packages/one',
    ])('still counts the work itself at %s', (address) => {
        const rule = findRule('POST', address);
        expect(rule && limits(rule)).toEqual([LimitName.AdminInteraction]);
    });

    it('counts a refresh that the page makes by itself more widely', () => {
        expect(limits(request, { 'x-own-refresh': '1' })).toEqual([
            LimitName.AdminOwnRefresh,
        ]);
        expect(limits(save, { 'x-own-refresh': '1' })).toEqual([
            LimitName.AdminInteraction,
        ]);
    });

    it('counts a search that is sent as a change once, as a view', async () => {
        expect(limits(find)).toEqual([LimitName.AdminPersonalData]);
        expect(limits(find, { 'x-own-refresh': '1' })).toEqual([
            LimitName.AdminPersonalData,
        ]);
        for (let turn = 0; turn < 20; turn += 1) {
            const { goesOn } = await ask(find, { staffId: 'staff_1' });
            expect(goesOn).toBe(true);
        }
        expect((await ask(find, { staffId: 'staff_1' })).goesOn).toBe(false);
    });

    it('counts per person and screen', async () => {
        for (let turn = 0; turn < 20; turn += 1) {
            await ask(request, { staffId: 'staff_1' });
        }
        expect((await ask(request, { staffId: 'staff_1' })).goesOn).toBe(false);
        expect((await ask(request, { staffId: 'staff_2' })).goesOn).toBe(true);
    });

    it('refuses a view without a person', async () => {
        expect((await ask(request)).goesOn).toBe(false);
    });
});

describe('a busy counter', () => {
    it.each([
        ['POST', '/admin/shop/orders/one/step'],
        ['POST', '/admin/shop/orders/one/delay'],
        ['POST', '/admin/shop/orders/one/cancel'],
        ['POST', '/admin/shop/orders/one/move'],
        ['POST', '/admin/shop/orders/one/notes'],
        ['POST', '/admin/shop/orders/steps'],
        ['POST', '/admin/shop/orders/hand-over'],
        ['POST', '/admin/shop/availability'],
        ['POST', '/admin/shop/printing/jobs'],
        ['POST', '/admin/shop/printing/jobs/one/release'],
        ['POST', '/admin/shop/confirmations/cancel'],
        ['GET', '/admin/shop/board'],
        ['GET', '/admin/shop/orders/one'],
        ['GET', '/admin/shop/printing/board'],
    ])('never meets a limit at %s %s', async (method, address) => {
        const rule = findRule(method, address);
        if (rule === null) {
            throw new Error(`No rule for ${address}`);
        }
        for (let turn = 0; turn < 60; turn += 1) {
            const { goesOn } = await ask(rule, { staffId: 'staff_1' });
            expect(goesOn).toBe(true);
        }
    });

    it('does not meet the limit of refreshes with several tablets', async () => {
        const rule = findRule('GET', '/admin/shop/board');
        for (let turn = 0; rule !== null && turn < 200; turn += 1) {
            const { goesOn } = await ask(rule, {
                headers: { 'x-own-refresh': '1' },
                staffId: 'staff_1',
            });
            expect(goesOn).toBe(true);
        }
        expect.hasAssertions();
    });

    it('may search orders 60 times a minute, as a list of people', async () => {
        const rule = findRule('GET', '/admin/shop/orders/search');
        expect(
            rule && limitsOf({ request: requestOf(rule, {}), rule }),
        ).toEqual([LimitName.AdminPersonList]);
    });
});
