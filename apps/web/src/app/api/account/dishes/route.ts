import type { NextRequest } from 'next/server';

import { answerOwner } from '~/app/api/account/for-owner';
import { readShownSaved } from '~/features/account/saved/read-saved-list';
import { askedSaved } from '~/features/account/saved/saved-list';

export async function GET(request: NextRequest): Promise<Response> {
    const question = askedSaved(
        Object.fromEntries(request.nextUrl.searchParams),
    );
    return answerOwner(request, () => readShownSaved(question));
}
