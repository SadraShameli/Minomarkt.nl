import type { ClaimedJob } from '@minomarkt/shared/shapes/print-connector';

export interface PreparedPrint {
    readonly bytes: Buffer;
    readonly job: ClaimedJob;
}

export interface PrinterSubmission {
    readonly message: string;
    readonly printerJobId: string;
}

export interface PrinterAdapter {
    preflight: () => Promise<void>;
    prepare: (job: ClaimedJob) => Promise<PreparedPrint>;
    submit: (prepared: PreparedPrint) => Promise<PrinterSubmission>;
}
