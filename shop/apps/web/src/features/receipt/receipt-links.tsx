import type { OrderView } from '@minomarkt/shared/shapes/order';
import { DocumentKind } from '@minomarkt/shared/values/order';

import { Button } from '~/components/ui/button';

const TEXTS = {
    [DocumentKind.Receipt]: 'Bon bekijken',
    [DocumentKind.RefundReceipt]: 'Bon van terugbetaling bekijken',
    [DocumentKind.Invoice]: 'Factuur bekijken',
} as const satisfies Readonly<Record<DocumentKind, string>>;

interface ReceiptLinksProps {
    readonly accessKey: string | null;
    readonly order: Pick<OrderView, 'number' | 'receipts' | 'receivedAt'>;
}

interface ShownLink {
    readonly id: string | null;
    readonly text: string;
}

function linksOf(receipts: OrderView['receipts']): ShownLink[] {
    const newestOf = (kind: DocumentKind) =>
        receipts
            .filter((receipt) => receipt.kind === kind)
            .toSorted((one, other) => other.madeOn.localeCompare(one.madeOn))[0];
    const invoice = newestOf(DocumentKind.Invoice);
    const refunds = receipts.filter(
        ({ kind }) => kind === DocumentKind.RefundReceipt,
    );
    return [
        { id: null, text: TEXTS[DocumentKind.Receipt] },
        ...refunds.map(({ id, number }) => ({
            id,
            text:
                refunds.length === 1
                    ? TEXTS[DocumentKind.RefundReceipt]
                    : `${TEXTS[DocumentKind.RefundReceipt]} (${number})`,
        })),
        ...(invoice
            ? [{ id: invoice.id, text: TEXTS[DocumentKind.Invoice] }]
            : []),
    ];
}

function addressOf(
    number: string,
    accessKey: string | null,
    id: string | null,
): string {
    const question = new URLSearchParams({
        ...(accessKey === null ? {} : { key: accessKey }),
        ...(id === null ? {} : { document: id }),
    }).toString();
    const address = `/afrekenen/order-received/${encodeURIComponent(number)}/bon/`;
    return question === '' ? address : `${address}?${question}`;
}

export function ReceiptLinks({
    accessKey,
    order: { number, receipts, receivedAt },
}: ReceiptLinksProps) {
    if (receivedAt === null) {
        return null;
    }
    return (
        <ul className="flex flex-wrap gap-space-12">
            {linksOf(receipts).map(({ id, text }) => (
                <li key={text}>
                    <Button
                        nativeButton={false}
                        render={
                            <a
                                href={addressOf(number, accessKey, id)}
                                rel="noopener noreferrer nofollow"
                                target="_blank"
                            />
                        }
                        size="sm"
                        variant="secondary"
                    >
                        {text}
                        <span className="sr-only">
                            {' '}
                            (PDF, opent in een nieuw tabblad)
                        </span>
                    </Button>
                </li>
            ))}
        </ul>
    );
}
