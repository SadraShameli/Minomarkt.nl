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

import type { AskedOrder } from './order-address';
import type { PressAnswer } from './press-answer';
import { PressForm, type PressWithoutScripts } from './press-form';
import { type OrderPress, useOrderPress } from './use-order-press';

export interface OrderQuestionButtonProps extends Pick<
    ComponentProps<typeof Button>,
    'children' | 'size' | 'variant'
> {
    readonly order: AskedOrder;
}

interface OrderQuestionProps extends OrderQuestionButtonProps {
    readonly description: string;
    readonly submit: (press: OrderPress) => Promise<PressAnswer>;
    readonly submitWithoutScripts: PressWithoutScripts;
    readonly title: string;
    readonly yes: string;
}

export function OrderQuestion({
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
