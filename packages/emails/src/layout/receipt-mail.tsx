import { amountText } from '@minomarkt/shared/amounts';
import { dateText, percentText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type { Locale } from '@minomarkt/shared/values/locale';
import { AmountPart, DocumentKind } from '@minomarkt/shared/values/order';

import type { ShopDetails } from '../define.ts';
import { pageOnSite } from '../lib/addresses.ts';
import type { ReceiptValues } from '../lib/receipt-values.ts';
import { textIn } from '../lib/text-in.ts';
import { Action, Facts, Paragraph, ReplyHelp, Subheading } from './blocks.tsx';
import { LeftToRight } from './lines.tsx';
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
    const { changed, order, receipt, receiptAddress, refundedEarlierCents } =
        values;
    const { seller } = receipt;
    const t = textIn(locale, 'receipts');
    const isRefund = receipt.kind === DocumentKind.RefundReceipt;

    return (
        <CustomerOrderMail
            amount={
                isRefund
                    ? {
                          cents: receipt.total.netCents,
                          label: changed
                              ? textIn(locale, 'payments')('difference.amount')
                              : textIn(locale, 'order')('facts.refunded'),
                      }
                    : undefined
            }
            closing={
                <>
                    <Facts
                        locale={locale}
                        rows={[
                            {
                                isLatin: true,
                                label: t('number'),
                                value: receipt.number,
                            },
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
                                        {
                                            rate: isolated(
                                                percentText(vatRate, locale),
                                                locale,
                                            ),
                                        },
                                    ),
                                    value: amountText(vatCents, { locale }),
                                }),
                            ),
                            {
                                label: t(
                                    isRefund ? 'refundedTotal' : 'total',
                                ),
                                value: amountText(receipt.total.netCents, {
                                    locale,
                                }),
                            },
                        ]}
                    />
                    <Subheading>{seller.name}</Subheading>
                    <Paragraph>
                        <LeftToRight
                            locale={locale}
                            text={`${seller.street}, ${seller.postcode} ${seller.city}`}
                        />
                    </Paragraph>
                    <Paragraph>
                        <LeftToRight
                            locale={locale}
                            text={`${seller.phone} · ${seller.email}`}
                        />
                    </Paragraph>
                    <Paragraph>
                        <LeftToRight
                            locale={locale}
                            text={`KvK ${seller.kvk}`}
                        />
                        {seller.vat && (
                            <>
                                {` · ${t('vatNumber')} `}
                                <LeftToRight
                                    locale={locale}
                                    text={seller.vat}
                                />
                            </>
                        )}
                    </Paragraph>
                    <ReplyHelp locale={locale} />
                </>
            }
            locale={locale}
            order={order}
            refundedEarlierCents={isRefund ? refundedEarlierCents : undefined}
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
