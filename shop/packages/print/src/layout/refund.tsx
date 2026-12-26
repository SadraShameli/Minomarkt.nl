import { DocumentKind } from '@minomarkt/shared/values/order';

import { DOCUMENT_NAMES, RECEIPT_TEXTS } from '../receipt/texts.ts';

export function RefundHeading() {
    return (
        <section className="my-[1em] break-inside-avoid">
            <h2 className="text-[1.3em] font-bold">
                {DOCUMENT_NAMES[DocumentKind.RefundReceipt]}
            </h2>
            <p>{RECEIPT_TEXTS.refundBody}</p>
        </section>
    );
}
