'use server';

import { ProblemCode } from '@minomarkt/shared/problems';

import { sendRefusal } from '~/server/shop';

import { StopLink } from './stop-link';
import { answerAfter, type StopAnswer } from './stop-state';

export async function stopMessages(
    previous: StopAnswer,
    form: FormData,
): Promise<StopAnswer> {
    const link = StopLink.safeParse(Object.fromEntries(form));
    return answerAfter(
        previous,
        link.success
            ? await sendRefusal(link.data)
            : { code: ProblemCode.LinkUnknown, values: {} },
    );
}
