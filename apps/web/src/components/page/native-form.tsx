import type { ReactNode } from 'react';

interface NativeFormProps {
    readonly action: (form: FormData) => Promise<void>;
    readonly children?: ReactNode;
    readonly className?: string;
    readonly id?: string;
    readonly onSend: () => void;
}

export function NativeForm({
    action,
    children,
    className = 'contents',
    id,
    onSend,
}: NativeFormProps) {
    return (
        <form
            action={action}
            className={className}
            id={id}
            onSubmit={(event) => {
                event.preventDefault();
                onSend();
            }}
        >
            {children}
        </form>
    );
}
