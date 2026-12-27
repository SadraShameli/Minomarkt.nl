import { keptTogether } from '@minomarkt/shared/amounts';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { DocumentKind } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';

import { ButtonLink } from '~/components/page/button-link';
import { routes } from '~/lib/routes';

const TEXTS = {
    [DocumentKind.Receipt]: 'receipt',
    [DocumentKind.RefundReceipt]: 'refund',
    [DocumentKind.Invoice]: 'invoice',
} as const satisfies Readonly<Record<DocumentKind, string>>;

interface ReceiptLinksProps {
    readonly order: Pick<OrderView, 'number' | 'receipts' | 'receivedAt'>;
}

interface ShownLink {
    readonly id: string | null;
    readonly name: (typeof TEXTS)[DocumentKind];
    readonly number: string | null;
}

function linksOf(receipts: OrderView['receipts']): ShownLink[] {
    const newestOf = (kind: DocumentKind) =>
        receipts
            .filter((receipt) => receipt.kind === kind)
            .toSorted((one, other) =>
                other.madeOn.localeCompare(one.madeOn),
            )[0];
    const invoice = newestOf(DocumentKind.Invoice);
    const refunds = receipts.filter(
        ({ kind }) => kind === DocumentKind.RefundReceipt,
    );
    return [
        { id: null, name: TEXTS[DocumentKind.Receipt], number: null },
        ...refunds.map(({ id, number }) => ({
            id,
            name: TEXTS[DocumentKind.RefundReceipt],
            number: refunds.length === 1 ? null : number,
        })),
        ...(invoice
            ? [
                  {
                      id: invoice.id,
                      name: TEXTS[DocumentKind.Invoice],
                      number: null,
                  },
              ]
            : []),
    ];
}

function addressOf(number: string, id: string | null): string {
    const address = routes.checkout.receipt(number);
    return id === null
        ? address
        : `${address}?${new URLSearchParams({ document: id }).toString()}`;
}

export function ReceiptLinks({
    order: { number, receipts, receivedAt },
}: ReceiptLinksProps) {
    const locale = useLocale();
    const t = useTranslations('order.receipts');
    if (receivedAt === null) {
        return null;
    }
    return (
        <ul className="flex flex-wrap gap-space-11-12">
            {linksOf(receipts).map(({ id, name, number: shown }) => (
                <li key={id ?? name}>
                    <ButtonLink
                        as="a"
                        href={addressOf(number, id)}
                        rel="noopener noreferrer nofollow"
                        size="sm"
                        target="_blank"
                        variant="secondary"
                    >
                        {t(name)}
                        {shown !== null &&
                            ` (${keptTogether(shown, locale)})`}
                        <span className="sr-only"> {t('newTab')}</span>
                    </ButtonLink>
                </li>
            ))}
        </ul>
    );
}
