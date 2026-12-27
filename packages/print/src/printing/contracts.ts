import * as z from 'zod/mini';

import { JobState, PaperLayout } from '~/printing/protocol';

const eventSchema = z.object({
    at: z.int(),
    state: z.enum(JobState),
    attempt: z.int(),
    message: z.string(),
});
const stationSchema = z.object({
    id: z.uuid(),
    name: z.string(),
    layout: z.enum(PaperLayout),
    lastSeen: z.int(),
    enabled: z.boolean(),
    message: z.string(),
});
const jobSchema = z.object({
    id: z.uuid(),
    requestId: z.string(),
    orderId: z.int().check(z.positive()),
    number: z.string(),
    customer: z.string(),
    total: z.string(),
    orderStatus: z.string(),
    paymentMethod: z.string(),
    paymentStatus: z.string(),
    printable: z.boolean(),
    orderedAt: z.int(),
    pickupAt: z.nullable(z.int()),
    pickupEnd: z.nullable(z.int()),
    editUrl: z.string(),
    previewUrl: z.string(),
    browserPrintUrl: z.string(),
    layout: z.enum(PaperLayout),
    stationId: z.string(),
    status: z.enum(JobState),
    statusLabel: z.string(),
    attempt: z.int(),
    createdAt: z.int(),
    updatedAt: z.int(),
    message: z.string(),
    printerJobId: z.string(),
    history: z.array(eventSchema),
});
const settingsSchema = z.object({
    layout: z.enum(PaperLayout),
    stationId: z.string(),
    automatic: z.boolean(),
});
export const boardSchema = z.object({
    now: z.int(),
    jobs: z.array(jobSchema),
    stations: z.array(stationSchema),
    settings: settingsSchema,
});
const labelsSchema = z.object({
    queue: z.string(),
    sound: z.string(),
    soundUnavailable: z.string(),
    testPrint: z.string(),
    history: z.string(),
    search: z.string(),
    all: z.string(),
    pending: z.string(),
    attention: z.string(),
    created: z.string(),
    pickup: z.string(),
    deadline: z.string(),
    payment: z.string(),
    preview: z.string(),
    previewFormat: z.string(),
    previewFormatHelp: z.string(),
    browserPrint: z.string(),
    browserNotice: z.string(),
    attempt: z.string(),
    empty: z.string(),
    noPickup: z.string(),
    overdue: z.string(),
    printer: z.string(),
    online: z.string(),
    offline: z.string(),
    none: z.string(),
    pair: z.string(),
    name: z.string(),
    layout: z.string(),
    automatic: z.string(),
    settings: z.string(),
    save: z.string(),
    print: z.string(),
    retry: z.string(),
    reprint: z.string(),
    cancel: z.string(),
    uncertainConfirm: z.string(),
    stationKey: z.string(),
    revealKey: z.string(),
    hideKey: z.string(),
    close: z.string(),
    back: z.string(),
    copied: z.string(),
    copyFailed: z.string(),
    copy: z.string(),
    jobHistory: z.string(),
    jobId: z.string(),
    printerJobId: z.string(),
    submissionNotice: z.string(),
    selectOrder: z.string(),
    refresh: z.string(),
    revoke: z.string(),
    loading: z.string(),
    sessionExpired: z.string(),
    pendingRequest: z.string(),
    invalidResponse: z.string(),
    noStation: z.string(),
    moreJobs: z.string(),
});
export const configSchema = z.object({
    restRoot: z.url(),
    testReceiptUrl: z.url(),
    timeZone: z.string().check(z.minLength(1)),
    labels: labelsSchema,
});
const receiptDataSchema = z.object({
    brand: z.string(),
    number: z.string(),
    createdLabel: z.string(),
    rows: z.array(z.object({ label: z.string(), value: z.string() })),
    items: z.array(
        z.object({
            qty: z.int().check(z.positive()),
            name: z.string(),
            amount: z.string(),
            meta: z.array(z.object({ key: z.string(), value: z.string() })),
        }),
    ),
    fees: z.array(z.object({ label: z.string(), amount: z.string() })),
    total: z.string(),
    note: z.string(),
    i18n: z.object({ totalLabel: z.string() }),
});
export const claimSchema = z.object({
    job: z.nullable(
        z.object({
            id: z.uuid(),
            attempt: z.int().check(z.positive()),
            layout: z.enum(PaperLayout),
            leaseToken: z.string().check(z.length(64)),
            leaseUntil: z.int(),
            receiptHash: z.string().check(z.length(64)),
            html: z.string(),
            cssUrl: z.url(),
            data: receiptDataSchema,
        }),
    ),
});
export const pairedSchema = z.object({
    station: stationSchema,
    key: z.string().check(z.length(64)),
});
export const okSchema = z.object({ ok: z.literal(true) });
export const requestedSchema = z.object({ id: z.uuid() });
export const errorSchema = z.object({
    message: z.string(),
    data: z.optional(z.object({ status: z.number() })),
});

export type PrintJob = z.infer<typeof jobSchema>;
export type PrintStation = z.infer<typeof stationSchema>;
export type PrintBoard = z.infer<typeof boardSchema>;
export type PrintSettings = z.infer<typeof settingsSchema>;
export type PrintConfig = z.infer<typeof configSchema>;
export type PrintLabels = z.infer<typeof labelsSchema>;
export type ClaimedJob = NonNullable<z.infer<typeof claimSchema>['job']>;
