import { cn } from '~/lib/utils';

function Spinner({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="spinner"
            role="status"
            aria-label="Bezig"
            className={cn(
                'inline-block size-size-30-34 shrink-0 rounded-pill border-4 border-current border-e-transparent motion-safe:animate-[spin_0.8s_linear_infinite]',
                className,
            )}
            {...props}
        />
    );
}

export { Spinner };
