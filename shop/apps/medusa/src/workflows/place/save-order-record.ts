import { randomBytes } from 'node:crypto';

import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import type { Day, Moment } from '@minomarkt/shared/shapes/basics';
import type {
    OrderMeasuring,
    OrderOrigin,
} from '@minomarkt/shared/shapes/measuring';
import type { Contact } from '@minomarkt/shared/shapes/people';
import { OrderState, type WayToPay } from '@minomarkt/shared/values/order';
import type { Channel } from '@minomarkt/shared/values/people';

import { personKeys } from '../../lib/person-key.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';

const ACCESS_KEY_BYTES = 32;

export interface NewOrderRecord {
    readonly orderId: string;
    readonly visibleNumber: number;
    readonly wayToPay: WayToPay;
    readonly channel: typeof Channel.Dashboard | typeof Channel.Site;
    readonly contact: Pick<Contact, 'email' | 'phone'>;
    readonly origin: OrderOrigin;
    readonly measuring: OrderMeasuring | null;
    readonly holdUntil: Date | Moment | null;
    readonly placedAt: Date | Moment;
    readonly preorderDay: Day | null;
    readonly reviewNoticeShown: boolean;
    readonly reviewRefused: boolean;
    readonly pickupConfirmed: boolean;
    readonly wantsAccount: boolean;
    readonly note: string;
}

export const saveOrderRecord = createStep(
    'save-order-record',
    async (input: NewOrderRecord, { container }) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const { orderId } = input;
        const [known] = await orders.listOrderRecords(
            { order_id: orderId },
            { take: 1 },
        );
        if (known) {
            return new StepResponse({ accessKey: known.access_key }, null);
        }
        const note = input.note.trim();
        const { emailKey, phoneKey } = personKeys(input.contact);
        const saved = note
            ? await orders.createOrderNotes({
                  order_id: orderId,
                  text: note,
                  person: null,
                  from_customer: true,
                  visible_to_customer: true,
              })
            : null;
        try {
            const record = await orders.createOrderRecords({
                order_id: orderId,
                state: OrderState.WaitingForPayment,
                visible_number: input.visibleNumber,
                access_key: randomBytes(ACCESS_KEY_BYTES).toString('base64url'),
                way_to_pay: input.wayToPay,
                channel: input.channel,
                email_key: emailKey ?? null,
                phone_key: phoneKey ?? null,
                origin: input.origin.source,
                origin_detail: input.origin.detail || null,
                hold_until:
                    input.holdUntil === null ? null : new Date(input.holdUntil),
                preorder_day: input.preorderDay,
                review_notice: input.reviewNoticeShown,
                review_objection: input.reviewRefused,
                pickup_confirmed: input.pickupConfirmed,
                measuring: input.measuring,
                wants_account: input.wantsAccount,
                placed_at: new Date(input.placedAt),
            });
            return new StepResponse(
                { accessKey: record.access_key },
                { recordId: record.id, noteId: saved?.id ?? null },
            );
        } catch (error) {
            if (saved) {
                await orders.deleteOrderNotes(saved.id);
            }
            throw error;
        }
    },
    async (saved, { container }) => {
        if (!saved) {
            return;
        }
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        await orders.deleteOrderRecords(saved.recordId);
        if (saved.noteId !== null) {
            await orders.deleteOrderNotes(saved.noteId);
        }
    },
);
