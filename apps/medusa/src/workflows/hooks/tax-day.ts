import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import {
    updateOrderTaxLinesWorkflow,
    updateTaxLinesWorkflow,
    upsertTaxLinesWorkflow,
} from '@medusajs/medusa/core-flows';
import { dayOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { CartNotes } from '@minomarkt/shared/shapes/cart';
import { BookingState, VatDay } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { HiddenProduct } from '~/lib/hidden-products';
import { idsOf } from '~/lib/ids-of';
import { LEDGER_MODULE } from '~/modules/ledger/index';
import type { LedgerService } from '~/modules/ledger/service';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { readSettings } from '~/modules/system/settings/read';
import type { VatContext } from '~/modules/vat/service';

const WithId = z.object({ id: z.string() });

const NotesOfCart = z.object({
    shop: CartNotes.pick({ pickup: true }).optional(),
});

const CartsWithNotes = z.array(z.object({ metadata: NotesOfCart.nullish() }));

async function countsPickupDay(): Promise<boolean> {
    const { vatDay } = await readSettings(SettingGroup.Ordering, {
        fresh: true,
    });
    return vatDay === VatDay.PickupDay;
}

async function readTaxDayOfCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<Day> {
    const today = dayOf(new Date());
    if (!(await countsPickupDay())) {
        return today;
    }
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'cart',
            fields: ['metadata'],
            filters: { id: cartId },
        },
        { throwIfKeyNotFound: true },
    );
    const [cart] = CartsWithNotes.parse(data);
    return cart?.metadata?.shop?.pickup?.day ?? today;
}

export async function readTaxDayOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<Day> {
    if (await countsPickupDay()) {
        const bookings = await scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings(
                { order_id: orderId },
                { order: { created_at: 'DESC' } },
            );
        const booking =
            bookings.find(({ state }) => state === BookingState.Active) ??
            bookings[0];
        if (!booking) {
            throw new Error(`Order ${orderId} has no pickup booking.`);
        }
        return booking.day;
    }
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId }, { take: 1 });
    if (!record) {
        throw new Error(`Order ${orderId} has no record.`);
    }
    return dayOf(record.placed_at);
}

async function readVatContext(
    scope: MedusaContainer,
    taxDay: Day,
): Promise<VatContext> {
    const [{ data }, rates] = await Promise.all([
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'product',
            fields: ['id'],
            filters: { handle: HiddenProduct.Deposit },
        }),
        scope.resolve<LedgerService>(LEDGER_MODULE).readRates(taxDay),
    ]);
    return {
        taxDay,
        rates,
        depositProductId: idsOf(data)[0] ?? null,
    };
}

export async function readVatOfCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<VatContext> {
    return readVatContext(scope, await readTaxDayOfCart(scope, cartId));
}

export async function readVatOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<VatContext> {
    return readVatContext(scope, await readTaxDayOfOrder(scope, orderId));
}

async function giveVatOfCart(
    { cart }: { cart: unknown },
    { container }: { container: MedusaContainer },
): Promise<StepResponse<VatContext>> {
    const { id } = WithId.parse(cart);
    return new StepResponse(await readVatOfCart(container, id));
}

upsertTaxLinesWorkflow.hooks.setTaxLineContext(giveVatOfCart);
updateTaxLinesWorkflow.hooks.setTaxLineContext(giveVatOfCart);
updateOrderTaxLinesWorkflow.hooks.setTaxLineContext(
    async ({ order }, { container }) => {
        const { id } = WithId.parse(order);
        return new StepResponse(await readVatOfOrder(container, id));
    },
);
