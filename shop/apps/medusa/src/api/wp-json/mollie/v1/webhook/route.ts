import type {
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import { PaymentNumber } from '../../../../../modules/mollie/schemas.ts';
import { saveMessage } from '../../../../../workflows/payments/save-message.ts';

const SAVED = 200;
const SEND_AGAIN = 503;

const Message = z.object({ id: PaymentNumber });

export async function POST(
    { body, scope }: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const message = Message.safeParse(body);
    if (!message.success) {
        response.sendStatus(SAVED);
        return;
    }
    try {
        await saveMessage(scope).run({ input: { mollieId: message.data.id } });
        response.sendStatus(SAVED);
    } catch (cause) {
        captureException(
            new Error('A message of Mollie was not saved', { cause }),
        );
        response.sendStatus(SEND_AGAIN);
    }
}
