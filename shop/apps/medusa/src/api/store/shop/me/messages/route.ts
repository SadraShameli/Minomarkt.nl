import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    MessageChoices,
    type SavedMessages,
} from '@minomarkt/shared/shapes/account';
import { ActorKind } from '@minomarkt/shared/values/people';

import { requireCustomer } from '../../../../../modules/people/access/require-customer.ts';
import {
    readMessages,
    saveMessages,
} from '../../../../../workflows/account/save-messages.ts';
import { readInput } from '../../../../read-input.ts';

export async function POST(
    { auth_context, body, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<SavedMessages>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const { result } = await saveMessages(scope).run({
        input: {
            actor: { customerId, kind: ActorKind.Customer },
            choices: readInput(MessageChoices, body),
        },
    });
    response.json({
        messages: await readMessages(scope, customerId),
        newsletterChange: result.newsletterChange ?? null,
    });
}
