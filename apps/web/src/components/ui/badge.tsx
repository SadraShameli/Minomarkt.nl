import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '~/lib/utils';

const badgeVariants = cva(
    'group/badge inline-flex w-fit shrink-0 items-center rounded-pill font-medium text-primary-950 [&>svg]:pointer-events-none [&>svg]:shrink-0',
    {
        variants: {
            variant: {
                default: 'bg-primary-50',
                vegetarian:
                    'bg-system-success-100 [&>svg]:text-system-success-900',
                spicy: 'bg-primary-50 [&>svg]:text-primary-600',
                strong: 'bg-primary-100 font-bold [&>svg]:text-primary-700',
                tint: 'bg-current/14 font-bold text-inherit',
            },
            size: {
                default:
                    'gap-1.5 px-space-9-10 py-2 text-[0.85rem] leading-none [&>svg]:size-3.5',
                sm: 'gap-1 px-2 py-1.25 text-14-12 leading-none [&>svg]:size-3',
                lg: 'h-9 gap-1.5 px-space-14-16 text-15-16 leading-none whitespace-nowrap has-[>svg]:pr-space-12-14 has-[>svg]:pl-space-9-10 [&>svg]:size-size-16-18',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
);

function Badge({
    className,
    variant = 'default',
    size = 'default',
    render,
    ...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
    return useRender({
        defaultTagName: 'span',
        props: mergeProps<'span'>(
            {
                className: cn(badgeVariants({ variant, size }), className),
            },
            props,
        ),
        render,
        state: {
            slot: 'badge',
            variant,
            size,
        },
    });
}

export { Badge, badgeVariants };
