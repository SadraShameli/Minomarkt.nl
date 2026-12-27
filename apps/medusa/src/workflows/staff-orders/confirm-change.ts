import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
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
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf } from '~/modules/staff/access/log';

import { changeContact } from '../orders/change-contact.ts';
import { changeOrder } from '../orders/change-order.ts';
import { previewChange } from '../orders/preview-change.ts';
import { orRefuse } from '../orders/staff-step.ts';
import { finishStoppedChange } from '../orders/stopped-change.ts';
import { refuseOrder } from '../place/change-state.ts';
import {
    changeMoneyText,
    lostPackageTexts,
    needsNewLink,
} from './change-text.ts';
import {
    type Asker,
    askThenDo,
    Confirmed,
    requireEmail,
} from './confirmation.ts';
import { findRecord } from './read/find-record.ts';
import { readOrder } from './read/read-order.ts';
import { ChangeWork } from './shapes.ts';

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
        return previewChange(scope, {
            ...change,
            actor: actorOf(asker.person),
            orderId,
        });
    });
}

async function linesOf(
    scope: MedusaContainer,
    asker: Asker,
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
            `Nieuwe gegevens: ${[`${firstName} ${lastName}`.trim(), phone, email ?? 'geen e-mailadres'].join(', ')}.`,
            'Dit wijzigt alleen deze bestelling.',
        ];
    }
    const { lines, newDishes, newPackages, payDifference } = change;
    const preview = await previewChange(scope, {
        actor: actorOf(asker.person),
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
    if (change.tellCustomer || needsNewLink(preview, state)) {
        requireEmail((await readOrder(scope, orderId)).contact.email);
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
                key: randomUUID(),
                orderId,
            };
            const lines = await orRefuse(scope, changeOf(asker, orderId), () =>
                linesOf(scope, asker, change),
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
