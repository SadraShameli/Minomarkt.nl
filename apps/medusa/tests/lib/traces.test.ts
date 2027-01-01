import {
    SpanKind,
    SpanStatusCode,
} from '@medusajs/framework/opentelemetry/api';
import type { ReadableSpan } from '@medusajs/framework/opentelemetry/sdk-trace';
import { expect, it } from 'vitest';

import { cleanName, cleanSpan, withoutValues } from '~/lib/traces';

it.each([
    [
        `insert into "message" values (E'Noor O''Verzonnen \\\\'' 06 00000001', 12.5, 'noor@example.test', NULL)`,
        'insert into "message" values (E?, ?, ?, NULL)',
    ],
    [
        'select "a0"."id" from "api_key" as "a0" where "a0"."token" = $1',
        'select "a0"."id" from "api_key" as "a0" where "a0"."token" = $?',
    ],
    [`select 1 where "name" = 'Noor cut o`, 'select ? where "name" = ?'],
])('takes the values out of a question', (query, clean) => {
    expect(withoutValues(query)).toBe(clean);
});

it.each([
    ['GET /store/shop/orders/order_verzonnen', 'GET ~other'],
    ['route handler: GET /admin/anna', 'route handler: GET ~other'],
    ['route handler: /store/shop/menu', 'route handler: /store/shop/menu'],
    ['/store/shop/orders/:id', '/store/shop/orders/:id'],
    ['query.graph: product', 'query.graph: product'],
])('names %s %s', (name, clean) => {
    expect(cleanName(name)).toBe(clean);
});

it('keeps only what is on the list', () => {
    const spanContext = { spanId: '1', traceFlags: 1, traceId: '2' };
    const span = cleanSpan({
        attributes: {
            'db.query.text': `select 'noor@example.test'`,
            'http.route': '/store/shop/menu',
            'http.url': '/store/shop/menu/noor',
            'url.query': 'email=noor@example.test',
            'user-agent': 'Invented Browser',
            'workflow.transaction_id': 'cart_verzonnen',
            'x-visitor-ip': '203.0.113.7',
        },
        droppedAttributesCount: 0,
        droppedEventsCount: 0,
        droppedLinksCount: 0,
        duration: [0, 1],
        ended: true,
        endTime: [0, 1],
        events: [{ name: 'noor@example.test', time: [0, 1] }],
        instrumentationScope: { name: 'shop' },
        kind: SpanKind.INTERNAL,
        links: [],
        name: '/store/shop/menu',
        resource: {
            attributes: {},
            getRawAttributes: () => [],
            merge: (r) => r ?? span.resource,
        },
        spanContext: () => spanContext,
        startTime: [0, 0],
        status: {
            code: SpanStatusCode.ERROR,
            message: 'noor@example.test is unknown',
        },
    } satisfies ReadableSpan);
    expect(span).toMatchObject({
        attributes: {
            'db.query.text': 'select ?',
            'http.route': '/store/shop/menu',
        },
        events: [],
        status: { code: SpanStatusCode.ERROR },
    });
    expect(JSON.stringify(span)).not.toMatch(/noor|203\.0|Invented|cart_/u);
});
