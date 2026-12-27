import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { LimitName } from '@minomarkt/shared/limits';
import type { Received } from '@minomarkt/shared/shapes/basics';
import { SignInLinkInput } from '@minomarkt/shared/shapes/sign-in';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { answerFirst } from '~/api/answer-first';
import { readVisitor } from '~/api/limits/visitor';
import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireRoomForMail } from '~/workflows/account/allow-mail';
import { askSignInLink } from '~/workflows/account/ask-sign-in-link';

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<Received>,
): Promise<void> {
    const asked = readInput(SignInLinkInput, request.body);
    const language = languageOf(request);
    const visitor = readVisitor(
        request,
        request.path,
        LimitName.RegisterIp,
    );
    await requireRoomForMail(request.scope, MessageKind.SignInLink);
    await answerFirst(response, () =>
        askSignInLink(request.scope, { ...asked, language, visitor }),
    );
}
