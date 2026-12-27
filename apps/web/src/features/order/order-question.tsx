'use client';

import { useTranslations } from 'next-intl';
import { type ComponentProps, useState } from 'react';

import { ConfirmDialog } from '~/components/confirm-dialog';
import { Button, buttonVariants } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import {
    cancelWithoutScripts,
    changeWithoutScripts,
    submitCancel,
    submitChange,
    submitWithdrawal,
    withdrawWithoutScripts,
} from './actions';
import type { AskedOrder } from './order-address';
import type { PressAnswer } from './press-answer';
import { PressForm, type PressWithoutScripts } from './press-form';
import { type OrderPress, useOrderPress } from './use-order-press';

interface OrderButtonProps extends Pick<
    ComponentProps<typeof Button>,
    'children' | 'className' | 'size' | 'variant'
> {
    readonly order: AskedOrder;
}

interface OrderQuestionProps extends OrderButtonProps {
    readonly about: 'cancel' | 'withdraw';
    readonly submit: (press: OrderPress) => Promise<PressAnswer>;
    readonly submitWithoutScripts: PressWithoutScripts;
}

function OrderQuestion({
    about,
    children,
    className,
    order,
    size,
    submit,
    submitWithoutScripts,
    variant,
}: OrderQuestionProps) {
    const common = useTranslations('common');
    const t = useTranslations('order.questions');
    const [isOpen, setIsOpen] = useState(false);
    const { isBusy, press } = useOrderPress(order, submit);
    const description = t(`${about}.text`);
    const yes = t(`${about}.yes`);

    return (
        <>
            <details className="not-noscript:hidden">
                <summary
                    className={cn(
                        buttonVariants({ size, variant }),
                        className,
                        'cursor-pointer list-none [&::-webkit-details-marker]:hidden',
                    )}
                >
                    {children}
                </summary>
                <PressForm
                    className="mt-space-11-12 grid max-w-[34em] justify-items-start gap-space-11-12"
                    order={order}
                    submit={submitWithoutScripts}
                >
                    <p>{description}</p>
                    <Button size="sm" type="submit" variant="dark">
                        {yes}
                    </Button>
                </PressForm>
            </details>
            <Button
                className={cn('noscript:hidden', className)}
                onClick={() => setIsOpen(true)}
                size={size}
                variant={variant}
            >
                {children}
            </Button>
            <ConfirmDialog
                cancelLabel={common('back')}
                confirmLabel={yes}
                confirmVariant="dark"
                description={description}
                isBusy={isBusy}
                onClose={() => setIsOpen(false)}
                onConfirm={() => {
                    void press();
                }}
                open={isOpen}
                title={t(`${about}.title`)}
            />
        </>
    );
}

export function CancelOrder(props: OrderButtonProps) {
    return (
        <OrderQuestion
            about="cancel"
            submit={submitCancel}
            submitWithoutScripts={cancelWithoutScripts}
            {...props}
        />
    );
}

export function WithdrawOrder(props: OrderButtonProps) {
    return (
        <OrderQuestion
            about="withdraw"
            submit={submitWithdrawal}
            submitWithoutScripts={withdrawWithoutScripts}
            {...props}
        />
    );
}

export function ChangeOrder({ order, ...button }: OrderButtonProps) {
    const { isBusy, press } = useOrderPress(order, submitChange);

    return (
        <PressForm
            onPress={() => {
                void press();
            }}
            order={order}
            submit={changeWithoutScripts}
        >
            <Button aria-disabled={isBusy} type="submit" {...button} />
        </PressForm>
    );
}
