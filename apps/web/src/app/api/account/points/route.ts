import type { NextRequest } from 'next/server';

import { answerOwner } from '~/app/api/account/for-owner';
import { askedPoints } from '~/features/account/points/points-list';
import { readShownPoints } from '~/features/account/points/read-points';

export async function GET(request: NextRequest): Promise<Response> {
    const question = askedPoints(
        Object.fromEntries(request.nextUrl.searchParams),
    );
    return answerOwner(request, () => readShownPoints(question));
}
