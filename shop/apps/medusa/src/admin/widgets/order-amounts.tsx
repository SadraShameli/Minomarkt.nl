import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminOrder,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Badge, Heading, Table, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type {
    OrderForStaff,
    OrderLine,
} from '@minomarkt/shared/shapes/order';
import { AmountPart } from '@minomarkt/shared/values/order';
import { useTranslation } from 'react-i18next';

import { depositLabel } from '../components/orders/order-form/amounts.tsx';
import { Fact, OrderSection } from '../components/orders/order-section.tsx';

const HUNDREDTHS = 100;
const NOTHING = '–';

const COLUMNS = [
    'dish',
    'gross',
    'package',
    'coupon',
    'points',
    'net',
] as const;

const POINTS = [
    ['spent', 'pointsSpent'],
    ['expected', 'pointsExpected'],
    ['earned', 'pointsEarned'],
    ['givenBack', 'pointsGivenBack'],
    ['takenOff', 'pointsTakenOff'],
] as const;

function discountText(cents: number): string {
    return cents === 0 ? NOTHING : amountText(-cents);
}

function DishCell({
    isAvoided,
    line,
}: {
    readonly isAvoided: boolean;
    readonly line: OrderLine;
}) {
    const { t } = useTranslation('orders');
    const {
        allergens,
        allergensChecked,
        choices,
        mailNote,
        name,
        package: copy,
        pieces,
        refunded,
        refundedPieces,
    } = line;
    return (
        <div className="flex flex-col gap-y-1 py-2 whitespace-normal">
            <Text size="small" weight="plus">
                {pieces}× {name}
            </Text>
            {choices.length > 0 && (
                <Text size="small">{choices.map(choiceText).join(', ')}</Text>
            )}
            {copy !== null && (
                <Text size="small">
                    {t('order.inPackage', { name: copy.name })}
                </Text>
            )}
            {isAvoided && (
                <Badge className="self-start" color="orange" size="2xsmall">
                    {t('order.hasAvoided')}
                </Badge>
            )}
            <Text className="text-ui-fg-subtle" size="small">
                {t('order.allergens', {
                    names: allergensChecked
                        ? allergens.map((term) => term.name).join(', ') ||
                          NOTHING
                        : t('order.allergensUnchecked'),
                })}
            </Text>
            {mailNote !== '' && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t('order.mailNote', { text: mailNote })}
                </Text>
            )}
            {refunded.netCents > 0 && (
                <Text size="small">
                    {refundedPieces > 0
                        ? t('order.refunded', {
                              amount: amountText(refunded.netCents),
                              count: refundedPieces,
                          })
                        : t('order.refundedAmount', {
                              amount: amountText(refunded.netCents),
                          })}
                </Text>
            )}
        </div>
    );
}

function Lines({
    lines,
    linesToAvoid,
}: Pick<OrderForStaff, 'lines' | 'linesToAvoid'>) {
    const { t } = useTranslation('orders');
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {COLUMNS.map((name) => (
                            <Table.HeaderCell key={name}>
                                {t(`order.columns.${name}`)}
                            </Table.HeaderCell>
                        ))}
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {lines.flatMap((line) =>
                        line.amounts.map((part, place) => (
                            <Table.Row
                                key={`${line.id}-${part.part}-${part.vatRate}`}
                            >
                                <Table.Cell>
                                    {place === 0 ? (
                                        <DishCell
                                            isAvoided={linesToAvoid.includes(
                                                line.id,
                                            )}
                                            line={line}
                                        />
                                    ) : part.part === AmountPart.Deposit ? (
                                        t('refund.deposit', {
                                            name: line.name,
                                        })
                                    ) : (
                                        line.name
                                    )}
                                </Table.Cell>
                                <Table.Cell>
                                    {amountText(part.grossCents)}
                                </Table.Cell>
                                <Table.Cell>
                                    {discountText(part.packageCents)}
                                </Table.Cell>
                                <Table.Cell>
                                    {discountText(part.couponCents)}
                                </Table.Cell>
                                <Table.Cell>
                                    {discountText(part.pointsCents)}
                                </Table.Cell>
                                <Table.Cell>
                                    {amountText(part.netCents)}
                                </Table.Cell>
                            </Table.Row>
                        )),
                    )}
                </Table.Body>
            </Table>
        </div>
    );
}

function Totals({ amounts }: Pick<OrderForStaff, 'amounts'>) {
    const { t } = useTranslation('orders');
    const { coupons, depositCents, rates, total } = amounts;
    return (
        <dl className="flex flex-col gap-y-1">
            {coupons.map(({ cents, code }) => (
                <Fact key={code} label={t('order.coupon', { code })}>
                    {discountText(cents)}
                </Fact>
            ))}
            {depositCents > 0 && (
                <Fact label={t(depositLabel(amounts))}>
                    {amountText(depositCents)}
                </Fact>
            )}
            <Fact label={t('order.total')}>
                <strong>{amountText(total.netCents)}</strong>
            </Fact>
            {rates.map(({ netCents, part, vatCents, vatRate }) => (
                <Fact
                    key={`${part}-${vatRate}`}
                    label={t('order.vat', { rate: vatRate / HUNDREDTHS })}
                >
                    {t('refund.vatOf', {
                        amount: amountText(netCents),
                        vat: amountText(vatCents),
                    })}
                </Fact>
            ))}
        </dl>
    );
}

function Points({
    points,
}: {
    readonly points: NonNullable<OrderForStaff['points']>;
}) {
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-1">
            <Heading level="h3">{t('order.points')}</Heading>
            <dl className="flex flex-col gap-y-1">
                {POINTS.filter(([kind]) => points[kind] > 0).map(
                    ([kind, text]) => (
                        <Fact key={kind} label={t(`order.${text}`)}>
                            {points[kind]}
                        </Fact>
                    ),
                )}
            </dl>
        </div>
    );
}

export default function OrderAmounts({
    data: { id },
}: DetailWidgetProps<AdminOrder>) {
    const { t } = useTranslation('orders');
    return (
        <OrderSection orderId={id} title="amounts">
            {({ allergensToAvoid, amounts, lines, linesToAvoid, points }) => (
                <>
                    {allergensToAvoid.length > 0 && (
                        <Text size="small" weight="plus">
                            {t('order.avoids', {
                                names: allergensToAvoid
                                    .map(({ name }) => name)
                                    .join(', '),
                            })}
                        </Text>
                    )}
                    <Lines lines={lines} linesToAvoid={linesToAvoid} />
                    <Totals amounts={amounts} />
                    {points !== null &&
                        POINTS.some(([kind]) => points[kind] > 0) && (
                            <Points points={points} />
                        )}
                </>
            )}
        </OrderSection>
    );
}

export const config = defineWidgetConfig({
    id: 'order-amounts',
    zone: 'order.details',
});
