import { PrintingSettings } from '@minomarkt/shared/settings/printing';
import {
    Cents,
    Id,
    Moment,
    SignedCents,
} from '@minomarkt/shared/shapes/basics';
import { NamedPerson } from '@minomarkt/shared/shapes/staff';
import {
    JobState,
    OrderState,
    PaperLayout,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import * as z from 'zod';

export const PrintStationView = z.object({
    id: Id,
    name: z.string(),
    paper: z.enum(PaperLayout),
    lastSeenAt: Moment.nullable(),
    on: z.boolean(),
    message: z.string(),
});
export type PrintStationView = z.infer<typeof PrintStationView>;

export const PrintedOrder = z.object({
    number: z.string(),
    customerName: z.string(),
    totalCents: Cents,
    openCents: SignedCents,
    owedCents: Cents,
    toCollectCents: Cents,
    state: z.enum(OrderState),
    payState: z.enum(PayState),
    way: z.enum(WayToPay),
    method: z.enum(PayMethod).nullable(),
    placedAt: Moment,
    pickup: z.object({ startsAt: Moment, endsAt: Moment }).nullable(),
});
export type PrintedOrder = z.infer<typeof PrintedOrder>;

export const PrintJobView = z.object({
    id: Id,
    requestId: z.string(),
    orderId: Id,
    order: PrintedOrder.nullable(),
    stationId: Id.nullable(),
    paper: z.enum(PaperLayout),
    state: z.enum(JobState),
    attempt: z.int().nonnegative(),
    message: z.string(),
    printerNumber: z.string(),
    madeAt: Moment,
    changedAt: Moment,
    steps: z.array(
        z.object({
            at: Moment,
            state: z.enum(JobState),
            attempt: z.int().nonnegative(),
            message: z.string(),
            person: NamedPerson.nullable(),
        }),
    ),
});
export type PrintJobView = z.infer<typeof PrintJobView>;

export const PrintBoard = z.object({
    now: Moment,
    hasVatNumber: z.boolean(),
    settings: PrintingSettings,
    stations: z.array(PrintStationView),
    jobs: z.array(PrintJobView),
    waiting: z.int().nonnegative(),
    attention: z.int().nonnegative(),
});
export type PrintBoard = z.infer<typeof PrintBoard>;
