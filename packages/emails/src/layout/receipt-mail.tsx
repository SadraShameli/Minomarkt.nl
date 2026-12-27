import { amountText } from '@minomarkt/shared/amounts';
import { dateText } from '@minomarkt/shared/format';
import { AmountPart, DocumentKind } from '@minomarkt/shared/values/order';

import type { ShopDetails } from '../define.ts';
import { onSite } from '../lib/addresses.ts';
import type { ReceiptValues } from '../lib/receipt-values.ts';
import { Action, Facts, Paragraph, ReplyHelp, Subheading } from './blocks.tsx';
import { CustomerOrderMail } from './order-mail.tsx';

const HUNDREDTHS = 100;

interface ReceiptMailProps {
    shop: ShopDetails;
    text: string;
    title: string;
    values: ReceiptValues;
}

export function ReceiptMail({ shop, text, title, values }: ReceiptMailProps) {
    const { order, receipt, receiptAddress } = values;
    const { seller } = receipt;

    return (
        <CustomerOrderMail
            closing={
                <>
                    <Facts
                        rows={[
                            { label: 'Bonnummer', value: receipt.number },
                            { label: 'Datum', value: dateText(receipt.madeOn) },
                            ...receipt.rates.map(
                                ({ part, vatCents, vatRate }) => ({
                                    label: `Btw ${vatRate / HUNDREDTHS}%${
                                        part === AmountPart.Deposit
                                            ? ' over statiegeld'
                                            : ''
                                    }`,
                                    value: amountText(vatCents),
                                }),
                            ),
                            {
                                label:
                                    receipt.kind === DocumentKind.RefundReceipt
                                        ? 'Terugbetaald inclusief btw'
                                        : 'Totaal inclusief btw',
                                value: amountText(receipt.total.netCents),
                            },
                        ]}
                    />
                    <Subheading>{seller.name}</Subheading>
                    <Paragraph>
                        {seller.street}, {seller.postcode} {seller.city}
                    </Paragraph>
                    <Paragraph>
                        {seller.phone} · {seller.email}
                    </Paragraph>
                    <Paragraph>
                        KvK {seller.kvk}
                        {seller.vat && ` · Btw ${seller.vat}`}
                    </Paragraph>
                    <ReplyHelp />
                </>
            }
            order={order}
            shop={shop}
            text={text}
            title={title}
        >
            <Action href={onSite(receiptAddress, shop)}>Bon bekijken</Action>
        </CustomerOrderMail>
    );
}
