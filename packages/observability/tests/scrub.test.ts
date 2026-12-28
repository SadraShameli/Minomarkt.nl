import type { BunOptions, ErrorEvent as ErrorReport } from '@sentry/bun';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    cleanAddress,
    cleanLogLine,
    cleanReport,
    cleanSpan,
    cleanText,
    codeOf,
    holdsData,
    limitOf,
    reportOptions,
    visitorAddress,
    withAbsoluteFilename,
} from '../src/scrub.ts';

type SpanReport = Parameters<NonNullable<BunOptions['beforeSendSpan']>>[0];

const PRIVATE = {
    address: 'Verzonnenstraat 12',
    arabic: 'سمير المثال',
    cookie: 'invented-session-value',
    email: 'noor.voorbeeld@example.test',
    key: 'inventedKey0123456789abcdef',
    name: 'Noor van Voorbeeld',
    persian: 'متن پنهان کتاب',
    phone: '06 12 34 56 78',
} as const;
const VISITOR = '192.0.2.44';

function reportWith(more: Partial<ErrorReport> = {}): ErrorReport {
    return { event_id: 'invented', type: undefined, ...more };
}

function spanWith(more: Partial<SpanReport> = {}): SpanReport {
    return {
        attributes: {},
        is_segment: true,
        name: 'GET /:locale/menu',
        span_id: 'invented',
        start_timestamp: 1,
        status: 'ok',
        trace_id: 'invented',
        ...more,
    };
}

const FULL = reportWith({
    breadcrumbs: [{ message: PRIVATE.name }],
    contexts: {
        app: { app_name: PRIVATE.name },
        runtime: { name: 'bun', version: '1.5.0' },
    },
    exception: {
        values: [
            {
                stacktrace: {
                    frames: [
                        {
                            context_line: PRIVATE.name,
                            filename: 'app:///.next/server/a.js?key=1',
                            function: 'openMenu',
                            lineno: 12,
                            vars: { phone: PRIVATE.phone },
                        },
                    ],
                },
                type: 'TypeError',
                value: [PRIVATE.persian, PRIVATE.arabic, PRIVATE.email].join(
                    ', ',
                ),
            },
        ],
    },
    extra: { body: PRIVATE.address },
    logentry: { message: PRIVATE.phone, params: [PRIVATE.name] },
    message: PRIVATE.name,
    release: '20261227-0123abc',
    request: {
        cookies: { session: PRIVATE.cookie },
        data: PRIVATE.name,
        headers: { cookie: PRIVATE.cookie },
        method: 'POST',
        query_string: `q=${PRIVATE.persian}`,
        url: `https://shop.example.test/menu?q=${PRIVATE.persian}`,
    },
    sdkProcessingMetadata: {
        dynamicSamplingContext: {
            public_key: 'invented',
            trace_id: 'invented',
            transaction: `GET /${PRIVATE.key}`,
        },
        normalizedRequest: {
            headers: {
                cookie: PRIVATE.cookie,
                'x-forwarded-for': `198.51.100.1, ${VISITOR}`,
            },
        },
    },
    server_name: 'private-server',
    tags: { person: PRIVATE.name, program: 'web', tag: 'menu' },
    transaction: 'GET /[locale]/(dashboard)/menu/(view)',
    user: {
        email: PRIVATE.email,
        id: 'k3Jx0Zq',
        ip_address: '198.51.100.9',
        username: PRIVATE.name,
    },
});

const WORDS = [
    'admin',
    'afmelden',
    'afrekenen',
    'bestelling-ontvangen',
    'customers',
    'gerecht',
    'hand-over',
    'menu',
    'orders',
    'print',
    'shop',
    'v1',
];

describe('a report', () => {
    it.each([true, false])(
        'holds nothing private, with words: %s',
        (hasWords) => {
            const text = JSON.stringify(cleanReport(FULL, { hasWords }));
            for (const secret of Object.values(PRIVATE)) {
                expect(text).not.toContain(secret);
            }
            expect(text).not.toContain('private-server');
        },
    );

    it('says what broke, where, in which version and at whose', () => {
        expect(
            cleanReport(FULL, { addressWords: WORDS, hasWords: false }),
        ).toMatchObject({
            contexts: { runtime: { name: 'bun', version: '1.5.0' } },
            exception: {
                values: [
                    {
                        stacktrace: {
                            frames: [
                                {
                                    filename: 'app:///.next/server/a.js',
                                    function: 'openMenu',
                                    lineno: 12,
                                },
                            ],
                        },
                        type: 'TypeError',
                    },
                ],
            },
            release: '20261227-0123abc',
            tags: { program: 'web', tag: 'menu' },
            transaction: 'GET /[locale]/(dashboard)/menu/(view)',
        });
    });

    it('calls an error by no name that the build has shortened', () => {
        const typeOf = (type: string) =>
            cleanReport(reportWith({ exception: { values: [{ type }] } }), {
                hasWords: false,
            }).exception?.values?.[0]?.type;

        expect(typeOf('jn')).toBe('Error');
        expect(typeOf('$a')).toBe('Error');
        expect(typeOf(PRIVATE.name)).toBe('Error');
        expect(typeOf('ZodError')).toBe('ZodError');
    });

    it('shows only places in the code', () => {
        const place = {
            filename: 'https://shop.example.test/_next/static/chunks/a1.js',
            function: 'Object.draw [as open]',
            lineno: 1,
        };
        const frames = [
            place,
            { ...place, function: PRIVATE.name },
            { ...place, module: PRIVATE.name },
            { ...place, abs_path: `/${PRIVATE.name}` },
            { filename: 'acct', function: 'open' },
            { filename: '<data:text/javascript>', function: 'open' },
            { filename: `/${PRIVATE.persian}.js`, function: 'open' },
            {
                filename: 'https://shop.example.test/order/noor?q=1',
                function: '?',
            },
        ];
        const report = reportWith({
            exception: { values: [{ stacktrace: { frames } }] },
        });

        expect(
            cleanReport(report, { hasWords: true }).exception?.values?.[0]
                ?.stacktrace?.frames,
        ).toEqual([place, { ...place, function: '?' }, place, place]);
    });

    it('keeps the mark of a recording, which goes along only then', () => {
        const report = reportWith({ tags: { replayId: 'a1b2' } });

        expect(cleanReport(report, { hasWords: true }).tags).toEqual({
            replayId: 'a1b2',
        });
    });

    it('knows a person by the account and the address, and by nothing else', () => {
        expect(cleanReport(FULL, { hasWords: true }).user).toEqual({
            id: 'k3Jx0Zq',
            ip_address: VISITOR,
        });
        expect(cleanReport(reportWith(), { hasWords: true }).user).toEqual({});
    });

    it('reads the address from the one header its project names', () => {
        const { user } = cleanReport(
            {
                ...FULL,
                sdkProcessingMetadata: {
                    normalizedRequest: {
                        headers: {
                            'x-forwarded-for': '198.51.100.1',
                            'x-visitor-ip': VISITOR,
                        },
                    },
                },
            },
            { addressHeader: 'x-visitor-ip', hasWords: true },
        );

        expect(user?.ip_address).toBe(VISITOR);
    });

    it('has no words and no address of a page where words stay here', () => {
        const report = cleanReport(
            { ...FULL, transaction: '/menu/noor' },
            { hasWords: false },
        );

        expect(report.exception?.values?.[0]).not.toHaveProperty('value');
        expect(report).not.toHaveProperty('message');
        expect(report.request).toEqual({ method: 'POST' });
        expect(report.transaction).toBe('/*/*');
    });
});

describe('an error of a database or a check of input', () => {
    const refused = Object.assign(new Error('duplicate key'), {
        detail: `Key (name)=(${PRIVATE.name}) already exists.`,
    });

    it.each([
        ['the refusal itself', refused],
        ['one around it', new Error('Failed', { cause: refused })],
        [
            'a broken address',
            Object.assign(new TypeError('Invalid URL'), {
                input: `postgres://site:${PRIVATE.key}@database`,
            }),
        ],
        [
            'a refused input',
            Object.assign(new Error('[]'), { issues: [{ input: 'noor' }] }),
        ],
        [
            'one of several',
            new AggregateError([new Error('one'), refused], 'Failed'),
        ],
    ])('leaves without its words: %s', (_, error) => {
        expect(holdsData(error)).toBe(true);
    });

    it.each([
        [
            'of what began it',
            Object.assign(new Error('Failed'), {
                cause: Object.assign(new Error('full'), { code: 'ENOSPC' }),
                code: 'INTERNAL',
            }),
            'ENOSPC',
        ],
        [
            'and nothing that could be a text',
            Object.assign(new Error('Failed'), { code: 'for Noor' }),
            undefined,
        ],
        ['when it has one', new Error('Failed'), undefined],
    ])('is known by its code, %s', (_, error, code) => {
        expect(codeOf(error)).toBe(code);
    });

    it('is no other error, also when it goes round', () => {
        const error = new Error('no place');
        error.cause = error;

        expect(holdsData(error)).toBe(false);
        expect(holdsData('text')).toBe(false);
    });

    it.each([
        [new Error('Failed', { cause: refused }), undefined],
        [new Error('Failed'), 'Failed'],
    ])('is told from the error that was thrown', async (thrown, words) => {
        const { beforeSend } = reportOptions({
            dsn: 'https://invented@errors.example.test/1',
            hasWords: true,
            program: 'web',
        });
        const sent = await beforeSend?.(
            reportWith({
                exception: { values: [{ type: 'Error', value: 'Failed' }] },
            }),
            { originalException: thrown },
        );

        expect(sent?.exception?.values?.[0]?.value).toBe(words);
    });
});

describe('a text', () => {
    it.each([
        ['a name', `Unknown customer ${PRIVATE.name} here`, PRIVATE.name],
        ['a name in a field', 'first_name=noor, other', 'noor'],
        ['a quoted name', "No customer 'Noor'", 'Noor'],
        ['a name in JSON', '{"name":"noor","amount":2}', 'noor'],
        ['the values of a problem', '{"limit":"login","name":"noor"}', 'noor'],
        ['what a question was asked with', 'Failed\nparams: a - noor', 'noor'],
        ['a foreign phone number', 'Call +31 (0)6-12345678', '12345678'],
        ['a postcode', 'In 1234 AB there is', '1234'],
        [
            'a value in an answer of the database',
            'Key (email)=(noor) already exists',
            'noor',
        ],
        [
            'an address of a database',
            'No postgres://invented:word@host/shop',
            'word',
        ],
        ['a phone number', `Call ${PRIVATE.phone} now`, '34 56'],
        ['a bank account', 'Pay to NL91ABNA0417164300 now', '0417'],
        ['a spaced bank account', 'Pay to NL91 ABNA 0417 1643 00.', 'ABNA'],
        ['a small bank account', 'iban nl91abna0417164300', 'abna'],
        ['a foreign bank account', 'Pay to BE68 5390 0754 7034', '5390'],
        ['a citizen number', 'No person 111222333 here', '222'],
        ['an email address', `Mail to ${PRIVATE.email}`, 'voorbeeld'],
        ['an address', `Send to ${PRIVATE.address}`, 'Verzonnenstraat'],
        ['a loose key', `Token ${PRIVATE.key} is old`, PRIVATE.key],
        ['a cookie', `Cookie: session=${PRIVATE.cookie}`, PRIVATE.cookie],
        ['an internet address', `Refused by ${VISITOR}`, '192.0.2'],
        ['a longer internet address', 'Refused by 2001:db8::44', 'db8'],
        ['an Arabic name', `No ${PRIVATE.arabic} here`, 'سمير'],
        ['a Persian text', `No ${PRIVATE.persian} here`, 'پنهان'],
        ['Persian digits', 'Page ۱۲ is gone', '۱۲'],
        [
            'a private link',
            `At https://shop.example.test/reset?token=${PRIVATE.key}`,
            PRIVATE.key,
        ],
        [
            'a question to the database',
            'select "secret_field" from "account" where "id" = 1 - no rows',
            'secret_field',
        ],
    ])('loses %s', (_, text, secret) => {
        expect(text).toContain(secret);
        expect(cleanText(text)).not.toContain(secret);
    });

    it.each([
        "Cannot read properties of undefined (reading 'items')",
        'The menu has no state after 12 tries',
        'connect ECONNREFUSED',
        'ISO88 with some other words',
    ])('keeps "%s"', (text) => {
        expect(cleanText(text)).toBe(text);
    });

    it('keeps the English words around a Persian one', () => {
        expect(cleanText('The part فصل دوم of the menu is gone')).toBe(
            'The part [text] of the menu is gone',
        );
    });

    it('is never longer than 500 characters', () => {
        expect(cleanText('ab '.repeat(5000))).toHaveLength(500);
    });
});

describe('two secrets side by side', () => {
    const SECRETS = {
        account: ['NL91ABNA0417164300', 'BE68539007547034'],
        key: ['inventedKey0123456789abcdef', 'otherKey9876543210fedcba'],
        link: [
            'https://a.invalid/?token=kaneel',
            'https://b.invalid/?token=saffraan',
        ],
        mail: ['noor@example.test', 'omid@example.test'],
        phone: ['0600000012', '0600000034'],
        street: ['Dorpsstraat 12a', 'Kerkstraat 5'],
    } as const;
    const SIGNS = [
        ...(' /|=\'&,;:+-.()[]{}<>"`~!?*#$%^\\'.match(/./gu) ?? []),
        '&to=',
        ', ',
        ' - ',
        '\n',
    ];
    const kinds = Object.entries(SECRETS).flatMap(([one, [first]]) =>
        Object.entries(SECRETS).map(
            ([other, [, second]]) => [one, other, first, second] as const,
        ),
    );

    it.each(kinds)('are both hidden: %s and %s', (_, __, first, second) => {
        const left = SIGNS.filter((sign) => {
            const clean = cleanText(`from ${first}${sign}${second} here`);
            return [first, second].some((secret) =>
                (
                    secret
                        .replace(/^https.*=/u, '')
                        .match(/[a-z]{4,}|\d{4,}/giu) ?? []
                ).some((piece) => clean.includes(piece)),
            );
        });

        expect(left).toEqual([]);
    });
});

describe('a text that is cut', () => {
    const before = `https://site.invalid/reset?token=${'k'.repeat(300)} `;

    it.each([
        'jan.jansen@voorbeeld.example.test',
        'Jan van Voorbeeld',
        '0600 000 012',
        'inventedKey0123456789abcdef',
        'NL91 ABNA 0417 1643 00',
        'Verzonnenstraat 12a',
        "'Janneke uit Verzonnendorp'",
        'Bearer geheimgeheimgeheim',
        'password: geheimgeheim',
        '2001:db8:85a3::8a2e:370:7334',
    ])('shows no half of %j, wherever it is cut', (secret) => {
        const pieces = secret.match(/[\p{L}\d]{3,}/gu) ?? [];
        for (let place = 0; place <= secret.length + 2; place += 1) {
            const words = 'w '
                .repeat(350)
                .slice(0, 700 - before.length - place);
            const text = `${before}${words} ${secret} ${'z '.repeat(300)}`;
            const clean = cleanText(text);

            expect(clean).toContain('w w w');
            for (const piece of pieces) {
                expect(clean).not.toContain(piece.slice(0, 3));
            }
        }
    });

    it('is whole when nothing was cut', () => {
        const text = 'w '.repeat(200).trim();

        expect(cleanText(text)).toBe(text);
    });
});

describe('a limit', () => {
    const minute = { inAll: 3, ofOne: 2, what: 'reports', withinMs: 60_000 };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('is for everybody apart and for all together, and starts anew', () => {
        const hasRoom = limitOf(minute);
        expect(['a', 'a', 'a', 'b', 'b', 'c'].map(hasRoom)).toEqual([
            true,
            true,
            false,
            true,
            false,
            false,
        ]);
        expect(console.warn).toHaveBeenCalledExactlyOnceWith(
            'More than 3 reports: Sentry gets no more for now.',
        );

        vi.advanceTimersByTime(60_000);
        expect(hasRoom('a')).toBe(true);
    });

    it('stops a storm of errors, whatever kinds they are', () => {
        const { beforeSend } = reportOptions({
            dsn: 'https://invented@errors.example.test/1',
            hasWords: false,
            program: 'web',
        });
        const sent = Array.from({ length: 50 }, () =>
            beforeSend?.(reportWith(), {}),
        );

        expect(sent.filter((report) => report !== null)).toHaveLength(20);
        expect(console.warn).toHaveBeenCalledOnce();
    });
});

describe('the worst report a stranger can send', () => {
    const MOST_MS = 100;
    const worst = (unit: string) => unit.repeat(4000 / unit.length);
    const fields = (text: string) =>
        reportWith({
            exception: {
                values: Array.from({ length: 50 }, () => ({
                    stacktrace: {
                        frames: [{ filename: text, function: text }],
                    },
                    type: text,
                    value: text,
                })),
            },
            message: text,
            request: { url: text },
            transaction: text,
        });

    it.each([
        'a-',
        'noor-',
        'weg-',
        "a'",
        '1-',
        '1',
        'a',
        'Aa van ',
        'a.',
        'a@',
        'a%40',
        '-/',
        '/?',
        'a://',
        'a:',
        ')=(',
        '"A',
        'م ',
        '۱',
        'select ',
        'update a ',
        'name: ',
        'straat 1a',
        'async ',
        '    at ',
        ':1:1',
        ' ',
    ])('costs nearly nothing, made of %j', (unit) => {
        const report = fields(worst(unit));
        const start = performance.now();
        cleanReport(report, { hasWords: true });
        cleanLogLine(worst(unit).repeat(5));

        expect(performance.now() - start).toBeLessThan(MOST_MS);
    });
});

describe('a line of the log', () => {
    it.each([
        [
            'No postgres://site:secret@database/menu?ssl=1 here',
            'No postgres://database/menu?* here',
        ],
        ['At /reset?token=secret now', 'At /reset?* now'],
        ['(url=postgres://site:secret@database)', '(url=postgres://database)'],
        ['The disk is full', 'The disk is full'],
    ])('loses what opens a door: %s', (line, clean) => {
        expect(cleanLogLine(line)).toBe(clean);
    });
});

describe('an address', () => {
    it.each([
        [
            '/afrekenen/bestelling-ontvangen/1234/?key=a',
            '/afrekenen/bestelling-ontvangen/*/',
        ],
        ['/admin/shop/customers/cus_01INVENTED', '/admin/shop/customers/*'],
        [
            '/admin/shop/orders/order_01/hand-over',
            '/admin/shop/orders/*/hand-over',
        ],
        ['https://shop.example.test/gerecht/soep/#top', '/gerecht/*/'],
        ['/afmelden/noor%40example.test', '/afmelden/*'],
        ['/api/v1/print', '/api/v1/print'],
        ['/[locale]/menu', '/[locale]/menu'],
        ['https://shop.example.test', '/'],
    ])('%s becomes %s', (address, clean) => {
        expect(cleanAddress(address, WORDS)).toBe(clean);
    });

    it('shows no word that the site itself does not know', () => {
        expect(cleanAddress('/menu/noor-in-the-garden', WORDS)).toBe('/menu/*');
        expect(cleanAddress('/[locale]/(front)/:slug*/noor')).toBe(
            '/[locale]/(front)/:slug*/*',
        );
        expect(
            cleanText(
                'No https://x.example.test/klant/noor or /klant/noor?q=1',
                WORDS,
            ),
        ).toBe('No /*/* or /*/*');
    });
});

describe('the address of a visitor', () => {
    it.each([
        [VISITOR, VISITOR],
        [`198.51.100.1, ${VISITOR}`, VISITOR],
        ['', null],
        [null, null],
        [undefined, null],
    ])('is the last one the proxy names: %s', (forwarded, address) => {
        expect(visitorAddress(forwarded)).toBe(address);
    });
});

describe('a measured step', () => {
    it('holds nothing of a person', () => {
        const span = spanWith({
            attributes: {
                'browser.web_vital.lcp.element': PRIVATE.name,
                'browser.web_vital.lcp.value': 1200,
                'client.address': VISITOR,
                'db.query.text': PRIVATE.name,
                'url.full': `https://shop.example.test/?q=${PRIVATE.key}`,
                'user.id': 'k3Jx0Zq',
            },
        });

        expect(cleanSpan(span, { hasWords: true }).attributes).toEqual({
            'browser.web_vital.lcp.value': 1200,
        });
    });

    it.each([
        ['GET /:locale/menu', false, 'GET /:locale/menu'],
        ['/menu/noor', false, '/menu/*'],
        ['middleware GET /menu', false, 'middleware GET /menu'],
        ['Noor opens /menu', false, '*'],
        ['GET /menu/Noor van Voorbeeld/1234', true, 'GET /menu/*/*'],
        ['render route (app) /[a]/menu', false, 'render route (app) /[a]/menu'],
        ['noor', false, '*'],
        ['/menu/1234', true, '/menu/*'],
    ])('is named after its page: %s', (name, hasWords, clean) => {
        expect(
            cleanSpan(spanWith({ name }), { addressWords: WORDS, hasWords })
                .name,
        ).toBe(clean);
    });

    it('never shows a question to the database', () => {
        const span = spanWith({
            attributes: { 'sentry.op': 'db.query' },
            name: 'select noor',
        });

        expect(cleanSpan(span, { hasWords: true }).name).toBe('db.query');
    });
});

it.each([
    ['./.next/server/chunks/a.js', 'app:///.next/server/chunks/a.js'],
    ['/app/server.js', '/app/server.js'],
    ['native', 'native'],
])('turns %s into a place Sentry finds the source of', (from, to) => {
    expect(withAbsoluteFilename({ filename: from }).filename).toBe(to);
});
