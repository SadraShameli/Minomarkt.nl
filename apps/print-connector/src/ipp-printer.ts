import type { ClaimedJob } from '@minomarkt/shared/shapes/print-connector';

import type { IppClient } from './ipp-client.ts';
import type {
    PreparedPrint,
    PrinterAdapter,
    PrinterSubmission,
} from './printer-adapter.ts';
import type { ReceiptPdf } from './receipt-pdf.ts';

export class IppPrinter implements PrinterAdapter {
    public constructor(
        private readonly ipp: IppClient,
        private readonly pdf: ReceiptPdf,
    ) {}

    public async preflight(): Promise<void> {
        this.pdf.requireBrowser();
        await this.ipp.requireReady();
    }

    public async prepare(job: ClaimedJob): Promise<PreparedPrint> {
        return { bytes: await this.pdf.render(job), job };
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
