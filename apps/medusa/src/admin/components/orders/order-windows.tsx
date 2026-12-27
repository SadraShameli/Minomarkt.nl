import { toast } from '@medusajs/ui';
import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { AttentionKind, RefundState } from '@minomarkt/shared/values/order';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import {
    readFromShop,
    RefusedReading,
} from '~/admin/components/access/read-shop';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { OrderAction } from '~/admin/lib/orders/actions-per-state';
import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/use-order';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';

import { ContactDrawer } from './contact-drawer';
import { MoveDrawer } from './move-drawer';
import type { WindowAction } from './order-actions';
import { ByHand } from './refund-modal/by-hand';
import { RefundModal } from './refund-modal/refund-modal';

export interface OpenWindow {
    readonly action: WindowAction;
    readonly orderId: string;
}

interface OrderWindowsProps {
    readonly onClose: () => void;
    readonly window: OpenWindow | null;
}

interface WindowProps {
    readonly onClose: () => void;
    readonly order: OrderForStaff;
}

function failedRefundOf({ attention, refunds }: OrderForStaff): string | null {
    return attention.some(({ kind }) => kind === AttentionKind.RefundFailed)
        ? (refunds.findLast(({ state }) => state === RefundState.Failed)?.id ??
              null)
        : null;
}

function RefundAgain({ onClose, order }: WindowProps) {
    const hasStarted = useRef(false);
    const { run } = useConfirmedAction();
    const { refuse, takeAnswer } = useOrderAnswer();
    const { t } = useTranslation('orders');

    useEffect(() => {
        const refundId = failedRefundOf(order);
        if (hasStarted.current || refundId === null) {
            return;
        }
        hasStarted.current = true;
        void run({
            address: ORDER_ADDRESSES.refund(order.id),
            body: { refundId, work: 'again' },
            onRefused: refuse,
            title: t('actions.refund_again'),
        }).then((asked) => {
            if (asked.isDone) {
                takeAnswer(asked.answer);
                toast.success(t('answers.refundAgain'));
            }
            onClose();
        });
    });

    return null;
}

function ToChange({ onClose, order }: WindowProps) {
    const navigate = useNavigate();
    useEffect(() => {
        onClose();
        void navigate(`/bestelling-invoeren/${order.id}`);
    });
    return null;
}

function WindowOf({
    action,
    onClose,
    order,
}: WindowProps & { readonly action: WindowAction }) {
    const { take } = useOrderAnswer();
    const done = (after: OrderForStaff): void => {
        take(after);
        onClose();
    };
    switch (action) {
        case OrderAction.Change: {
            return <ToChange onClose={onClose} order={order} />;
        }
        case OrderAction.ChangeContact: {
            return <ContactDrawer onClose={onClose} order={order} />;
        }
        case OrderAction.Move: {
            return <MoveDrawer onClose={onClose} order={order} />;
        }
        case OrderAction.RecordRefund: {
            return (
                <ByHand
                    onClose={onClose}
                    onRecorded={done}
                    order={order}
                    refundId={failedRefundOf(order)}
                />
            );
        }
        case OrderAction.Refund: {
            return (
                <RefundModal
                    onClose={onClose}
                    onRefunded={done}
                    order={order}
                />
            );
        }
        case OrderAction.RefundAgain: {
            return <RefundAgain onClose={onClose} order={order} />;
        }
    }
}

function LoadedWindow({
    onClose,
    window: { action, orderId },
}: {
    readonly onClose: () => void;
    readonly window: OpenWindow;
}) {
    const { refuse } = useOrderAnswer();
    const { data, error } = useQuery({
        queryFn: () =>
            readFromShop(ORDER_ADDRESSES.order(orderId), OrderForStaff),
        queryKey: ORDER_KEYS.order(orderId),
    });

    useEffect(() => {
        if (error !== null && data === undefined) {
            const isRefused = error instanceof RefusedReading;
            refuse(isRefused ? error.problem : null, !isRefused);
            onClose();
        }
    });

    return data === undefined ? null : (
        <WindowOf action={action} onClose={onClose} order={data} />
    );
}

export function OrderWindows({ onClose, window }: OrderWindowsProps) {
    return window === null ? null : (
        <LoadedWindow
            key={`${window.action}-${window.orderId}`}
            onClose={onClose}
            window={window}
        />
    );
}
