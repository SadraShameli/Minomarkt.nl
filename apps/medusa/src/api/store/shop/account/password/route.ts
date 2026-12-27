import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { LimitName } from '@minomarkt/shared/limits';
import type { Received } from '@minomarkt/shared/shapes/basics';
import { PasswordLinkInput } from '@minomarkt/shared/shapes/sign-in';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { answerFirst } from '~/api/answer-first';
import { readVisitor } from '~/api/limits/visitor';
import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireRoomForMail } from '~/workflows/account/allow-mail';
import { askPasswordLink } from '~/workflows/account/passwords';

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<Received>,
): Promise<void> {
    const { email } = readInput(PasswordLinkInput, request.body);
    await requireRoomForMail(
        request.scope,
        MessageKind.PasswordReset,
        readVisitor(request, request.path, LimitName.MagicLinkIpDay),
    );
    const language = languageOf(request);
    await answerFirst(response, () =>
        askPasswordLink(request.scope, email, language),
    );
}
