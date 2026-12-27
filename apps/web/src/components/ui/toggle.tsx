'use client';

import { Toggle as TogglePrimitive } from '@base-ui/react/toggle';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '~/lib/utils';

const toggleVariants = cva(
    'group/toggle inline-flex shrink-0 items-center justify-center rounded-pill font-bold whitespace-nowrap transition-[background-color,color] select-none disabled:cursor-default disabled:opacity-45 aria-pressed:bg-primary-950 aria-pressed:text-white large-text:h-auto large-text:whitespace-normal [&_svg]:pointer-events-none [&_svg]:shrink-0',
    {
        variants: {
            variant: {
                default:
                    'bg-primary-100 hover:bg-primary-200 [&>svg]:hidden aria-pressed:[&>svg]:block',
                secondary:
                    'bg-primary-200 hover:bg-primary-300 [&>svg]:hidden aria-pressed:[&>svg]:block',
                ghost: 'hover:bg-primary-300',
            },
            size: {
                default:
                    'h-size-44-48 gap-2 px-3.75 text-[16px] desktop:px-5 desktop:text-[18px] large-text:min-h-size-44-48 [&>svg]:size-size-18-19 [&>svg]:[stroke-width:3.2]',
                sm: 'h-touch gap-2 px-space-16-20 text-16-17 large-text:min-h-touch [&>svg]:size-size-16-18',
                none: '',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
);

function Toggle({
    className,
    variant = 'default',
    size = 'default',
    ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
    return (
        <TogglePrimitive
            data-slot="toggle"
            className={cn(toggleVariants({ variant, size, className }))}
            {...props}
        />
    );
}

export { Toggle, toggleVariants };
