import { describe, expect, it } from 'vitest';

import {
    cleanAddress,
    cleanReport,
    cleanSpan,
    cleanText,
    type ErrorReport,
    type SpanReport,
} from '../src/clean.ts';

const PRIVATE = {
    address: 'Verzonnenstraat 12',
    cookie: 'invented-session-value',
    email: 'noor.voorbeeld@example.test',
    internetAddress: '192.0.2.44',
    key: 'inventedKey0123456789abcdef',
    name: 'Noor van Voorbeeld',
    phone: '06 12 34 56 78',
} as const;

function makeReport(more: Partial<ErrorReport> = {}): ErrorReport {
    return { event_id: 'invented', type: undefined, ...more };
}

describe('a text', () => {
    it.each([
        ['a name', `Unknown customer ${PRIVATE.name} here`, PRIVATE.name],
        ['a name in a field', 'first_name=noor, other', 'noor'],
        ['a name in JSON', '{"name":"noor","amount":2}', 'noor'],
        ['the values of a problem', '{"limit":"login","name":"noor"}', 'noor'],
        ['what a question was asked with', 'Failed\nparams: a - noor', 'noor'],
        ['a quoted name', "No customer 'Noor'", 'Noor'],
        ['a phone number', `Call ${PRIVATE.phone} now`, '34 56'],
        ['a foreign phone number', 'Call +31 (0)6-12345678', '12345678'],
        ['an email address', `Mail to ${PRIVATE.email}`, 'voorbeeld'],
        ['an address', `Send to ${PRIVATE.address}`, 'Verzonnenstraat'],
        ['a postcode', 'In 1234 AB there is', '1234'],
        [
            'a private link',
            `At https://shop.example.test/account/link/?code=${PRIVATE.key}`,
            PRIVATE.key,
        ],
        [
            'a private path',
            `At /afrekenen/order-pay/123/?key=${PRIVATE.key}`,
            PRIVATE.key,
        ],
        ['a loose key', `Token ${PRIVATE.key} is old`, PRIVATE.key],
        ['a cookie', `Cookie: session=${PRIVATE.cookie}`, PRIVATE.cookie],
        [
            'an internet address',
            `Refused by ${PRIVATE.internetAddress}`,
            '192.0.2',
        ],
        ['a longer internet address', 'Refused by 2001:db8::44', 'db8'],
        [
            'a database question',
            'select "secret_field" from "customer" where "id" = 1 - no rows',
            'secret_field',
        ],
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
    ])('loses %s', (_, text, secret) => {
        expect(text).toContain(secret);
        expect(cleanText(text)).not.toContain(secret);
    });

    it.each([
        "Cannot read properties of undefined (reading 'items')",
        'The payment has no state after 12 tries',
        'connect ECONNREFUSED',
    ])('keeps "%s"', (text) => {
        expect(cleanText(text)).toBe(text);
    });

    it('is never longer than 1,000 characters', () => {
        expect(cleanText('ab '.repeat(5000))).toHaveLength(1000);
    });
});

describe('an address', () => {
    it.each([
        [
            '/afrekenen/order-received/1234/?key=a',
            '/afrekenen/order-received/*/',
        ],
        ['https://shop.example.test/product/soep/#top', '/product/soep/'],
        ['/admin/shop/customers/cus_01INVENTED', '/admin/shop/customers/*'],
        [
            '/admin/shop/orders/order_01/hand-over',
            '/admin/shop/orders/*/hand-over',
        ],
        ['/afmelden/noor@example.test', '/afmelden/*'],
        ['/afmelden/noor%40example.test', '/afmelden/*'],
        [`/link/${'invented-key'.repeat(3)}`, '/link/*'],
        ['/wp-json/mino/v1/print', '/wp-json/mino/v1/print'],
        ['/product/[slug]', '/product/[slug]'],
        ['/admin/orders/:id', '/admin/orders/:id'],
        ['https://shop.example.test', '/'],
    ])('%s becomes %s', (address, clean) => {
        expect(cleanAddress(address)).toBe(clean);
    });
});

it('keeps a file and its source map under the same name', () => {
    const file = 'app:///_next/static/chunks/invented.js';
    const { debug_meta, exception } = cleanReport(
        makeReport({
            debug_meta: {
                images: [
                    {
                        code_file: `${file}?dpl=0123abc`,
                        debug_id: 'invented',
                        type: 'sourcemap',
                    },
                ],
            },
            exception: {
                values: [
                    {
                        stacktrace: {
                            frames: [{ filename: `${file}?dpl=0123abc` }],
                        },
                    },
                ],
            },
        }),
    );
    expect(debug_meta?.images).toEqual([
        { code_file: file, debug_id: 'invented', type: 'sourcemap' },
    ]);
    expect(exception?.values?.[0]?.stacktrace?.frames?.[0]?.filename).toBe(
        file,
    );
});

describe('a report', () => {
    const report = makeReport({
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
                                filename: '/shop/apps/web/a.ts',
                                function: 'placeOrder',
                                lineno: 12,
                                vars: { phone: PRIVATE.phone },
                            },
                        ],
                    },
                    type: 'TypeError',
                    value: `No order for ${PRIVATE.email}`,
                },
            ],
        },
        extra: { body: PRIVATE.address },
        logentry: { message: PRIVATE.phone, params: [PRIVATE.name] },
        message: PRIVATE.name,
        release: '0123abc',
        request: {
            cookies: { session: PRIVATE.cookie },
            data: PRIVATE.name,
            env: { REMOTE_ADDR: PRIVATE.internetAddress },
            headers: { cookie: PRIVATE.cookie },
            method: 'POST',
            query_string: `key=${PRIVATE.key}`,
            url: `https://shop.example.test/account/?key=${PRIVATE.key}`,
        },
        sdkProcessingMetadata: {
            dynamicSamplingContext: {
                public_key: 'invented',
                trace_id: 'invented',
                transaction: `GET /account/${PRIVATE.key}`,
            },
            normalizedRequest: { headers: { cookie: PRIVATE.cookie } },
        },
        server_name: 'private-server',
        tags: { person: PRIVATE.name, program: 'web', tag: 'render' },
        transaction: `GET /account/${PRIVATE.key}`,
        user: {
            email: PRIVATE.email,
            id: 'cus_invented',
            ip_address: PRIVATE.internetAddress,
            username: PRIVATE.name,
        },
    });

    it('holds nothing private', () => {
        const text = JSON.stringify(cleanReport(report));
        for (const secret of Object.values(PRIVATE)) {
            expect(text).not.toContain(secret);
        }
        expect(text).not.toContain('private-server');
        expect(text).not.toContain('cus_invented');
    });

    it('keeps the kind of error, its place, commit, program and address', () => {
        expect(cleanReport(report)).toMatchObject({
            exception: {
                values: [
                    {
                        stacktrace: {
                            frames: [
                                {
                                    filename: '/shop/apps/web/a.ts',
                                    function: 'placeOrder',
                                    lineno: 12,
                                },
                            ],
                        },
                        type: 'TypeError',
                    },
                ],
            },
            release: '0123abc',
            request: { method: 'POST', url: '/account/' },
            tags: { program: 'web', tag: 'render' },
            transaction: 'GET /account/*',
        });
    });
});

describe('a measured step', () => {
    const makeSpan = (more: Partial<SpanReport> = {}): SpanReport => ({
        attributes: {},
        is_segment: true,
        name: 'GET /menu/',
        span_id: 'invented',
        start_timestamp: 1,
        status: 'ok',
        trace_id: 'invented',
        ...more,
    });

    it('holds nothing private', () => {
        const attributes = {
            'browser.web_vital.lcp.element': `img[alt="${PRIVATE.name}"]`,
            'client.address': PRIVATE.internetAddress,
            'db.query.text': PRIVATE.name,
            'http.request.header.cookie': PRIVATE.cookie,
            'sentry.segment.name': `GET /account/${PRIVATE.key}`,
            'server.address': 'private-server',
            'url.full': `https://example.test/?key=${PRIVATE.key}`,
            'user.email': PRIVATE.email,
            'user.id': 'cus_invented',
        };
        const text = JSON.stringify(
            cleanSpan(
                makeSpan({
                    attributes,
                    links: [
                        { attributes, span_id: 'other', trace_id: 'other' },
                    ],
                    name: `GET /account/${PRIVATE.key}?mail=${PRIVATE.email}`,
                }),
            ),
        );
        for (const secret of Object.values(PRIVATE)) {
            expect(text).not.toContain(secret);
        }
        expect(text).not.toContain('private-server');
        expect(text).not.toContain('cus_invented');
        expect(text).not.toContain('sentry.segment.name');
    });

    it('never shows a question to the database', () => {
        const { name } = cleanSpan(
            makeSpan({
                attributes: { 'sentry.op': 'db.query' },
                name: 'customer noor',
            }),
        );
        expect(name).toBe('db.query');
    });

    it('keeps its address, kind, answer, commit and program', () => {
        const attributes = {
            'browser.web_vital.lcp.value': 1200,
            'http.response.status_code': 200,
            program: 'web',
            'sentry.op': 'http.server',
            'sentry.release': '0123abc',
        };
        const span = makeSpan({ attributes, end_timestamp: 2 });
        expect(cleanSpan(span)).toEqual(span);
    });

    it('is also cleaned when its kind is no text', () => {
        const { name } = cleanSpan(
            makeSpan({
                attributes: { 'sentry.op': 1 },
                name: `GET /account/${PRIVATE.key}`,
            }),
        );
        expect(name).toBe('GET /account/*');
    });
});
