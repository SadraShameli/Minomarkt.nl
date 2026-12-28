import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '~/lib/utils';

import { ButtonWaiting } from './button-waiting';

const WAITING =
    'relative cursor-default disabled:opacity-100! [-webkit-text-fill-color:transparent] [&_*]:bg-none! [&_svg]:opacity-0';

const RESTING = 'cursor-default opacity-45';

const buttonVariants = cva(
    "group/button inline-flex shrink-0 items-center justify-center rounded-pill font-bold whitespace-nowrap transition-[background-color,color] select-none disabled:cursor-default disabled:opacity-45 large-text:h-auto large-text:shrink large-text:py-1.5 large-text:text-center large-text:leading-[1.15] large-text:whitespace-normal [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[0.95em]",
    {
        variants: {
            variant: {
                default: 'bg-primary-700 text-white hover:bg-primary-800',
                dark: 'bg-primary-950 text-white hover:bg-primary-900',
                secondary:
                    'bg-primary-200 text-primary-950 hover:bg-primary-300',
                outline: 'bg-white text-primary-950 hover:bg-primary-100',
                ghost: 'hover:bg-primary-100 aria-expanded:bg-primary-950 aria-expanded:text-white',
                destructive: 'text-primary-950',
                soft: 'bg-primary-100 text-primary-950 hover:bg-primary-200',
                plain: 'rounded-corner-10-12 whitespace-normal large-text:py-0',
                step: 'bg-primary-950 text-white hover:bg-primary-700 in-data-[tone=dark]:bg-white in-data-[tone=dark]:text-primary-950 in-data-[tone=dark]:hover:bg-primary-200 aria-disabled:bg-primary-100 aria-disabled:text-primary-950 aria-disabled:opacity-100 in-data-[tone=dark]:aria-disabled:bg-primary-950 in-data-[tone=dark]:aria-disabled:text-white [&_svg]:transition-[translate] [&_svg]:duration-350 [&_svg]:ease-soft motion-safe:hover:not-aria-disabled:[&_svg]:translate-x-[calc(4px*var(--forward))] motion-safe:first:hover:not-aria-disabled:[&_svg]:translate-x-[calc(-4px*var(--forward))]',
                link: 'justify-start rounded-sm whitespace-normal [&>svg]:transition-[translate] [&>svg]:duration-450 [&>svg]:ease-soft motion-safe:hover:[&>svg]:translate-x-[calc(var(--arrow-shift,0.25em)*var(--forward))]',
            },
            size: {
                default:
                    'h-size-52-60 gap-space-9-10 px-space-25-30 text-17-19 large-text:min-h-size-52-60',
                bar: 'h-touch gap-1.25 px-space-20-24 text-16-17 desktop:h-14 desktop:px-7 large-text:min-h-touch',
                nav: 'h-size-44-52 gap-2 px-space-16-20 text-17-19 large-text:min-h-size-44-52',
                sm: 'h-size-44-48 gap-space-9-10 px-space-20-24 text-16-17 large-text:min-h-size-44-48',
                xs: 'h-touch gap-2 px-4 text-[15px] desktop:h-12 desktop:px-5.5 desktop:text-[17px] large-text:min-h-touch',
                icon: "size-size-44-52 [&_svg:not([class*='size-'])]:size-size-20-22",
                'icon-sm':
                    "size-touch desktop:size-13 [&_svg:not([class*='size-'])]:size-size-22-24",
                'icon-xs':
                    "size-touch [&_svg:not([class*='size-'])]:size-size-20-22",
                link: 'min-h-touch gap-[0.5em] text-17-19',
                none: '',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
);

type Flag = ButtonPrimitive.Props['aria-busy'];

function isOn(flag: Flag): boolean {
    return flag === true || flag === 'true';
}

function Button({
    'aria-busy': isBusy,
    'aria-disabled': isOff,
    children,
    className,
    variant = 'default',
    size = 'default',
    ...props
}: Omit<ButtonPrimitive.Props, 'nativeButton'> &
    VariantProps<typeof buttonVariants>) {
    const isWaiting = isOn(isBusy ?? isOff);

    return (
        <ButtonPrimitive
            aria-busy={isBusy}
            aria-disabled={isOff}
            data-slot="button"
            data-size={size}
            data-variant={variant}
            className={cn(
                isWaiting && WAITING,
                !isWaiting && isOn(isOff) && RESTING,
                buttonVariants({ variant, size, className }),
            )}
            {...props}
        >
            {children}
            {isWaiting && <ButtonWaiting />}
        </ButtonPrimitive>
    );
}

export { Button, buttonVariants };
