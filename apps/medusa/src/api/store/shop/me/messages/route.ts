import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    MessageChoices,
    type SavedMessages,
} from '@minomarkt/shared/shapes/account';
import { ActorKind } from '@minomarkt/shared/values/people';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { readMessages, saveMessages } from '~/workflows/account/save-messages';

export async function POST(
    { auth_context, body, locale, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedMessages>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const { result } = await saveMessages(scope).run({
        input: {
            actor: { customerId, kind: ActorKind.Customer },
            choices: readInput(MessageChoices, body),
            language: languageOf({ locale }),
        },
    });
    response.json({
        messages: await readMessages(scope, customerId),
        newsletterChange: result.newsletterChange ?? null,
    });
}
