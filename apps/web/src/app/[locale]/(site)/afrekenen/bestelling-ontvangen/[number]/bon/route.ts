import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';
import { create } from 'content-disposition';
import { getTranslations } from 'next-intl/server';
import type { NextRequest } from 'next/server';
import { z } from 'zod';

import { Parameter } from '~/lib/parameters';
import { readReceipt } from '~/server/shop';

const HEADERS = {
    'cache-control': 'no-store, private',
    'referrer-policy': 'no-referrer',
    'x-robots-tag': 'noindex',
} as const;

const UNKNOWN: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.DetailsMissing,
    ProblemCode.NotAllowed,
    ProblemCode.NotFound,
]);

const NOT_RECEIVED = 'not_received';

const Question = z.object({
    document: Id.nullable().catch(null),
    key: Id.nullable().catch(null),
});

function tell(text: string, status: number): Response {
    return new Response(text, {
        headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' },
        status,
    });
}

export async function GET(
    request: NextRequest,
    {
        params,
    }: RouteContext<'/[locale]/afrekenen/bestelling-ontvangen/[number]/bon'>,
): Promise<Response> {
    const { number } = await params;
    const asked = request.nextUrl.searchParams;
    const { document, key } = Question.parse({
        document: asked.get('document'),
        key: asked.get(Parameter.Key),
    });
    const receipt = await readReceipt({ key, number }, document);
    if (isProblem(receipt)) {
        const t = await getTranslations('pages.receipt');
        const isWaiting =
            receipt.code === ProblemCode.NotPossibleNow &&
            receipt.values.state === NOT_RECEIVED;
        return isWaiting || UNKNOWN.has(receipt.code)
            ? tell(t('notFound'), 404)
            : tell(t('notMade'), 503);
    }
    return new Response(receipt, {
        headers: {
            ...HEADERS,
            'content-disposition': create(receipt.name, { type: 'inline' }),
            'content-type': 'application/pdf',
        },
    });
}
