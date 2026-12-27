import { cn } from '~/lib/utils';

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="skeleton"
            className={cn(
                'shows-late-shape rounded-corner-14-16 bg-primary-400/50',
                className,
            )}
            {...props}
        />
    );
}

export { Skeleton };
