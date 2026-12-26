'use client';

import { type ReactNode, useActionState } from 'react';

import type { AskedOrder } from './order-address';
import { AfterPress, type PressAnswer } from './press-answer';

export type PressWithoutScripts = (
    order: AskedOrder,
    before: PressAnswer | null,
) => Promise<PressAnswer>;

export function PressForm({
    children,
    className,
    onPress,
    order,
    submit,
}: {
    readonly children: ReactNode;
    readonly className?: string;
    readonly onPress?: () => void;
    readonly order: AskedOrder;
    readonly submit: PressWithoutScripts;
}) {
    const [answer, send] = useActionState(submit.bind(null, order), null);

    return (
        <form
            action={send}
            className={className}
            onSubmit={(event) => {
                if (onPress) {
                    event.preventDefault();
                    onPress();
                }
            }}
        >
            {children}
            {answer?.after === AfterPress.Stay && (
                <p className="mt-1.5 max-w-[34em] font-bold" role="alert">
                    {answer.text}
                </p>
            )}
        </form>
    );
}
