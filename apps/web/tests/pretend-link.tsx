import type { ComponentProps } from 'react';

interface PretendLinkProps extends ComponentProps<'a'> {
    readonly onNavigate?: (event: { preventDefault: () => void }) => void;
    readonly prefetch?: boolean;
    readonly scroll?: boolean;
}

export function PretendLink({
    children,
    href,
    onNavigate,
    prefetch: _prefetch,
    scroll: _scroll,
    ...props
}: PretendLinkProps) {
    return (
        <a
            {...props}
            href={href}
            onClick={(event) => {
                event.preventDefault();
                onNavigate?.(event);
            }}
        >
            {children}
        </a>
    );
}
