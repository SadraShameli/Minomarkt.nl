'use server';

import { ProblemCode } from '@minomarkt/shared/problems';

import {
    answerAfter,
    type LinkAnswer,
} from '~/features/link-notice/link-answer';
import { sendRefusal } from '~/server/shop';

import { StopLink } from './stop-link';

export async function stopMessages(
    previous: LinkAnswer,
    form: FormData,
): Promise<LinkAnswer> {
    const link = StopLink.safeParse(Object.fromEntries(form));
    return answerAfter(
        previous,
        link.success
            ? await sendRefusal(link.data)
            : { code: ProblemCode.LinkUnknown, values: {} },
    );
}
