import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { LimitName } from '@minomarkt/shared/limits';
import type { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';
import { FormKind, SignupState } from '@minomarkt/shared/values/requests';

import { readVisitor } from '~/api/limits/visitor';
import { languageOf } from '~/api/store/shop/visitor';
import { startSignup } from '~/workflows/newsletter/signup';
import { checkRequest } from '~/workflows/requests/check-request';
import { takeRequest } from '~/workflows/requests/take-request';

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<NewsletterAnswer>,
): Promise<void> {
    const {
        result: { isJudgedReal, requestId },
    } = await takeRequest(request.scope).run({
        input: {
            input: checkRequest(request.body, [FormKind.Newsletter]),
            language: languageOf(request),
            visitor: readVisitor(
                request,
                request.path,
                LimitName.FormStart,
            ),
        },
    });
    const state =
        isJudgedReal && requestId !== null
            ? await startSignup(request.scope, requestId)
            : SignupState.Pending;
    response.status(201).json({ state });
}
