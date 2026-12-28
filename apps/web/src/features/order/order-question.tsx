'use client';

import { useTranslations } from 'next-intl';
import { type ComponentProps, useState } from 'react';

import { LateConfirmDialog } from '~/components/late-confirm-dialog';
import { Button, buttonVariants } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import {
    cancelWithoutScripts,
    changeWithoutScripts,
    submitCancel,
    submitChange,
} from './actions';
import type { AskedOrder } from './order-address';
import { PressForm } from './press-form';
import { useOrderPress } from './use-order-press';

interface OrderButtonProps extends Pick<
    ComponentProps<typeof Button>,
    'children' | 'className' | 'size' | 'variant'
> {
    readonly order: AskedOrder;
}

export function CancelOrder({
    children,
    className,
    order,
    size,
    variant,
}: OrderButtonProps) {
    const common = useTranslations('common');
    const t = useTranslations('order.questions.cancel');
    const [isOpen, setIsOpen] = useState(false);
    const { isBusy, press } = useOrderPress(order, submitCancel);
    const description = t('text');
    const yes = t('yes');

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
                    submit={cancelWithoutScripts}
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
            <LateConfirmDialog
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
                title={t('title')}
            />
        </>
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
