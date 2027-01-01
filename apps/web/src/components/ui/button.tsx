import { Button as ButtonPrimitive } from '@base-ui/react/button';
import type { VariantProps } from 'class-variance-authority';

import { cn } from '~/lib/utils';

import { buttonVariants, restingLook, waitingLook } from './button-look';
import { ButtonWaiting } from './button-waiting';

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
                isWaiting && waitingLook,
                !isWaiting && isOn(isOff) && restingLook,
                buttonVariants({ variant, size, className }),
            )}
            {...props}
        >
            {children}
            {isWaiting && <ButtonWaiting />}
        </ButtonPrimitive>
    );
}

export { Button };
export { buttonVariants } from './button-look';
