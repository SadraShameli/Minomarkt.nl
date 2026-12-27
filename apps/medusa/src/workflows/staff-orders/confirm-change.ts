import type { MedusaContainer } from '@medusajs/framework/types';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import { cleanPhone } from '@minomarkt/shared/phone';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import {
    ChangeContactInput,
    ChangeOrderInput,
    type OrderForStaff,
} from '@minomarkt/shared/shapes/order';
import type { ChangePreview } from '@minomarkt/shared/shapes/refund';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf } from '~/modules/staff/access/log';
import {
    requireMailOn,
    requireUsableEmail,
} from '~/workflows/messages/require-mail';
import { changeContact } from '~/workflows/orders/change-contact';
import { changeOrder } from '~/workflows/orders/change-order';
import { previewChange } from '~/workflows/orders/preview-change';
import { finishStoppedChange } from '~/workflows/orders/settle-difference';
import { orRefuse } from '~/workflows/orders/staff-step';
import { refuseOrder } from '~/workflows/place/change-state';

import { changeMoneyText, lostPackageTexts, needsNewLink } from './change-text';
import { type Asker, askThenDo, Confirmed } from './confirmation';
import { findRecord } from './read/find-record';
import { readOrder } from './read/read-order';
import { ChangeWork } from './shapes';

const { shape } = ChangeOrderInput;

export const PreviewChangeBody = z.strictObject({
    lines: shape.lines.default([]),
    newDishes: shape.newDishes.default([]),
    newPackages: shape.newPackages.default([]),
    payDifference: shape.payDifference.default(WayToPay.Cash),
});
export type PreviewChangeBody = z.infer<typeof PreviewChangeBody>;

const seenState = z.enum(OrderState);

const NewContact = z.strictObject({
    contact: ChangeContactInput.shape.contact,
    seenState,
    work: z.literal(ChangeWork.Contact),
});

const NewContent = PreviewChangeBody.extend({
    previewKey: shape.previewKey,
    seenState,
    tellCustomer: shape.tellCustomer.default(false),
    work: z.literal(ChangeWork.Order),
});

const asked = { key: ActionKey, orderId: Id };

const StoredChange = z.discriminatedUnion('work', [
    NewContact.extend(asked),
    NewContent.extend(asked),
]);
type StoredChange = z.infer<typeof StoredChange>;

export const ChangeBody = z.union([
    Confirmed,
    z.discriminatedUnion('work', [NewContact, NewContent]),
]);
export type ChangeBody = z.infer<typeof ChangeBody>;

function changeOf({ channel, person }: Asker, orderId: string) {
    return {
        action: StaffAction.OrderChange,
        actor: actorOf(person),
        channel,
        subject: orderId,
    };
}

export async function startChangePreview(
    scope: MedusaContainer,
    asker: Asker,
    orderId: string,
    change: PreviewChangeBody,
): Promise<ChangePreview> {
    return orRefuse(scope, changeOf(asker, orderId), async () => {
        await findRecord(scope, orderId);
        await finishStoppedChange(scope, orderId);
        return previewChange(scope, { ...change, orderId });
    });
}

async function linesOf(
    scope: MedusaContainer,
    change: StoredChange,
): Promise<string[]> {
    const { orderId } = change;
    await finishStoppedChange(scope, orderId);
    const { state } = await findRecord(scope, orderId);
    if (state === OrderState.Cancelled) {
        return refuseOrder(scope, orderId);
    }
    if (state !== change.seenState) {
        return refuseOrder(scope, orderId, ProblemCode.ChangedMeanwhile);
    }
    if (change.work === ChangeWork.Contact) {
        const { email, firstName, lastName, phone } = change.contact;
        if (cleanPhone(phone) === null) {
            throwProblem(ProblemCode.InvalidPhone, {});
        }
        return [
            `Nieuwe gegevens: ${[fromPerson(`${firstName} ${lastName}`.trim()), phone, email ?? 'geen e-mailadres'].join(', ')}.`,
            'Dit wijzigt alleen deze bestelling.',
        ];
    }
    const { lines, newDishes, newPackages, payDifference } = change;
    const preview = await previewChange(scope, {
        lines,
        newDishes,
        newPackages,
        orderId,
        payDifference,
        previewKey: change.previewKey,
    });
    if (preview.key !== change.previewKey) {
        return refuseOrder(scope, orderId, ProblemCode.ChangedMeanwhile);
    }
    const isLinkNeeded = needsNewLink(preview, state);
    if (change.tellCustomer || isLinkNeeded) {
        const { contact } = await readOrder(scope, orderId);
        await requireUsableEmail(scope, contact.email);
    }
    if (isLinkNeeded) {
        await requireMailOn(MessageKind.PaymentLink);
    }
    return [
        `Het totaal wordt ${amountText(preview.new.total.netCents)} (was ${amountText(preview.old.total.netCents)}).`,
        changeMoneyText(preview, state),
        ...lostPackageTexts(preview),
        change.tellCustomer
            ? 'De klant krijgt de nieuwe gegevens per e-mail.'
            : 'De klant krijgt de nieuwe gegevens niet vanzelf.',
    ];
}

async function carryOut(
    scope: MedusaContainer,
    { channel, person }: Asker,
    change: StoredChange,
): Promise<void> {
    const act = { actor: actorOf(person), channel };
    if (change.work === ChangeWork.Contact) {
        const { contact, key, orderId } = change;
        await changeContact(scope, { ...act, contact, key, orderId });
        return;
    }
    const { work: _work, ...content } = change;
    await changeOrder(scope, { ...act, ...content });
}

export async function startChanging(
    scope: MedusaContainer,
    asker: Asker,
    orderId: string,
    body: ChangeBody,
): Promise<OrderForStaff> {
    await askThenDo(scope, asker, body, {
        action: StaffAction.OrderChange,
        ask: async (wanted) => {
            const change: StoredChange = {
                ...wanted,
                key: crypto.randomUUID(),
                orderId,
            };
            const lines = await orRefuse(scope, changeOf(asker, orderId), () =>
                linesOf(scope, change),
            );
            return askConfirmation(
                scope,
                asker.person,
                StaffAction.OrderChange,
                change,
                lines,
                { subject: orderId },
            );
        },
        carryOut: (stored) => carryOut(scope, asker, stored),
        isSame: (stored) => stored.orderId === orderId,
        stored: StoredChange,
    });
    return readOrder(scope, orderId);
}
