import type {
    MedusaContainer,
    UpdateOrderDTO,
} from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { Moment } from '@minomarkt/shared/shapes/basics';
import type { ContactInput } from '@minomarkt/shared/shapes/people';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { personKeys } from '~/lib/person-key';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import { readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { findUnlogged } from '~/modules/staff/access/log';

import { logAction, type LogActionInput } from '../access/log-action.ts';
import { readActorOfChange } from '../place/change-state.ts';

interface OwnOrder {
    readonly orderId: string;
}

const StoredContact = z.object({
    email: z.string().nullable(),
    shipping_address: z.object({
        first_name: z.string().nullable(),
        last_name: z.string().nullable(),
        phone: z.string().nullable(),
    }),
});

export const StoredContactChange = z.object({
    at: Moment,
    channel: z.enum(Channel),
    fields: z.array(z.string()),
    id: z.string(),
    person: z.string().nullable(),
    removesEmail: z.boolean(),
});
export type StoredContactChange = z.infer<typeof StoredContactChange>;

const Notes = z.record(z.string(), z.unknown());

const WithChange = z.object({
    contact_change: StoredContactChange.optional(),
});

const CHANGE = `"metadata"->'contact_change'`;

const HAS_CHANGE = `${CHANGE} is not null and "deleted_at" is null`;

const CHANGED_CONTACTS = `
    select "id" from "order"
    where ${HAS_CHANGE} and "updated_at" between ? and ?`;

export const CHANGED_CONTACTS_INDEX = `
    create index if not exists "IDX_order_contact_change"
        on "order" ("updated_at")
        where ${HAS_CHANGE}`;

export const CHANGED_CONTACTS_STATISTIC = `
    create statistics if not exists "STAT_order_contact_change"
        on (${CHANGE}) from "order"`;

const Rows = z.object({ rows: z.array(z.object({ id: z.string() })) });

export async function readContact(
    scope: MedusaContainer,
    orderId: string,
): Promise<ContactInput> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: [
                'email',
                'shipping_address.first_name',
                'shipping_address.last_name',
                'shipping_address.phone',
            ],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    const { email, shipping_address: address } = StoredContact.parse(data[0]);
    return {
        firstName: address.first_name ?? '',
        lastName: address.last_name ?? '',
        phone: address.phone ?? '',
        email,
    };
}

async function readNotes(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<Map<string, Record<string, unknown>>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', 'metadata'],
            filters: { id: [...orderIds] },
        });
    return new Map(
        data.map(({ id, metadata }) => [id, Notes.parse(metadata ?? {})]),
    );
}

export async function readContactChange(
    scope: MedusaContainer,
    orderId: string,
): Promise<StoredContactChange | null> {
    const notes = await readNotes(scope, [orderId]);
    return WithChange.parse(notes.get(orderId) ?? {}).contact_change ?? null;
}

export async function notesWithChange(
    scope: MedusaContainer,
    orderId: string,
    change: StoredContactChange,
): Promise<Record<string, unknown>> {
    const notes = await readNotes(scope, [orderId]);
    return { ...notes.get(orderId), contact_change: change };
}

function lineOfChange(orderId: string, { id }: StoredContactChange) {
    return {
        action: StaffAction.OrderChange,
        key: `order-contact:${id}`,
        subject: orderId,
    };
}

async function findUnfollowed(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<string[]> {
    if (orderIds.length === 0) {
        return [];
    }
    const lines = [...(await readNotes(scope, orderIds))].flatMap(
        ([orderId, notes]) => {
            const { contact_change: change } = WithChange.parse(notes);
            return change === undefined ? [] : [lineOfChange(orderId, change)];
        },
    );
    return (await findUnlogged(scope, lines)).map(({ subject }) => subject);
}

export async function findUnfollowedContacts(
    scope: MedusaContainer,
    since: Date,
    settled: Date,
): Promise<string[]> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(CHANGED_CONTACTS, [since, settled]);
    return findUnfollowed(
        scope,
        Rows.parse(found).rows.map(({ id }) => id),
    );
}

const readContactToFollow = createStep(
    'read-contact-to-follow',
    async ({ orderId }: OwnOrder, { container }) => {
        const change = await readContactChange(container, orderId);
        if (change === null) {
            throw new Error(`The contact of order ${orderId} never changed.`);
        }
        const entry: LogActionInput = {
            ...lineOfChange(orderId, change),
            channel: change.channel,
            details: { changed: true, fields: change.fields },
            person: await readActorOfChange(container, change),
            result: ActionResult.Done,
        };
        return new StepResponse({ entry, removesEmail: change.removesEmail });
    },
);

function withEmail(email: string | null): UpdateOrderDTO {
    return { email } as UpdateOrderDTO;
}

const removeEmail = createStep(
    'remove-email-of-order',
    async ({ orderId }: OwnOrder, { container }) => {
        const { email } = await readContact(container, orderId);
        await container
            .resolve(Modules.ORDER)
            .updateOrders({ id: orderId }, withEmail(null));
        return new StepResponse(undefined, { email, orderId });
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve(Modules.ORDER)
                .updateOrders({ id: before.orderId }, withEmail(before.email));
        }
    },
);

interface KeysOfRow {
    readonly email_key: string | null;
    readonly id: string;
    readonly phone_key: string | null;
}

interface KeysBefore {
    readonly record: KeysOfRow;
    readonly uses: readonly KeysOfRow[];
}

async function writeKeys(
    scope: MedusaContainer,
    { record, uses }: KeysBefore,
): Promise<void> {
    await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .updateCouponUses([...uses]);
    await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .updateOrderRecords(record);
}

function keysOf({ email_key, id, phone_key }: KeysOfRow): KeysOfRow {
    return { email_key, id, phone_key };
}

const savePersonKeys = createStep(
    'save-person-keys-of-order',
    async ({ orderId }: OwnOrder, { container }) => {
        const [contact, record, uses] = await Promise.all([
            readContact(container, orderId),
            readRecord(
                container.resolve<OrdersService>(ORDERS_MODULE),
                orderId,
            ),
            container
                .resolve<CouponsService>(COUPONS_MODULE)
                .listCouponUses({ order_id: orderId }),
        ]);
        const before: KeysBefore = {
            record: keysOf(record),
            uses: uses.map(keysOf),
        };
        const { emailKey, phoneKey } = personKeys(contact);
        const keys = {
            email_key: emailKey ?? null,
            phone_key: phoneKey ?? null,
        };
        try {
            await writeKeys(container, {
                record: { ...keys, id: record.id },
                uses: uses.map(({ id }) => ({ ...keys, id })),
            });
        } catch (error) {
            await writeKeys(container, before);
            throw error;
        }
        return new StepResponse(undefined, before);
    },
    async (before, { container }) => {
        if (before) {
            await writeKeys(container, before);
        }
    },
);

export const followContact = createWorkflow(
    'follow-contact-change',
    (input: WorkflowData<OwnOrder>) => {
        const { orderId } = input;
        const found = readContactToFollow({ orderId });
        when(
            'email-is-removed',
            { found },
            (given) => given.found.removesEmail,
        ).then(() => {
            removeEmail({ orderId });
        });
        savePersonKeys({ orderId });
        emitEventStep({
            eventName: ShopEvent.OrderChanged,
            data: { orderId },
        });
        logAction(found.entry);
        return new WorkflowResponse(orderId);
    },
);

export async function finishContact(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if ((await findUnfollowed(scope, [orderId])).length > 0) {
        await followContact(scope).run({ input: { orderId } });
    }
}
