import { cn } from '~/lib/utils';

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="skeleton"
            className={cn(
                'rounded-corner-14-16 bg-primary-400/50 motion-safe:animate-pulse motion-safe:[animation-duration:2.2s]',
                className,
            )}
            {...props}
        />
    );
}

export { Skeleton };
