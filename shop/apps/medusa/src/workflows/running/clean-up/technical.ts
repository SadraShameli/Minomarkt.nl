import type { MedusaContainer } from '@medusajs/framework/types';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { subDays, subYears } from 'date-fns';

import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../modules/payments/index.ts';
import type { PaymentsService } from '../../../modules/payments/service.ts';
import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import { inBatches, ONE_BATCH } from './batches.ts';
import { KEEP_DAYS, KEEP_YEARS } from './periods.ts';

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
