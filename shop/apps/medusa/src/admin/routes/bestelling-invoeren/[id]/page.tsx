import {
    Button,
    Checkbox,
    Container,
    Heading,
    Label,
    Text,
    toast,
} from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type { ShopProblem } from '@minomarkt/shared/problems';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import type {
    OrderForStaff,
    OrderLine,
} from '@minomarkt/shared/shapes/order';
import { ChangePreview } from '@minomarkt/shared/shapes/refund';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
    ChangeWork,
    type OrderMenu,
} from '../../../../workflows/staff-orders/shapes.ts';
import { OwnerOnly } from '../../../components/access/owner-only.tsx';
import { useConfirmedAction } from '../../../components/access/use-confirmed-action.tsx';
import { ChangeCompare } from '../../../components/orders/change-compare.tsx';
import { Choices } from '../../../components/orders/order-form/choices.tsx';
import {
    Dishes,
    LineFrame,
} from '../../../components/orders/order-form/dishes.tsx';
import {
    answersFromOrder,
    type DraftLine,
    toOrder,
} from '../../../components/orders/order-form/draft.ts';
import { WayChoice } from '../../../components/orders/order-form/payment.tsx';
import {
    Problem,
    type Refused,
} from '../../../components/orders/order-form/problem.tsx';
import { useMenu } from '../../../components/orders/order-form/use-menu.ts';
import { askOrders, ORDER_ADDRESSES } from '../../../lib/orders/api.ts';
import { useLatest } from '../../../lib/orders/use-latest.ts';
import { useOrder } from '../../../lib/orders/use-order.ts';
import { useOrderAnswer } from '../../../lib/orders/use-order-answer.ts';

interface ChangedLine {
    readonly choices?: ChoiceAnswers;
    readonly pieces?: number;
}

interface Draft {
    readonly added: readonly DraftLine[];
    readonly changed: Readonly<Record<string, ChangedLine>>;
    readonly payDifference: WayToPay;
}

const NOTHING_CHANGED: Draft = {
    added: [],
    changed: {},
    payDifference: WayToPay.Cash,
};

function toBody(
    { added, changed, payDifference }: Draft,
    order: OrderForStaff,
) {
    const { dishes, packages } = toOrder(added);
    return {
        lines: order.lines
            .filter(({ id }) => changed[id] !== undefined)
            .map(({ id, pieces }) => ({ lineId: id, pieces, ...changed[id] })),
        newDishes: dishes,
        newPackages: packages,
        payDifference,
    };
}

function ExistingLine({
    changed = {},
    line,
    menu,
    onChange,
    order,
}: {
    readonly changed?: ChangedLine;
    readonly line: OrderLine;
    readonly menu: OrderMenu;
    readonly onChange: (changed: ChangedLine) => void;
    readonly order: OrderForStaff;
}) {
    const { t } = useTranslation('orders');
    const dish = menu.dishes.find(({ id }) => id === line.dishId);
    const answers = changed.choices ?? answersFromOrder(line.choices);
    const pieces = changed.pieces ?? line.pieces;
    return (
        <LineFrame
            fewest={line.refundedPieces}
            name={line.name}
            onPieces={(wanted) => onChange({ ...changed, pieces: wanted })}
            onRemove={
                pieces > line.refundedPieces
                    ? () =>
                          onChange({ ...changed, pieces: line.refundedPieces })
                    : undefined
            }
            pieces={pieces}
        >
            {line.package !== null && (
                <Text size="small">
                    {t('order.inPackage', { name: line.package.name })}
                </Text>
            )}
            {pieces > line.refundedPieces &&
                (dish === undefined || answers === null ? (
                    <Text size="small">
                        {line.choices.map(choiceText).join(', ')}
                    </Text>
                ) : (
                    <Choices
                        allergenIdsToAvoid={order.allergensToAvoid.map(
                            ({ id }) => id,
                        )}
                        answers={answers}
                        dish={dish}
                        onChange={(choices) => onChange({ ...changed, choices })}
                    />
                ))}
        </LineFrame>
    );
}

function useChange(order: OrderForStaff, onSaved: () => void) {
    const [draft, setDraft] = useState(NOTHING_CHANGED);
    const [isLooking, setIsLooking] = useState(false);
    const [preview, setPreview] = useState<ChangePreview | null>(null);
    const [refused, setRefused] = useState<Refused | null>(null);
    const [tellCustomer, setTellCustomer] = useState(false);
    const { isRunning, run } = useConfirmedAction();
    const latest = useLatest();
    const { refresh, takeAnswer } = useOrderAnswer();
    const { t } = useTranslation('orders');

    async function look(
        wanted: Draft,
        reason: Refused | null = null,
    ): Promise<void> {
        const isLatest = latest.start();
        setIsLooking(true);
        const asked = await askOrders(
            ORDER_ADDRESSES.changePreview(order.id),
            ChangePreview,
            { body: toBody(wanted, order) },
        );
        if (!isLatest()) {
            return;
        }
        setIsLooking(false);
        if (asked.outcome === 'answered') {
            setPreview(asked.answer);
            setRefused(reason);
        } else {
            setPreview(null);
            setRefused(
                asked.outcome === 'refused'
                    ? { problem: asked.refusal.problem }
                    : reason,
            );
        }
    }

    async function save({ key }: ChangePreview): Promise<void> {
        const refusals: (ShopProblem | null)[] = [];
        const saved = await run({
            address: ORDER_ADDRESSES.change(order.id),
            body: {
                ...toBody(draft, order),
                previewKey: key,
                seenState: order.state,
                tellCustomer,
                work: ChangeWork.Order,
            },
            cancelText: t('cancel.back'),
            confirmText: t('entry.save'),
            onRefused: (problem) => refusals.push(problem),
            title: t('entry.save'),
        });
        if (saved.isDone) {
            takeAnswer(saved.answer);
            toast.success(t('entry.saved'));
            onSaved();
        } else if (refusals.length > 0) {
            refresh();
            await look(draft, { problem: refusals[0] ?? null });
        }
    }

    return {
        change: (changes: Partial<Draft>) => {
            latest.forget();
            setIsLooking(false);
            setPreview(null);
            setRefused(null);
            setDraft((before) => ({ ...before, ...changes }));
        },
        choosePayment: (payDifference: WayToPay) => {
            const after = { ...draft, payDifference };
            setDraft(after);
            void look(after);
        },
        draft,
        isLooking,
        isRunning,
        look: () => look(draft),
        preview,
        refused,
        save,
        setTellCustomer,
        tellCustomer,
    };
}

function Change({
    menu,
    order,
}: {
    readonly menu: OrderMenu;
    readonly order: OrderForStaff;
}) {
    const id = useId();
    const navigate = useNavigate();
    const { t } = useTranslation('orders');
    const {
        change,
        choosePayment,
        draft,
        isLooking,
        isRunning,
        look,
        preview,
        refused,
        save,
        setTellCustomer,
        tellCustomer,
    } = useChange(order, () => void navigate(`/orders/${order.id}`));
    const { added, changed, payDifference } = draft;
    const hasChanges = added.length > 0 || Object.keys(changed).length > 0;
    const mustChooseWay =
        preview !== null &&
        preview.differenceCents > 0 &&
        order.state !== OrderState.WaitingForPayment &&
        !(order.way === WayToPay.Cash && order.paidCents === 0);
    return (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Container className="flex flex-col gap-y-4">
                <Heading level="h2">{t('entry.parts.dishes')}</Heading>
                <ul className="flex flex-col gap-y-4">
                    {order.lines
                        .filter(({ pieces }) => pieces > 0)
                        .map((line) => (
                            <ExistingLine
                                changed={changed[line.id]}
                                key={line.id}
                                line={line}
                                menu={menu}
                                onChange={(after) =>
                                    change({
                                        changed: {
                                            ...changed,
                                            [line.id]: after,
                                        },
                                    })
                                }
                                order={order}
                            />
                        ))}
                </ul>
                <Dishes
                    allergenIdsToAvoid={order.allergensToAvoid.map(
                        (term) => term.id,
                    )}
                    lines={added}
                    menu={menu}
                    onChange={(lines) => change({ added: lines })}
                />
                <Text className="text-ui-fg-subtle" size="small">
                    {t('entry.discountsStay')}
                </Text>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('entry.moved')}
                </Text>
            </Container>
            <Container className="flex flex-col gap-y-4 lg:sticky lg:top-4">
                <Problem refused={refused} />
                {preview === null ? (
                    <Text size="small">
                        {t('entry.orderAsItIs', {
                            amount: amountText(order.amounts.total.netCents),
                        })}
                    </Text>
                ) : (
                    <ChangeCompare preview={preview} state={order.state} />
                )}
                {mustChooseWay && (
                    <div className="flex flex-col gap-y-2">
                        <Text size="small" weight="plus">
                            {t('entry.payDifference')}
                        </Text>
                        <WayChoice
                            label={t('entry.payDifference')}
                            onChange={choosePayment}
                            way={payDifference}
                        />
                    </div>
                )}
                <Button
                    disabled={!hasChanges}
                    isLoading={isLooking}
                    onClick={() => void look()}
                    variant={preview === null ? 'primary' : 'secondary'}
                >
                    {t('entry.checkChange')}
                </Button>
                {preview !== null && (
                    <>
                        <div className="flex items-center gap-x-3">
                            <Checkbox
                                checked={tellCustomer}
                                disabled={order.contact.email === null}
                                id={id}
                                onCheckedChange={(isOn) =>
                                    setTellCustomer(isOn === true)
                                }
                            />
                            <Label htmlFor={id} size="small">
                                {t('entry.tellCustomer')}
                            </Label>
                        </div>
                        {order.contact.email === null && (
                            <Text size="small">{t('entry.needsEmail')}</Text>
                        )}
                        <Button
                            isLoading={isRunning}
                            onClick={() => void save(preview)}
                        >
                            {t('entry.save')}
                        </Button>
                    </>
                )}
            </Container>
        </div>
    );
}

function LoadedOrder({ orderId }: { readonly orderId: string }) {
    const order = useOrder(orderId);
    const menu = useMenu();
    const { t } = useTranslation('orders');
    if (order.data === undefined || menu.data === undefined) {
        return order.isError || menu.isError ? (
            <div role="alert">
                <Text size="small">{t('faults.list')}</Text>
                <Button
                    onClick={() => {
                        void order.refetch();
                        void menu.refetch();
                    }}
                    size="small"
                    variant="secondary"
                >
                    {t('faults.retry')}
                </Button>
            </div>
        ) : (
            <Text role="status" size="small">
                {t('entry.loading')}
            </Text>
        );
    }
    const { id, number } = order.data;
    return (
        <>
            <Heading>
                <Link to={`/orders/${id}`}>
                    {t('entry.changeTitle', { number })}
                </Link>
            </Heading>
            <Change menu={menu.data} order={order.data} />
        </>
    );
}

export default function ChangeOrderPage() {
    const { id } = useParams();
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-4">
            <OwnerOnly instead={<Text>{t('entry.ownerOnly')}</Text>}>
                {id !== undefined && <LoadedOrder key={id} orderId={id} />}
            </OwnerOnly>
        </div>
    );
}
