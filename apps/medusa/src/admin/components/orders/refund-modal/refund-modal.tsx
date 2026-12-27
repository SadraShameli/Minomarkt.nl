import { Button, FocusModal, Heading, Text, toast } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { RefundPreview, RefundWhat } from '@minomarkt/shared/shapes/refund';
import { RefundWay } from '@minomarkt/shared/values/order';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { AskingWindow } from '~/admin/components/access/asking-window';
import { Refusal } from '~/admin/components/problem-text/orders';
import { ASKS_AGAIN } from '~/admin/lib/fresh';
import { askOrders, ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/use-order';

import { Check } from './check';
import { Choose } from './choose';
import { ReasonAndStock } from './reason-and-stock';
import { type Refund, RefundStep, useRefund } from './use-refund';

interface RefundModalProps {
    readonly onClose: () => void;
    readonly onRefunded: (order: OrderForStaff) => void;
    readonly order: OrderForStaff;
}

async function readWhatIsLeft(orderId: string): Promise<RefundPreview | null> {
    const asked = await askOrders(
        ORDER_ADDRESSES.refundPreview(orderId),
        RefundPreview,
        { body: { target: { what: RefundWhat.All } } },
    );
    return asked.outcome === 'answered' ? asked.answer : null;
}

function Totals({ order }: { readonly order: OrderForStaff }) {
    const { t } = useTranslation('orders');
    const { data } = useQuery({
        queryFn: () => readWhatIsLeft(order.id),
        queryKey: [...ORDER_KEYS.order(order.id), 'left-to-refund'],
        ...ASKS_AGAIN,
    });
    const figures = {
        paid: order.paidCents,
        refundedBefore: data?.refundedBeforeCents,
        chargedBack: data?.chargedBackCents,
        left: order.leftToRefundCents,
    };
    return (
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
            {Object.entries(figures).map(([name, cents]) => (
                <div key={name}>
                    <dt className="txt-small text-ui-fg-subtle">
                        {t(`refund.figures.${name}`)}
                    </dt>
                    <dd className="txt-small-plus">
                        {cents === undefined ? '…' : amountText(cents)}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function confirmKey({ cancelsOrder, payments }: RefundPreview): string {
    const isOnlyByHand = payments.every(({ way }) => way === RefundWay.ByHand);
    if (isOnlyByHand) {
        return cancelsOrder
            ? 'refund.confirmCancelByHand'
            : 'refund.confirmByHand';
    }
    return cancelsOrder ? 'refund.confirmCancel' : 'refund.confirm';
}

function NextButton({ refund }: { readonly refund: Refund }) {
    const { t } = useTranslation('orders');
    const { isRunning, preview, step } = refund;
    if (step === RefundStep.Check && preview !== null) {
        return (
            <Button
                disabled={refund.question === null}
                isLoading={isRunning}
                onClick={() => void refund.confirm()}
            >
                {t(confirmKey(preview), {
                    amount: amountText(preview.amountCents),
                })}
            </Button>
        );
    }
    const isChoosing = step === RefundStep.Choose;
    return (
        <Button
            disabled={
                isChoosing ? !refund.isTargetFilled : !refund.isReadyToCheck
            }
            isLoading={isRunning}
            onClick={() => void (isChoosing ? refund.look() : refund.ask())}
        >
            {t(isChoosing ? 'refund.next' : 'refund.check')}
        </Button>
    );
}

export function RefundModal({ onClose, onRefunded, order }: RefundModalProps) {
    const { t } = useTranslation('orders');
    const refund = useRefund(order, (refunded) => {
        toast.success(t('refund.done'));
        onRefunded(refunded);
    });
    const { change, draft, isRunning, preview, step } = refund;

    function close(): void {
        if (!isRunning) {
            void refund.forgetQuestion();
            onClose();
        }
    }

    return (
        <AskingWindow
            as={FocusModal}
            isTyped={!isRunning && draft.reason.trim() !== ''}
            onOpenChange={(open) => !open && close()}
            open
        >
            <FocusModal.Content>
                <FocusModal.Header
                    translations={{ close: t('refund.close') }}
                />
                <FocusModal.Body className="overflow-y-auto">
                    <div className="mx-auto flex w-full max-w-2xl flex-col gap-y-6 p-6">
                        <FocusModal.Title asChild>
                            <Heading>
                                {t('refund.title', { number: order.number })}
                            </Heading>
                        </FocusModal.Title>
                        <FocusModal.Description asChild>
                            <Text className="text-ui-fg-subtle">
                                {t(`refund.steps.${step}`)}
                            </Text>
                        </FocusModal.Description>
                        <Totals order={order} />
                        <Refusal refusal={refund.refusal} />
                        {step === RefundStep.Choose && (
                            <Choose
                                choice={draft.choice}
                                leftCents={order.leftToRefundCents}
                                lines={order.lines}
                                nextPieceCents={order.nextPieceCents}
                                onChange={(choice) => change({ choice })}
                            />
                        )}
                        {step === RefundStep.Reason && preview !== null && (
                            <ReasonAndStock
                                onChange={change}
                                questions={preview.stockQuestions}
                                reason={draft.reason}
                                stock={draft.stock}
                            />
                        )}
                        {step === RefundStep.Check && preview !== null && (
                            <Check
                                lines={order.lines}
                                preview={preview}
                                reason={draft.reason}
                                stock={draft.stock}
                            />
                        )}
                    </div>
                </FocusModal.Body>
                <FocusModal.Footer>
                    {step === RefundStep.Choose ? (
                        <FocusModal.Close asChild>
                            <Button disabled={isRunning} variant="secondary">
                                {t('refund.back')}
                            </Button>
                        </FocusModal.Close>
                    ) : (
                        <Button
                            disabled={isRunning}
                            onClick={refund.back}
                            variant="secondary"
                        >
                            {t('refund.back')}
                        </Button>
                    )}
                    <NextButton refund={refund} />
                </FocusModal.Footer>
            </FocusModal.Content>
        </AskingWindow>
    );
}
