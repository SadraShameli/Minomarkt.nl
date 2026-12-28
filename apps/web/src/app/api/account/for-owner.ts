import 'server-only';

import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';

import { refuse } from '~/app/api/requests/refuse';
import { whenSignedIn } from '~/features/account/server/own';
import { PAGE_PERSON } from '~/lib/page-person';
import { forOwner } from '~/server/owner-of-page';

const WRONG_QUESTION = 400;

export const FOR_ONE_PERSON = {
    'cache-control': 'private, no-store',
    vary: 'cookie',
} as const;

export function answerPerson(answer: object): Response {
    return isProblem(answer)
        ? refuse(answer)
        : Response.json(answer, { headers: FOR_ONE_PERSON });
}

export async function answerOwner(
    { headers }: Request,
    read: () => Promise<object | Refusal>,
): Promise<Response> {
    const owner = Id.safeParse(headers.get(PAGE_PERSON));
    if (!owner.success) {
        return new Response(null, {
            headers: FOR_ONE_PERSON,
            status: WRONG_QUESTION,
        });
    }
    return answerPerson(
        await forOwner(owner.data, () => whenSignedIn(read)),
    );
}
