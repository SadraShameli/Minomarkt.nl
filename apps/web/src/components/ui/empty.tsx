import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '~/lib/utils';

function Empty({
    className,
    variant = 'default',
    ...props
}: React.ComponentProps<'div'> & { variant?: 'default' | 'white' }) {
    return (
        <div
            data-slot="empty"
            className={cn(
                'w-full min-w-0 rounded-[24px] px-4 py-6.5 text-primary-950 desktop:rounded-[32px] desktop:px-8 desktop:py-14',
                variant === 'white' ? 'bg-white' : 'bg-primary-100',
                className,
            )}
            {...props}
        />
    );
}

function EmptyHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return <div data-slot="empty-header" className={className} {...props} />;
}

const emptyMediaVariants = cva(
    'mb-space-12-14 w-fit [&_svg]:pointer-events-none',
    {
        variants: {
            variant: {
                default: '',
                icon: 'grid size-10 place-items-center rounded-pill bg-primary-950 text-white [&_svg]:size-size-20-22',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
);

function EmptyMedia({
    className,
    variant = 'default',
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof emptyMediaVariants>) {
    return (
        <div
            data-slot="empty-icon"
            data-variant={variant}
            className={cn(emptyMediaVariants({ variant, className }))}
            {...props}
        />
    );
}

function EmptyTitle({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="empty-title"
            className={cn(
                'text-[calc(clamp(32px,3.6vw,52px)*var(--title-scale))] leading-none font-extrabold tracking-[-0.03em] text-balance',
                className,
            )}
            {...props}
        />
    );
}

function EmptyDescription({ className, ...props }: React.ComponentProps<'p'>) {
    return (
        <div
            data-slot="empty-description"
            className={cn(
                'mt-space-12-14 text-pretty [&_a:not([data-slot=button])]:link-line-always [&_a:not([data-slot=button])]:font-bold',
                className,
            )}
            {...props}
        />
    );
}

function EmptyContent({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="empty-content"
            className={cn(
                'mt-space-20-24 flex flex-wrap items-center gap-space-12-14',
                className,
            )}
            {...props}
        />
    );
}

export {
    Empty,
    EmptyHeader,
    EmptyTitle,
    EmptyDescription,
    EmptyContent,
    EmptyMedia,
};
