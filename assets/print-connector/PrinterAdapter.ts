import type { ClaimedJob } from '~/printing/contracts';

export interface PrinterSubmission {
    printerJobId: string;
    message: string;
}

export interface PreparedPrint {
    readonly job: ClaimedJob;
    readonly bytes: Buffer;
}

export abstract class PrinterAdapter {
    abstract preflight(): Promise<void>;
    abstract prepare(job: ClaimedJob): Promise<PreparedPrint>;
    abstract submit(prepared: PreparedPrint): Promise<PrinterSubmission>;
}
