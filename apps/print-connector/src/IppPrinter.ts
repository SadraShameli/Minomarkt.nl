import type { IppClient } from '~/print-connector/IppClient';
import type { PreparedPrint } from '~/print-connector/PrinterAdapter';
import type { ReceiptPdf } from '~/print-connector/ReceiptPdf';
import type { ClaimedJob } from '~/printing/contracts';

import { PrinterAdapter } from '~/print-connector/PrinterAdapter';

export class IppPrinter extends PrinterAdapter {
    constructor(
        private readonly ipp: IppClient,
        private readonly pdf: ReceiptPdf,
    ) {
        super();
    }

    async preflight(): Promise<void> {
        this.pdf.available();
        await this.ipp.ready();
    }

    async prepare(job: ClaimedJob): Promise<PreparedPrint> {
        return { job, bytes: await this.pdf.render(job) };
    }

    async submit(prepared: PreparedPrint) {
        const { job, bytes } = prepared;
        const printerJobId = await this.ipp.submit(
            bytes,
            `Mino ${job.id} poging ${job.attempt}`,
        );
        return {
            printerJobId,
            message:
                'Printer heeft de opdracht geaccepteerd; fysieke afdruk niet bevestigd.',
        };
    }
}
