import type { PaperLayout } from '~/printing/protocol';

export class ReceiptLink {
    static withLayout(address: string, layout: PaperLayout): string {
        const url = new URL(address);
        url.searchParams.set('layout', layout);
        return url.href;
    }
}
