import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { OrderedPackage } from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { AmountPart, BookingState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { COUPONS_MODULE } from '../../../modules/coupons/index.ts';
import type { CouponUse } from '../../../modules/coupons/models/coupon-use.ts';
import type { CouponsService } from '../../../modules/coupons/service.ts';
import { DISH_MODULE } from '../../../modules/dish/index.ts';
import type { DishService } from '../../../modules/dish/service.ts';
import { DOCUMENTS_MODULE } from '../../../modules/documents/index.ts';
import type { Document } from '../../../modules/documents/models/document.ts';
import type { DocumentsService } from '../../../modules/documents/service.ts';
import type {
    OrderRow,
    StateChangeRow,
} from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrderNote } from '../../../modules/orders/models/order-note.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PEOPLE_MODULE } from '../../../modules/people/index.ts';
import type { PeopleService } from '../../../modules/people/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { PickupBooking } from '../../../modules/pickup/models/pickup-booking.ts';
import type { PickupService } from '../../../modules/pickup/service.ts';
import { POINTS_MODULE } from '../../../modules/points/index.ts';
import type { PointsEntry } from '../../../modules/points/models/points-entry.ts';
import type { PointsService } from '../../../modules/points/service.ts';
import { PRINTING_MODULE } from '../../../modules/printing/index.ts';
import type { PrintJobEvent } from '../../../modules/printing/models/print-job-event.ts';
import type { PrintingService } from '../../../modules/printing/service.ts';
import { LoggedAction } from '../../../modules/staff/access/log-details.ts';
import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { ActionLog } from '../../../modules/staff/models/action-log.ts';
import type { StaffService } from '../../../modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { Message } from '../../../modules/system/models/message.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import { isSmsOn } from '../../../modules/system/settings/services-on.ts';
import { lineAllergens } from '../../menu/line-allergens.ts';
import { toTerm } from '../../menu/read-catalogue.ts';
import {
    type MessageForStaff,
    readMessagesOfOrder,
} from '../../messages/message-overview.ts';
import {
    readUsable,
    SubjectType,
    subjectText,
} from '../../messages/person-message.ts';
import { AlertPlace } from '../../messages/raise-alert.ts';
import { AddressNotes } from '../../orders/read/collector.ts';
import { readCustomerOf } from '../../orders/read-order-points.ts';
import { choicesOf } from './order-lines.ts';
import { type MoneyRows, readMoneyRows } from './order-money.ts';

export type BookingRow = InferTypeOf<typeof PickupBooking>;
export type NoteRow = InferTypeOf<typeof OrderNote>;
export type PointsRow = InferTypeOf<typeof PointsEntry>;
export type LogRow = InferTypeOf<typeof ActionLog>;
export type PrintRow = Pick<
    InferTypeOf<typeof PrintJobEvent>,
    'id' | 'person' | 'state' | 'time'
>;
export type AlertRow = Pick<
    InferTypeOf<typeof Message>,
    'created_at' | 'key' | 'kind' | 'subject'
>;
export type CouponUseRow = InferTypeOf<typeof CouponUse> & {
    readonly code: string;
};

const text = z.string().nullish();

const rowsOf = <Row extends z.ZodType>(row: Row) =>
    z
        .array(row)
        .nullish()
        .transform((rows) => rows ?? []);

export const MedusaOrder = z.object({
    email: text,
    shipping_address: z
        .object({
            first_name: text,
            last_name: text,
            metadata: AddressNotes,
            phone: text,
        })
        .nullish(),
    items: rowsOf(
        z.object({
            id: z.string(),
            product_id: text,
            variant_sku: text,
            metadata: z
                .object({
                    package: OrderedPackage.nullish(),
                    position: z.number().nullish(),
                })
                .nullish(),
            adjustments: rowsOf(
                z.object({ amount: z.coerce.number(), code: text }),
            ),
        }),
    ),
});
export type MedusaOrder = z.infer<typeof MedusaOrder>;

export const ProductOfLine = z.object({
    id: z.string(),
    handle: z.string(),
    status: z.string(),
    metadata: z
        .object({ google_id: z.coerce.string().optional() })
        .nullish(),
    images: rowsOf(
        z.object({
            id: z.string(),
            url: z.string(),
            rank: z.number(),
            metadata: z
                .object({ photo_id: z.coerce.string().optional() })
                .nullish(),
        }),
    ),
    dish_details: z.object({ mail_note: text }).nullish(),
});
export type ProductOfLine = z.infer<typeof ProductOfLine>;

const PromotionCodes = z.array(z.object({ id: z.string(), code: z.string() }));

export interface OrderFacts {
    readonly alerts: readonly AlertRow[];
    readonly allergens: ReadonlyMap<
        string,
        Pick<OrderLine, 'allergens' | 'allergensChecked'>
    >;
    readonly allergensToAvoid: readonly Term[];
    readonly booking: BookingRow | null;
    readonly changes: readonly StateChangeRow[];
    readonly coupons: readonly CouponUseRow[];
    readonly customerId: string | null;
    readonly documents: readonly Pick<
        InferTypeOf<typeof Document>,
        'id' | 'kind' | 'made_on' | 'number'
    >[];
    readonly getsMessages: boolean;
    readonly logs: readonly LogRow[];
    readonly messages: readonly MessageForStaff[];
    readonly money: MoneyRows;
    readonly notes: readonly NoteRow[];
    readonly order: MedusaOrder;
    readonly people: ReadonlyMap<string, NamedPerson>;
    readonly points: readonly PointsRow[];
    readonly prints: readonly PrintRow[];
    readonly products: ReadonlyMap<string, ProductOfLine>;
    readonly record: OrderRow;
}

function queryOf(scope: MedusaContainer) {
    return scope.resolve(ContainerRegistrationKeys.QUERY);
}

async function readMedusaOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<MedusaOrder> {
    const { data } = await queryOf(scope).graph(
        {
            entity: 'order',
            fields: [
                'id',
                'email',
                'shipping_address.first_name',
                'shipping_address.last_name',
                'shipping_address.metadata',
                'shipping_address.phone',
                'items.*',
                'items.adjustments.*',
            ],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    return MedusaOrder.parse(data[0]);
}

async function readProducts(
    scope: MedusaContainer,
    { items }: MedusaOrder,
): Promise<ReadonlyMap<string, ProductOfLine>> {
    const ids = [...new Set(items.flatMap((item) => item.product_id ?? []))];
    if (ids.length === 0) {
        return new Map();
    }
    const { data } = await queryOf(scope).graph({
        entity: 'product',
        fields: [
            'id',
            'handle',
            'status',
            'metadata',
            'images.id',
            'images.url',
            'images.rank',
            'images.metadata',
            'dish_details.mail_note',
        ],
        filters: { id: ids },
    });
    return new Map(
        z
            .array(ProductOfLine)
            .parse(data)
            .map((product) => [product.id, product]),
    );
}

async function readCoupons(
    scope: MedusaContainer,
    orderId: string,
): Promise<CouponUseRow[]> {
    const uses = await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .listCouponUses(
            { order_id: orderId },
            { order: { created_at: 'ASC', id: 'ASC' } },
        );
    if (uses.length === 0) {
        return [];
    }
    const { data } = await queryOf(scope).graph({
        entity: 'promotion',
        fields: ['id', 'code'],
        filters: { id: uses.map((use) => use.promotion_id) },
    });
    const codes = new Map(
        PromotionCodes.parse(data).map(({ code, id }) => [id, code]),
    );
    return uses.map((use) => ({
        ...use,
        code: codes.get(use.promotion_id) ?? '',
    }));
}

export function bookingOfNow(
    newestFirst: readonly BookingRow[],
): BookingRow | null {
    return (
        newestFirst.find(({ state }) => state === BookingState.Active) ??
        newestFirst[0] ??
        null
    );
}

async function readBooking(
    scope: MedusaContainer,
    orderId: string,
): Promise<BookingRow | null> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            { order_id: orderId },
            { order: { created_at: 'DESC', id: 'DESC' } },
        );
    return bookingOfNow(bookings);
}

async function readAlerts(
    scope: MedusaContainer,
    orderId: string,
): Promise<AlertRow[]> {
    const subject = subjectText({ id: orderId, type: SubjectType.Order });
    return scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
        {
            place: AlertPlace.Dashboard,
            $or: [
                { subject },
                {
                    key: {
                        $like: `alert:${AlertKind.StockBelow}:%:${orderId}:${AlertPlace.Dashboard}`,
                    },
                },
            ],
        },
        { order: { created_at: 'ASC', id: 'ASC' } },
    );
}

async function readGetsMessages(
    scope: MedusaContainer,
    { email, shipping_address: address }: MedusaOrder,
): Promise<boolean> {
    const usable = await readUsable(scope, { email, phone: address?.phone });
    return (
        usable.email !== null ||
        (usable.phone !== null && (await isSmsOn()))
    );
}

async function readPrints(
    scope: MedusaContainer,
    orderId: string,
): Promise<PrintRow[]> {
    const jobs = await scope
        .resolve<PrintingService>(PRINTING_MODULE)
        .listPrintJobs({ order_id: orderId }, { relations: ['events'] });
    return jobs.flatMap(({ events }) => events);
}

async function readAllergensToAvoid(
    scope: MedusaContainer,
    customerId: string | null,
    isFinished: boolean,
): Promise<Term[]> {
    if (customerId === null || isFinished) {
        return [];
    }
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles({ customer_id: customerId }, { take: 1 });
    const avoided = profile?.allergens ?? [];
    if (avoided.length === 0) {
        return [];
    }
    const terms = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms(
            { id: avoided, kind: TermKind.Allergen },
            { order: { position: 'ASC', name: 'ASC' } },
        );
    return terms.map(toTerm);
}

async function readLineAllergens(
    scope: MedusaContainer,
    { items }: MedusaOrder,
    { lines }: MoneyRows,
): Promise<OrderFacts['allergens']> {
    const dishIds = new Map(
        items.map((item) => [item.id, item.product_id ?? null]),
    );
    const goods = lines.filter(({ part }) => part === AmountPart.Goods);
    const found = await lineAllergens(
        scope,
        goods.map((line) => ({
            choices: choicesOf(line),
            dishId: dishIds.get(line.line_item_id) ?? null,
        })),
    );
    return new Map(
        goods.flatMap((line, place) => {
            const allergens = found[place];
            return allergens ? [[line.line_item_id, allergens] as const] : [];
        }),
    );
}

async function readPeople(
    scope: MedusaContainer,
    ids: readonly (string | null)[],
): Promise<ReadonlyMap<string, NamedPerson>> {
    const known = [...new Set(ids.filter((id) => id !== null))];
    if (known.length === 0) {
        return new Map();
    }
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({ id: known }, { select: ['id', 'name'] });
    return new Map(members.map(({ id, name }) => [id, { id, name }]));
}

export async function readOrderFacts(
    scope: MedusaContainer,
    record: OrderRow,
): Promise<OrderFacts> {
    const orderId = record.order_id;
    const ofOrder = { order_id: orderId };
    const inOrder = { order: { created_at: 'ASC', id: 'ASC' } } as const;
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [order, moneyOf, customerId] = await Promise.all([
        readMedusaOrder(scope, orderId),
        readMoneyRows(scope, [orderId]),
        readCustomerOf(scope, orderId),
    ]);
    const money = moneyOf(orderId);
    const [
        alerts,
        allergens,
        allergensToAvoid,
        booking,
        changes,
        coupons,
        documents,
        getsMessages,
        logs,
        messages,
        notes,
        points,
        prints,
        products,
    ] = await Promise.all([
        readAlerts(scope, orderId),
        readLineAllergens(scope, order, money),
        readAllergensToAvoid(scope, customerId, record.ended_at !== null),
        readBooking(scope, orderId),
        orders.listOrderStateChanges(ofOrder, {
            order: { changed_at: 'ASC', id: 'ASC' },
        }),
        readCoupons(scope, orderId),
        scope
            .resolve<DocumentsService>(DOCUMENTS_MODULE)
            .listDocuments(ofOrder, {
                order: { made_on: 'ASC', id: 'ASC' },
                select: ['id', 'kind', 'made_on', 'number'],
            }),
        readGetsMessages(scope, order),
        scope.resolve<StaffService>(STAFF_MODULE).listActionLogs(
            {
                action: { $ne: LoggedAction.PersonView },
                subject: [orderId, String(record.visible_number)],
            },
            { order: { time: 'ASC', id: 'ASC' } },
        ),
        readMessagesOfOrder(scope, orderId),
        orders.listOrderNotes(ofOrder, inOrder),
        scope
            .resolve<PointsService>(POINTS_MODULE)
            .listPointsEntries(ofOrder, inOrder),
        readPrints(scope, orderId),
        readProducts(scope, order),
    ]);
    const people = await readPeople(
        scope,
        [
            changes,
            logs,
            money.cash,
            money.refunds,
            notes,
            points,
            prints,
        ].flatMap((rows) => rows.map(({ person }) => person)),
    );
    return {
        alerts,
        allergens,
        allergensToAvoid,
        booking,
        changes,
        coupons,
        customerId,
        documents,
        getsMessages,
        logs,
        messages,
        money,
        notes,
        order,
        people,
        points,
        prints,
        products,
        record,
    };
}
