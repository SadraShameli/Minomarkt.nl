import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { captureError } from '@minomarkt/observability/logger';
import { LimitName } from '@minomarkt/shared/limits';
import { z } from 'zod';

import { countAttempt } from '~/api/limits/count';
import { readVisitor } from '~/api/limits/visitor';
import { PaymentNumber } from '~/modules/mollie/schemas';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { saveMessage } from '~/workflows/payments/save-message';

const ADDRESS = '/webhooks/mollie';
const SAVED = 200;
const SEND_AGAIN = 503;

const LONGEST_NUMBER = 64;

const Message = z.object({ id: PaymentNumber.max(LONGEST_NUMBER) });

async function mayBeSaved(
    request: MedusaRequest,
    mollieId: string,
): Promise<boolean> {
    const [known] = await request.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listMolliePayments(
            { mollie_id: mollieId },
            { select: ['id'], take: 1 },
        );
    if (known) {
        return true;
    }
    const limit = LimitName.UnknownPayment;
    const visitor = readVisitor(request, ADDRESS, limit) ?? ADDRESS;
    return (await countAttempt(limit, visitor)).allowed;
}

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const { body, scope } = request;
    const message = Message.safeParse(body);
    if (!message.success) {
        response.sendStatus(SAVED);
        return;
    }
    try {
        if (!(await mayBeSaved(request, message.data.id))) {
            response.sendStatus(SEND_AGAIN);
            return;
        }
        await saveMessage(scope).run({ input: { mollieId: message.data.id } });
        response.sendStatus(SAVED);
    } catch (error) {
        captureError(
            new Error('A message of Mollie was not saved', { cause: error }),
        );
        response.sendStatus(SEND_AGAIN);
    }
}
