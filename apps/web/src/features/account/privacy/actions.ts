'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type PrivacyAsked,
    PrivacyInput,
} from '@minomarkt/shared/shapes/privacy';

import { askPrivacy } from '~/server/shop';

export async function submitPrivacy(
    asked: PrivacyInput,
): Promise<PrivacyAsked | Refusal> {
    const input = PrivacyInput.safeParse(asked);
    return input.success
        ? askPrivacy(input.data)
        : { code: ProblemCode.NotFound, values: {} };
}
