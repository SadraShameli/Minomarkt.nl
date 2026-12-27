import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminOrder, DetailWidgetProps } from '@medusajs/framework/types';
import { Badge, Heading, Table, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type { OrderForStaff, OrderLine } from '@minomarkt/shared/shapes/order';
import { shownRefunds } from '@minomarkt/shared/shown-sums';
import { AmountPart } from '@minomarkt/shared/values/order';
import { useTranslation } from 'react-i18next';

import { AmountFacts } from '~/admin/components/orders/order-form/amounts';
import { Fact, OrderSection } from '~/admin/components/orders/order-section';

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
            {allergens.length > 0 && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t('order.allergens', {
                        names: allergens.map((term) => term.name).join(', '),
                    })}
                </Text>
            )}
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

function AmountCells({
    part,
}: {
    readonly part: OrderLine['amounts'][number];
}) {
    return (
        <>
            <Table.Cell>{amountText(part.grossCents)}</Table.Cell>
            <Table.Cell>{discountText(part.packageCents)}</Table.Cell>
            <Table.Cell>{discountText(part.couponCents)}</Table.Cell>
            <Table.Cell>{discountText(part.pointsCents)}</Table.Cell>
            <Table.Cell>{amountText(part.netCents)}</Table.Cell>
        </>
    );
}

function Lines({
    lines,
    linesToAvoid,
    removedDishes,
}: Pick<OrderForStaff, 'lines' | 'linesToAvoid' | 'removedDishes'>) {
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
                                <AmountCells part={part} />
                            </Table.Row>
                        )),
                    )}
                    {removedDishes.flatMap(({ amounts, id, name, refunded }) =>
                        amounts.map((part) => (
                            <Table.Row key={`${id}-${part.part}`}>
                                <Table.Cell>
                                    {t('order.removed', {
                                        amount: amountText(refunded.netCents),
                                        name,
                                    })}
                                </Table.Cell>
                                <AmountCells part={part} />
                            </Table.Row>
                        )),
                    )}
                </Table.Body>
            </Table>
        </div>
    );
}

function LeftAfterRefund({
    amounts,
    refunds,
}: Pick<OrderForStaff, 'amounts' | 'refunds'>) {
    const { t } = useTranslation('orders');
    const { refundedCents } = shownRefunds(refunds);
    return refundedCents === 0 ? null : (
        <dl className="flex flex-col gap-y-1">
            <Fact label={t('payStates.refunded')}>
                {amountText(refundedCents)}
            </Fact>
            <Fact label={t('order.totalAfterRefund')}>
                <strong>
                    {amountText(amounts.total.netCents - refundedCents)}
                </strong>
            </Fact>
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
            {({
                allergensToAvoid,
                amounts,
                lines,
                linesToAvoid,
                points,
                refunds,
                removedDishes,
            }) => (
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
                    <Lines
                        lines={lines}
                        linesToAvoid={linesToAvoid}
                        removedDishes={removedDishes}
                    />
                    <AmountFacts amounts={amounts}>
                        {amounts.coupons.map(({ cents, code }) => (
                            <Fact
                                key={code}
                                label={t('order.coupon', { code })}
                            >
                                {discountText(cents)}
                            </Fact>
                        ))}
                    </AmountFacts>
                    <LeftAfterRefund amounts={amounts} refunds={refunds} />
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
