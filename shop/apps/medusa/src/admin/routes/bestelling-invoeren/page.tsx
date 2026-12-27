import { Button, Container, Heading, Text, toast } from '@medusajs/ui';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import { dayOf } from '@minomarkt/shared/dates';
import type { ShopProblem } from '@minomarkt/shared/problems';
import { PlacedOrder } from '@minomarkt/shared/shapes/order';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState, WayToPay } from '@minomarkt/shared/values/order';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import {
    EnteredPreview,
    type OrderMenu,
} from '~/workflows/staff-orders/shapes';
import { OwnerOnly } from '~/admin/components/access/owner-only';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { readContact } from '~/admin/components/orders/contact-fields';
import { AmountFacts } from '~/admin/components/orders/order-form/amounts';
import {
    Customer,
    type CustomerDraft,
} from '~/admin/components/orders/order-form/customer';
import { Dishes } from '~/admin/components/orders/order-form/dishes';
import {
    allergenIdsOf,
    type DraftLine,
    toOrder,
} from '~/admin/components/orders/order-form/draft';
import {
    Payment,
    type PaymentDraft,
} from '~/admin/components/orders/order-form/payment';
import { Pickup } from '~/admin/components/orders/order-form/pickup';
import {
    Problem,
    type Refused,
} from '~/admin/components/orders/order-form/problem';
import { useMenu } from '~/admin/components/orders/order-form/use-menu';
import { type PersonPage, usePerson } from '~/admin/lib/customers/api';
import { askOrders, ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { useLatest } from '~/admin/lib/orders/use-latest';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';

interface Draft {
    readonly customer: CustomerDraft;
    readonly day: string;
    readonly key: string;
    readonly lines: readonly DraftLine[];
    readonly payment: PaymentDraft;
    readonly pickup: ChosenTime | null;
}

function emptyDraft(): Draft {
    return {
        customer: {
            customerId: null,
            note: '',
            texts: { email: '', firstName: '', lastName: '', phone: '' },
        },
        day: dayOf(new Date()),
        key: crypto.randomUUID(),
        lines: [],
        payment: { couponCode: '', points: '', way: WayToPay.Cash },
        pickup: null,
    };
}

function toBody({ customer, lines, payment, pickup }: Draft) {
    const { contact } = readContact(customer.texts);
    if (contact === undefined || pickup === null || lines.length === 0) {
        return null;
    }
    return {
        ...toOrder(lines),
        contact,
        couponCode: payment.couponCode.trim() || null,
        customerId: customer.customerId,
        note: customer.note.trim(),
        pickup,
        points:
            customer.customerId === null
                ? 0
                : Math.max(0, Math.trunc(Number(payment.points) || 0)),
        way: payment.way,
    };
}

function Part({
    children,
    title,
}: {
    readonly children: ReactNode;
    readonly title: 'customer' | 'dishes' | 'payment' | 'pickup';
}) {
    const { t } = useTranslation('orders');
    return (
        <Container className="flex flex-col gap-y-4">
            <Heading level="h2">{t(`entry.parts.${title}`)}</Heading>
            {children}
        </Container>
    );
}

function confirmationFor(
    { texts: { email } }: Draft['customer'],
    { way }: Draft['payment'],
    { confirmsByMail, confirmsBySms }: EnteredPreview,
) {
    if (way === WayToPay.Online) {
        return 'getsLink';
    }
    if (email.trim() !== '') {
        return confirmsByMail ? 'getsMail' : 'getsNothing';
    }
    return confirmsBySms ? 'getsSms' : 'getsNothing';
}

function PreviewOf({
    draft: { customer, payment, pickup },
    preview,
}: {
    readonly draft: Draft;
    readonly preview: EnteredPreview;
}) {
    const { t } = useTranslation('orders');
    const { amounts, lines, pickupState } = preview;
    return (
        <>
            <ul className="flex flex-col gap-y-2">
                {lines.map(({ choices, lineId, name, pieces }) => (
                    <li key={lineId}>
                        <Text size="small" weight="plus">
                            {pieces}× {name}
                        </Text>
                        {choices.length > 0 && (
                            <Text size="small">
                                {choices.map(choiceText).join(', ')}
                            </Text>
                        )}
                    </li>
                ))}
            </ul>
            <AmountFacts amounts={amounts} />
            {pickup !== null && (
                <Text size="small">{pickupText(pickup)}</Text>
            )}
            {pickupState === PickupTimeState.Full && (
                <Text size="small" weight="plus">
                    {t('entry.fullTime')}
                </Text>
            )}
            <Text size="small">{t(`entry.ways.${payment.way}`)}</Text>
            <Text size="small">
                {t(`entry.${confirmationFor(customer, payment, preview)}`)}
            </Text>
            <Text className="text-ui-fg-subtle" size="small">
                {t('entry.holdsNothing')}
            </Text>
        </>
    );
}

function Entry({
    draft,
    menu,
    onChange,
    person,
}: {
    readonly draft: Draft;
    readonly menu: OrderMenu;
    readonly onChange: (draft: Draft) => void;
    readonly person: PersonPage | null;
}) {
    const navigate = useNavigate();
    const [isLooking, setIsLooking] = useState(false);
    const [isUnanswered, setIsUnanswered] = useState(false);
    const [preview, setPreview] = useState<EnteredPreview | null>(null);
    const [refused, setRefused] = useState<Refused | null>(null);
    const { isRunning, run } = useConfirmedAction();
    const latest = useLatest();
    const { refresh } = useOrderAnswer();
    const { t } = useTranslation('orders');
    const body = toBody(draft);

    function change(changes: Partial<Draft>): void {
        latest.forget();
        setIsLooking(false);
        setPreview(null);
        setRefused(null);
        onChange({ ...draft, ...changes });
    }

    async function look(reason: Refused | null = null): Promise<void> {
        const isLatest = latest.start();
        setIsLooking(true);
        const asked = await askOrders(
            ORDER_ADDRESSES.enterPreview,
            EnteredPreview,
            { body: { ...body } },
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

    async function place({ amounts }: EnteredPreview): Promise<void> {
        const refusals: (ShopProblem | null)[] = [];
        const placed = await run({
            address: ORDER_ADDRESSES.enter,
            body: {
                ...body,
                expectedTotalCents: amounts.total.netCents,
                key: draft.key,
            },
            cancelText: t('cancel.back'),
            confirmText: t('entry.place'),
            onRefused: (problem) => refusals.push(problem),
            title: t('entry.place'),
        });
        if (placed.isDone) {
            const { orderId } = PlacedOrder.parse(placed.answer);
            if (isUnanswered) {
                toast.info(t('entry.placedOnce'));
            }
            refresh();
            void navigate(`/orders/${orderId}`);
        } else if ('isUnanswered' in placed) {
            setIsUnanswered(true);
            setRefused({ isUnanswered: true, problem: null });
        } else if (refusals.length > 0) {
            refresh();
            await look({ problem: refusals[0] ?? null });
        }
    }

    return (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[2fr_1fr]">
            <div className="flex flex-col gap-y-4">
                <Part title="customer">
                    <Customer
                        customer={draft.customer}
                        onChange={(customer) => change({ customer })}
                    />
                </Part>
                <Part title="dishes">
                    <Dishes
                        allergenIdsToAvoid={allergenIdsOf(
                            menu,
                            person?.account?.allergens.names ?? [],
                        )}
                        lines={draft.lines}
                        menu={menu}
                        onChange={(lines) => change({ lines })}
                    />
                </Part>
                <Part title="pickup">
                    <Pickup
                        chosen={draft.pickup}
                        day={draft.day}
                        onChoose={(pickup) => change({ pickup })}
                        onDay={(day) => change({ day, pickup: null })}
                    />
                </Part>
                <Part title="payment">
                    <Payment
                        balance={person?.person.points.balance ?? 0}
                        onChange={(payment) => change({ payment })}
                        payment={draft.payment}
                    />
                </Part>
            </div>
            <Container className="flex flex-col gap-y-4 lg:sticky lg:top-4">
                <Problem refused={refused} />
                {preview !== null && (
                    <PreviewOf draft={draft} preview={preview} />
                )}
                <Button
                    disabled={body === null}
                    isLoading={isLooking}
                    onClick={() => void look()}
                    variant={preview === null ? 'primary' : 'secondary'}
                >
                    {t('entry.check')}
                </Button>
                {preview !== null && (
                    <Button
                        isLoading={isRunning}
                        onClick={() => void place(preview)}
                    >
                        {t('entry.place')}
                    </Button>
                )}
            </Container>
        </div>
    );
}

function CustomerEntry({
    draft,
    menu,
    onChange,
    customerId,
}: {
    readonly customerId: string;
    readonly draft: Draft;
    readonly menu: OrderMenu;
    readonly onChange: (draft: Draft) => void;
}) {
    const { data = null } = usePerson(customerId);
    return (
        <Entry draft={draft} menu={menu} onChange={onChange} person={data} />
    );
}

function NewOrder() {
    const [draft, setDraft] = useState(emptyDraft);
    const { data: menu, isError, refetch } = useMenu();
    const { t } = useTranslation('orders');
    const { customerId } = draft.customer;
    if (menu === undefined) {
        return isError ? (
            <div role="alert">
                <Text size="small">{t('faults.list')}</Text>
                <Button
                    onClick={() => void refetch()}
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
    const entry = { draft, menu, onChange: setDraft };
    return customerId === null ? (
        <Entry {...entry} person={null} />
    ) : (
        <CustomerEntry {...entry} customerId={customerId} />
    );
}

export default function EnterOrderPage() {
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-4">
            <Heading>{t('entry.title')}</Heading>
            <OwnerOnly instead={<Text>{t('entry.ownerOnly')}</Text>}>
                <NewOrder />
            </OwnerOnly>
        </div>
    );
}
