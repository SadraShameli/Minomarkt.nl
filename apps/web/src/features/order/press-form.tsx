'use client';

import { type ReactNode, useActionState } from 'react';

import type { AskedOrder } from './order-address';
import { AfterPress, type PressAnswer } from './press-answer';

export type PressWithoutScripts = (
    before: PressAnswer | null,
    sent: FormData,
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
    const [answer, send] = useActionState(submit, null);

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
            <input name="number" type="hidden" value={order.number} />
            <input name="key" type="hidden" value={order.key ?? ''} />
            {children}
            {answer?.after === AfterPress.Stay && (
                <p className="mt-1.5 max-w-[34em] font-bold" role="alert">
                    {answer.text}
                </p>
            )}
        </form>
    );
}
