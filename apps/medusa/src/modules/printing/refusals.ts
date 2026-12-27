import { JobRefusal } from './job-machine.ts';

export const PrintRefusal = {
    ...JobRefusal,
    JobActive: 'job_active',
    JobUncertain: 'job_uncertain',
    NoStation: 'no_station',
    NoVatNumber: 'no_vat_number',
    NotReceived: 'not_received',
    OrderNotPrintable: 'order_not_printable',
    OtherRequest: 'other_request',
    RenderFailed: 'render_failed',
} as const;

export type PrintRefusal = (typeof PrintRefusal)[keyof typeof PrintRefusal];
