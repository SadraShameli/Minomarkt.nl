import { cn } from '~/lib/utils';

export function Unknown({ className }: { readonly className?: string }) {
    return (
        <span
            className={cn(
                'inline-block h-[0.72em] rounded-corner-10-12 bg-current/25 align-baseline animate-pulse [animation-duration:2.2s]',
                className,
            )}
            data-slot="skeleton"
        />
    );
}
