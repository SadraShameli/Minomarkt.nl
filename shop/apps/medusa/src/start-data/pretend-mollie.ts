import type { MedusaContainer } from '@medusajs/framework/types';
import { toEuros } from '@minomarkt/money';
import { addMinutes } from '@minomarkt/shared/dates';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { PayMethod } from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { PageAction } from '../../../../infra/local/mollie/page.ts';
import {
    PaymentChoice,
    RefundAnswer as MollieRefundAnswer,
} from '../../../../infra/local/mollie/store.ts';
import {
    PaymentAnswer,
    RefundAnswer,
} from '../../../../infra/start-data/data/orders.ts';
import { readEnvironment } from '../environment';
import { ORDERS_MODULE } from '../modules/orders';
import { readRecord } from '../modules/orders/history';
import type { OrdersService } from '../modules/orders/service';
import { readKey } from '../modules/system/settings/read';
import { readAttempts } from '../workflows/payments/attempts';
import { expireHold } from '../workflows/payments/expire-hold';
import { retryPayment } from '../workflows/payments/retry-payment';
import { askMollie, settlePayment } from '../workflows/payments/settle-payment';
import { startSaving } from '../workflows/settings/change-settings';
import { readOwnerSettings } from '../workflows/settings/read/owner-settings';
import { atMoment } from './clock';
import { newAct } from './example-shop';

const INVENTED_KEY = 'test_invented_key_of_the_pretend_mollie';
const LONGEST_ANSWER_MS = 10_000;

const CHOICES = {
    [PaymentAnswer.Cancelled]: PaymentChoice.Canceled,
    [PaymentAnswer.Double]: PaymentChoice.Double,
    [PaymentAnswer.Expired]: PaymentChoice.Expired,
    [PaymentAnswer.Failed]: PaymentChoice.Failed,
    [PaymentAnswer.Late]: PaymentChoice.Late,
    [PaymentAnswer.NoAnswer]: PaymentChoice.NoAnswer,
    [PaymentAnswer.Open]: null,
    [PaymentAnswer.Paid]: PaymentChoice.Paid,
} as const satisfies Record<PaymentAnswer, PaymentChoice | null>;

const REFUND_ANSWERS = {
    [RefundAnswer.Done]: MollieRefundAnswer.Accept,
    [RefundAnswer.Queued]: MollieRefundAnswer.Queue,
    [RefundAnswer.Refused]: MollieRefundAnswer.Refuse,
} as const satisfies Record<RefundAnswer, MollieRefundAnswer>;

export interface PaymentTurn {
    readonly answer: PaymentAnswer;
    readonly method: PayMethod;
}

function placeOf(path: string): URL | null {
    const { MOLLIE_API_ENDPOINT } = readEnvironment();
    return MOLLIE_API_ENDPOINT === undefined
        ? null
        : new URL(path, MOLLIE_API_ENDPOINT);
}

export async function mollieAnswers(): Promise<boolean> {
    const place = placeOf('/');
    if (place === null) {
        return false;
    }
    return fetch(place, {
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    }).then(
        ({ ok }) => ok,
        () => false,
    );
}

export async function ensureMollieKey(
    container: MedusaContainer,
    owner: StaffPerson,
): Promise<void> {
    const known = await readKey(SettingGroup.Keys, 'mollieKey');
    if (known.ok) {
        return;
    }
    const { version } = await readOwnerSettings(container, SettingGroup.Keys);
    await startSaving(container, owner, SettingGroup.Keys, {
        content: {},
        keys: { mollieKey: INVENTED_KEY },
        version,
    });
}

async function tellMollie(
    path: string,
    fields: Readonly<Record<string, string>>,
): Promise<void> {
    const place = placeOf(path);
    if (place === null) {
        throw new Error('The pretend Mollie has no address');
    }
    const answer = await fetch(place, {
        body: new URLSearchParams(fields),
        method: 'POST',
        redirect: 'manual',
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    if (answer.status >= 400) {
        throw new Error(`The pretend Mollie refused: ${answer.status}`);
    }
}

async function lastPaymentOf(
    container: MedusaContainer,
    orderId: string,
): Promise<{ attemptId: string; mollieId: string }> {
    const attempts = await readAttempts(container, orderId);
    const [last] = attempts.toSorted(
        (one, other) => other.attempt - one.attempt,
    );
    if (!last?.mollie_id) {
        throw new Error(`Order ${orderId} has no payment at Mollie`);
    }
    return { attemptId: last.id, mollieId: last.mollie_id };
}

async function choose(
    container: MedusaContainer,
    orderId: string,
    choice: PaymentChoice,
): Promise<void> {
    const { mollieId } = await lastPaymentOf(container, orderId);
    await tellMollie(`/pay/${mollieId}`, { choice });
}

export async function endHold(
    container: MedusaContainer,
    orderId: string,
): Promise<void> {
    const { hold_until: end } = await readRecord(
        container.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    if (end !== null) {
        await atMoment(addMinutes(new Date(end), 1), () =>
            expireHold(container, { orderId }),
        );
    }
}

export async function answerPayments(
    container: MedusaContainer,
    orderId: string,
    turns: readonly PaymentTurn[],
): Promise<void> {
    for (const [place, { answer, method }] of turns.entries()) {
        if (place > 0) {
            await retryPayment(container, {
                ...newAct(),
                actor: { kind: ActorKind.Guest },
                cardToken: null,
                channel: Channel.Site,
                method,
                orderId,
            });
        }
        const choice = CHOICES[answer];
        if (choice !== null) {
            await choose(container, orderId, choice);
        }
        if (answer === PaymentAnswer.Late) {
            await endHold(container, orderId);
            await choose(container, orderId, PaymentChoice.Paid);
        }
        if (choice !== null && answer !== PaymentAnswer.NoAnswer) {
            await askMollie(container, orderId);
        }
    }
}

export async function setRefundAnswer(
    container: MedusaContainer,
    orderId: string,
    answer: RefundAnswer,
): Promise<void> {
    const { mollieId } = await lastPaymentOf(container, orderId);
    await tellMollie(`/pay/${mollieId}/actions`, {
        action: PageAction.RefundAnswer,
        answer: REFUND_ANSWERS[answer],
    });
}

export async function chargeBack(
    container: MedusaContainer,
    orderId: string,
    cents: number,
): Promise<void> {
    const { attemptId, mollieId } = await lastPaymentOf(container, orderId);
    await tellMollie(`/pay/${mollieId}/actions`, {
        action: PageAction.ChargeBack,
        amount: toEuros(cents),
    });
    await settlePayment(container, { orderId, paymentId: attemptId });
}
