import { z } from 'zod';

import { JobState, PaperLayout } from '~/printing/protocol';

export const eventSchema = z.object({
    at: z.number().int(),
    state: z.enum(JobState),
    attempt: z.number().int(),
    message: z.string(),
});
export const stationSchema = z.object({
    id: z.uuid(),
    name: z.string(),
    layout: z.enum(PaperLayout),
    lastSeen: z.number().int(),
    enabled: z.boolean(),
    message: z.string(),
});
export const jobSchema = z.object({
    id: z.uuid(),
    requestId: z.string(),
    orderId: z.number().int().positive(),
    number: z.string(),
    customer: z.string(),
    total: z.string(),
    orderStatus: z.string(),
    paymentMethod: z.string(),
    paymentStatus: z.string(),
    printable: z.boolean(),
    orderedAt: z.number().int(),
    pickupAt: z.number().int().nullable(),
    pickupEnd: z.number().int().nullable(),
    editUrl: z.string(),
    previewUrl: z.string(),
    browserPrintUrl: z.string(),
    layout: z.enum(PaperLayout),
    stationId: z.string(),
    status: z.enum(JobState),
    statusLabel: z.string(),
    attempt: z.number().int(),
    createdAt: z.number().int(),
    updatedAt: z.number().int(),
    message: z.string(),
    printerJobId: z.string(),
    history: z.array(eventSchema),
});
export const settingsSchema = z.object({
    layout: z.enum(PaperLayout),
    stationId: z.string(),
    automatic: z.boolean(),
});
export const boardSchema = z.object({
    now: z.number().int(),
    jobs: z.array(jobSchema),
    stations: z.array(stationSchema),
    settings: settingsSchema,
});
export const labelsSchema = z.object({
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
    timeZone: z.string().min(1),
    labels: labelsSchema,
});
export const receiptDataSchema = z.object({
    brand: z.string(),
    number: z.string(),
    createdLabel: z.string(),
    rows: z.array(z.object({ label: z.string(), value: z.string() })),
    items: z.array(
        z.object({
            qty: z.number().int().positive(),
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
    job: z
        .object({
            id: z.uuid(),
            attempt: z.number().int().positive(),
            layout: z.enum(PaperLayout),
            leaseToken: z.string().length(64),
            leaseUntil: z.number().int(),
            receiptHash: z.string().length(64),
            html: z.string(),
            cssUrl: z.url(),
            data: receiptDataSchema,
        })
        .nullable(),
});
export const pairedSchema = z.object({
    station: stationSchema,
    key: z.string().length(64),
});
export const okSchema = z.object({ ok: z.literal(true) });
export const requestedSchema = z.object({ id: z.uuid() });
export const errorSchema = z.object({
    message: z.string(),
    data: z.object({ status: z.number() }).optional(),
});

export type PrintJob = z.infer<typeof jobSchema>;
export type PrintStation = z.infer<typeof stationSchema>;
export type PrintBoard = z.infer<typeof boardSchema>;
export type PrintSettings = z.infer<typeof settingsSchema>;
export type PrintConfig = z.infer<typeof configSchema>;
export type PrintLabels = z.infer<typeof labelsSchema>;
export type ClaimedJob = NonNullable<z.infer<typeof claimSchema>['job']>;
export type ReceiptData = z.infer<typeof receiptDataSchema>;
