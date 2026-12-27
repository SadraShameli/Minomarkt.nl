import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { NextRequest } from 'next/server';

import { StopLink } from '~/app/[locale]/(site)/afmelden/stop-link';
import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';
import { isWrongLink } from '~/features/link-notice/link-answer';
import { routes } from '~/lib/routes';
import { sendRefusal } from '~/server/shop';

const SEE_OTHER = 303;
const NOT_FOUND = 404;

function readLink({ nextUrl }: NextRequest) {
    return StopLink.safeParse(Object.fromEntries(nextUrl.searchParams));
}

function answerEmpty(status: number): Response {
    return new Response(null, { headers: NEVER_KEPT, status });
}

export function GET(request: NextRequest): Response {
    const link = readLink(request);
    const query = link.success ? `?${new URLSearchParams(link.data)}` : '';
    return new Response(null, {
        headers: { ...NEVER_KEPT, location: `${routes.stopMessages}${query}` },
        status: SEE_OTHER,
    });
}

export async function POST(request: NextRequest): Promise<Response> {
    const link = readLink(request);
    if (!link.success) {
        return answerEmpty(NOT_FOUND);
    }
    const answer = await sendRefusal(link.data);
    if (!isProblem(answer)) {
        return answerEmpty(200);
    }
    return isWrongLink(answer) ? answerEmpty(NOT_FOUND) : refuse(answer);
}
