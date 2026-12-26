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
import { Button } from '~/components/ui/button';

import type { AskedOrder } from './order-address';
import type { PressAnswer } from './press-answer';
import { type OrderPress, useOrderPress } from './use-order-press';

export interface OrderQuestionButtonProps extends Pick<
    ComponentProps<typeof Button>,
    'children' | 'className' | 'size' | 'variant'
> {
    readonly order: AskedOrder;
}

interface OrderQuestionProps extends OrderQuestionButtonProps {
    readonly description: string;
    readonly submit: (press: OrderPress) => Promise<PressAnswer>;
    readonly title: string;
    readonly yes: string;
}

export function OrderQuestion({
    description,
    order,
    submit,
    title,
    yes,
    ...button
}: OrderQuestionProps) {
    const [isOpen, setIsOpen] = useState(false);
    const { isBusy, press } = useOrderPress(order, submit);

    return (
        <>
            <Button onClick={() => setIsOpen(true)} {...button} />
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
