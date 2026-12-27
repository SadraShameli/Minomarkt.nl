import { amountText, keptTogether } from '@minomarkt/shared/amounts';
import { dateText, percentText } from '@minomarkt/shared/format';
import type { Locale } from '@minomarkt/shared/values/locale';
import { AmountPart, DocumentKind } from '@minomarkt/shared/values/order';

import type { ShopDetails } from '../define.ts';
import { pageOnSite } from '../lib/addresses.ts';
import type { ReceiptValues } from '../lib/receipt-values.ts';
import { textIn } from '../lib/text-in.ts';
import { Action, Facts, Paragraph, ReplyHelp, Subheading } from './blocks.tsx';
import { CustomerOrderMail } from './order-mail.tsx';

interface ReceiptMailProps {
    locale: Locale;
    shop: ShopDetails;
    text: string;
    title: string;
    values: ReceiptValues;
}

export function ReceiptMail({
    locale,
    shop,
    text,
    title,
    values,
}: ReceiptMailProps) {
    const { order, receipt, receiptAddress } = values;
    const { seller } = receipt;
    const t = textIn(locale, 'receipts');
    const phone = keptTogether(seller.phone, locale);

    return (
        <CustomerOrderMail
            closing={
                <>
                    <Facts
                        locale={locale}
                        rows={[
                            { label: t('number'), value: receipt.number },
                            {
                                label: t('date'),
                                value: dateText(receipt.madeOn, locale),
                            },
                            ...receipt.rates.map(
                                ({ part, vatCents, vatRate }) => ({
                                    label: t(
                                        part === AmountPart.Deposit
                                            ? 'vatOnDeposit'
                                            : 'vat',
                                        { rate: percentText(vatRate, locale) },
                                    ),
                                    value: amountText(vatCents, { locale }),
                                }),
                            ),
                            {
                                label: t(
                                    receipt.kind === DocumentKind.RefundReceipt
                                        ? 'refundedTotal'
                                        : 'total',
                                ),
                                value: amountText(receipt.total.netCents, {
                                    locale,
                                }),
                            },
                        ]}
                    />
                    <Subheading>{seller.name}</Subheading>
                    <Paragraph>
                        {keptTogether(
                            `${seller.street}, ${seller.postcode} ${seller.city}`,
                            locale,
                        )}
                    </Paragraph>
                    <Paragraph>
                        {phone} · {seller.email}
                    </Paragraph>
                    <Paragraph>
                        KvK {seller.kvk}
                        {seller.vat &&
                            ` · ${t('vatNumber', { number: seller.vat })}`}
                    </Paragraph>
                    <ReplyHelp locale={locale} />
                </>
            }
            locale={locale}
            order={order}
            shop={shop}
            text={text}
            title={title}
        >
            <Action href={pageOnSite(receiptAddress, shop, locale)}>
                {t('open')}
            </Action>
        </CustomerOrderMail>
    );
}
