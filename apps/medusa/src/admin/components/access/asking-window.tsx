import { Drawer, type FocusModal } from '@medusajs/ui';
import { type ReactNode, useId } from 'react';

import { typedForms, WindowOfForm } from './typed-forms';
import { useAskToLeave } from './use-ask-to-leave';
import { useLeaveQuestion } from './use-leave-question';

interface AskingWindowProps {
    readonly as?: typeof Drawer | typeof FocusModal;
    readonly children: ReactNode;
    readonly isTyped?: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly open: boolean;
}

function TypedInWindow({ isTyped }: { readonly isTyped: boolean }) {
    useLeaveQuestion(isTyped);
    return null;
}

function keyIsHandled(): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}

export function AskingWindow({
    as: Shown = Drawer,
    children,
    isTyped = false,
    onOpenChange,
    open,
}: AskingWindowProps) {
    const id = useId();
    const askToLeave = useAskToLeave();

    async function change(isOpen: boolean): Promise<void> {
        if (!isOpen && typedForms.isIn(id)) {
            await keyIsHandled();
            if (!(await askToLeave())) {
                return;
            }
        }
        onOpenChange(isOpen);
    }

    return (
        <WindowOfForm value={id}>
            <TypedInWindow isTyped={open && isTyped} />
            <Shown onOpenChange={(isOpen) => void change(isOpen)} open={open}>
                {children}
            </Shown>
        </WindowOfForm>
    );
}
