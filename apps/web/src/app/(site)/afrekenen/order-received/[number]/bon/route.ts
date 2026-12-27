import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { NextRequest } from 'next/server';
import { z } from 'zod';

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

interface Place {
    readonly params: Promise<{ readonly number: string }>;
}

function tell(text: string, status: number): Response {
    return new Response(text, {
        headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' },
        status,
    });
}

export async function GET(
    request: NextRequest,
    { params }: Place,
): Promise<Response> {
    const { number } = await params;
    const asked = request.nextUrl.searchParams;
    const { document, key } = Question.parse({
        document: asked.get('document'),
        key: asked.get('key'),
    });
    const receipt = await readReceipt({ key, number }, document);
    if (isProblem(receipt)) {
        const isWaiting =
            receipt.code === ProblemCode.NotPossibleNow &&
            receipt.values.state === NOT_RECEIVED;
        return isWaiting || UNKNOWN.has(receipt.code)
            ? tell('We kunnen deze bon niet vinden.', 404)
            : tell(
                  'De bon kan nu niet worden gemaakt. Probeer het zo nog eens.',
                  503,
              );
    }
    return new Response(receipt, {
        headers: {
            ...HEADERS,
            'content-disposition': `inline; filename="minomarkt-bon-${encodeURIComponent(number)}.pdf"`,
            'content-type': 'application/pdf',
        },
    });
}
