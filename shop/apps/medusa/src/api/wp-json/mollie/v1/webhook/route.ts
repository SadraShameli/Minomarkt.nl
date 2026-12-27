import type {
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { LimitName } from '@minomarkt/shared/limits';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import { PaymentNumber } from '../../../../../modules/mollie/schemas.ts';
import { PAYMENTS_MODULE } from '../../../../../modules/payments/index.ts';
import type { PaymentsService } from '../../../../../modules/payments/service.ts';
import { saveMessage } from '../../../../../workflows/payments/save-message.ts';
import { countAttempt } from '../../../../limits/count.ts';
import { readVisitor } from '../../../../limits/visitor.ts';

const ADDRESS = '/wp-json/mollie/v1/webhook';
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
    const visitor = readVisitor(request, ADDRESS) ?? ADDRESS;
    return (await countAttempt(LimitName.UnknownPayment, visitor)).allowed;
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
    } catch (cause) {
        captureException(
            new Error('A message of Mollie was not saved', { cause }),
        );
        response.sendStatus(SEND_AGAIN);
    }
}
