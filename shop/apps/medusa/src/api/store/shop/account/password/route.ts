import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import { PasswordLinkInput } from '@minomarkt/shared/shapes/sign-in';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { requireAccountMail } from '../../../../../workflows/account/allow-mail.ts';
import { askPasswordLink } from '../../../../../workflows/account/passwords.ts';
import { answerFirst } from '../../../../answer-first.ts';
import { readInput } from '../../../../read-input.ts';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    const { email } = readInput(PasswordLinkInput, body);
    await requireAccountMail(MessageKind.PasswordReset);
    await answerFirst(response, () => askPasswordLink(scope, email));
}
