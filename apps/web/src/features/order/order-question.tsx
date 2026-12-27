'use client';

import { type ComponentProps, useState } from 'react';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';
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
    'children' | 'size' | 'variant'
> {
    readonly order: AskedOrder;
}

interface OrderQuestionProps extends OrderButtonProps {
    readonly description: string;
    readonly submit: (press: OrderPress) => Promise<PressAnswer>;
    readonly submitWithoutScripts: PressWithoutScripts;
    readonly title: string;
    readonly yes: string;
}

function OrderQuestion({
    children,
    description,
    order,
    size,
    submit,
    submitWithoutScripts,
    title,
    variant,
    yes,
}: OrderQuestionProps) {
    const [isOpen, setIsOpen] = useState(false);
    const { isBusy, press } = useOrderPress(order, submit);

    return (
        <>
            <details className="not-noscript:hidden">
                <summary
                    className={cn(
                        buttonVariants({ size, variant }),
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
                className="noscript:hidden"
                onClick={() => setIsOpen(true)}
                size={size}
                variant={variant}
            >
                {children}
            </Button>
            <AlertDialog
                onOpenChange={(opens) => {
                    if (!isBusy) {
                        setIsOpen(opens);
                    }
                }}
                open={isOpen}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{title}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {description}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogAction
                            aria-disabled={isBusy}
                            onClick={() => {
                                void press();
                            }}
                            variant="dark"
                        >
                            {isBusy ? 'Even geduld' : yes}
                        </AlertDialogAction>
                        <AlertDialogCancel>Terug</AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

export function CancelOrder(props: OrderButtonProps) {
    return (
        <OrderQuestion
            description="We maken je bestelling dan niet klaar en je afhaalmoment komt vrij."
            submit={submitCancel}
            submitWithoutScripts={cancelWithoutScripts}
            title="Bestelling annuleren?"
            yes="Bestelling annuleren"
            {...props}
        />
    );
}

export function WithdrawOrder(props: OrderButtonProps) {
    return (
        <OrderQuestion
            description="We krijgen dan je verzoek om deze bestelling te herroepen, en nemen contact met je op."
            submit={submitWithdrawal}
            submitWithoutScripts={withdrawWithoutScripts}
            title="Bestelling herroepen?"
            yes="Verzoek versturen"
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
