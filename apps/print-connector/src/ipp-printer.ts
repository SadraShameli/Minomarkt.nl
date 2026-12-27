import type { ClaimedJob } from '@minomarkt/shared/shapes/print-connector';

import type { IppClient } from './ipp-client.ts';
import type {
    PreparedPrint,
    PrinterAdapter,
    PrinterSubmission,
} from './printer-adapter.ts';
import type { ReceiptDrawing } from './receipt-drawing.ts';

export class IppPrinter implements PrinterAdapter {
    public constructor(
        private readonly ipp: IppClient,
        private readonly drawing: ReceiptDrawing,
    ) {}

    public async preflight(): Promise<void> {
        this.drawing.requireBrowser();
        await this.ipp.requireReady();
    }

    public async prepare(job: ClaimedJob): Promise<PreparedPrint> {
        return { bytes: await this.drawing.pdf(job), job };
    }

    public async submit({
        bytes,
        job,
    }: PreparedPrint): Promise<PrinterSubmission> {
        return {
            message:
                'Printer heeft de opdracht geaccepteerd; fysieke afdruk niet bevestigd.',
            printerJobId: await this.ipp.submit(
                bytes,
                `Mino ${job.id} poging ${job.attempt}`,
            ),
        };
    }
}
