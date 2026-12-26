import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';
import { FormKind, SignupState } from '@minomarkt/shared/values/requests';

import { startSignup } from '../../../../workflows/newsletter/signup.ts';
import { checkRequest } from '../../../../workflows/requests/check-request.ts';
import { takeRequest } from '../../../../workflows/requests/take-request.ts';
import { readVisitor } from '../../../limits/visitor.ts';

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<NewsletterAnswer>,
): Promise<void> {
    const {
        result: { isJudgedReal, requestId },
    } = await takeRequest(request.scope).run({
        input: {
            input: checkRequest(request.body, [FormKind.Newsletter]),
            visitor: readVisitor(request, request.path),
        },
    });
    const state =
        isJudgedReal && requestId !== null
            ? await startSignup(request.scope, requestId)
            : SignupState.Pending;
    response.status(201).json({ state });
}
