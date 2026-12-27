import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { subDays, subYears } from 'date-fns';

import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { KEPT_VERSIONS } from '~/workflows/catalogue/read-version';

import {
    inBatches,
    ONE_BATCH,
    ROWS_AT_ONCE,
    StoredRows,
} from './batches.ts';
import { KEEP_DAYS, KEEP_YEARS } from './periods.ts';

const OLD_VERSIONS = `
    select "id" from (
        select "id", row_number() over (
            partition by "product_id" order by "number" desc
        ) as "place"
        from "catalogue_version"
        where "deleted_at" is null
    ) as "version"
    where "place" > ?
    limit ?`;

function systemOf(scope: MedusaContainer): SystemService {
    return scope.resolve<SystemService>(SYSTEM_MODULE);
}

function oldTechnical() {
    return { $lt: subDays(new Date(), KEEP_DAYS.technical) };
}

export function forgetMeasuring(scope: MedusaContainer): Promise<number> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const old = { measuring: { $ne: null }, placed_at: oldTechnical() };
    return inBatches(
        () => orders.listOrderRecords(old, ONE_BATCH),
        (ids) =>
            orders.updateOrderRecords({
                data: { measuring: null },
                selector: { id: ids },
            }),
    );
}

export function forgetOriginDetail(scope: MedusaContainer): Promise<number> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const old = { origin_detail: { $ne: null }, placed_at: oldTechnical() };
    return inBatches(
        () => orders.listOrderRecords(old, ONE_BATCH),
        (ids) =>
            orders.updateOrderRecords({
                data: { origin_detail: null },
                selector: { id: ids },
            }),
    );
}

export function removeMollieMessages(scope: MedusaContainer): Promise<number> {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const old = { received_at: oldTechnical() };
    return inBatches(
        () => payments.listMollieMessages(old, ONE_BATCH),
        (ids) => payments.deleteMollieMessages(ids),
    );
}

export function removeJobRuns(scope: MedusaContainer): Promise<number> {
    const system = systemOf(scope);
    const old = { started_at: oldTechnical() };
    return inBatches(
        () => system.listJobRuns(old, ONE_BATCH),
        (ids) => system.deleteJobRuns(ids),
    );
}

export function forgetCopyErrors(scope: MedusaContainer): Promise<number> {
    const system = systemOf(scope);
    const old = {
        error: { $ne: null },
        next_attempt_at: null,
        updated_at: oldTechnical(),
    };
    return inBatches(
        () => system.listOutsideCopies(old, ONE_BATCH),
        (ids) =>
            system.updateOutsideCopies({
                data: { error: null },
                selector: { id: ids },
            }),
    );
}

export function removeSearchWords(scope: MedusaContainer): Promise<number> {
    const system = systemOf(scope);
    const oldest = addDays(dayOf(new Date()), -KEEP_DAYS.technical);
    return inBatches(
        () => system.listSearchWords({ day: { $lt: oldest } }, ONE_BATCH),
        (ids) => system.deleteSearchWords(ids),
    );
}

export function removeReportFiles(scope: MedusaContainer): Promise<number> {
    const system = systemOf(scope);
    const now = new Date();
    const old = {
        $or: [
            { ends_at: { $lt: now } },
            { created_at: { $lt: subDays(now, 1) }, ends_at: null },
        ],
    };
    return inBatches(
        () => system.listReportFiles(old, ONE_BATCH),
        (ids) => system.deleteReportFiles(ids),
    );
}

export function removeActionLog(scope: MedusaContainer): Promise<number> {
    const staff = scope.resolve<StaffService>(STAFF_MODULE);
    const old = { time: { $lt: subYears(new Date(), KEEP_YEARS.actionLog) } };
    return inBatches(
        () => staff.listActionLogs(old, ONE_BATCH),
        (ids) => staff.deleteActionLogs(ids),
    );
}

export function removeOldVersions(scope: MedusaContainer): Promise<number> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    return inBatches(
        async () => {
            const found = await database.raw<{ rows: unknown }>(OLD_VERSIONS, [
                KEPT_VERSIONS,
                ROWS_AT_ONCE,
            ]);
            return StoredRows.parse(found.rows);
        },
        (ids) => dishes.deleteCatalogueVersions(ids),
    );
}
