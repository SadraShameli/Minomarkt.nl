import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import { SignInLinkInput } from '@minomarkt/shared/shapes/sign-in';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { answerFirst } from '~/api/answer-first';
import { readVisitor } from '~/api/limits/visitor';
import { readInput } from '~/api/read-input';
import { requireRoomForMail } from '~/workflows/account/allow-mail';
import { askSignInLink } from '~/workflows/account/ask-sign-in-link';

export async function POST(
    request: MedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    const asked = readInput(SignInLinkInput, request.body);
    const visitor = readVisitor(request, request.path);
    await requireRoomForMail(MessageKind.SignInLink);
    await answerFirst(response, () =>
        askSignInLink(request.scope, { ...asked, visitor }),
    );
}
