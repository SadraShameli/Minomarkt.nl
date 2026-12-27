import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import { PasswordLinkInput } from '@minomarkt/shared/shapes/sign-in';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { answerFirst } from '~/api/answer-first';
import { readInput } from '~/api/read-input';
import { requireRoomForMail } from '~/workflows/account/allow-mail';
import { askPasswordLink } from '~/workflows/account/passwords';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    const { email } = readInput(PasswordLinkInput, body);
    await requireRoomForMail(MessageKind.PasswordReset);
    await answerFirst(response, () => askPasswordLink(scope, email));
}
