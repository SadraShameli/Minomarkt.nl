'use client';

import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps, ElementType } from 'react';

import { buttonVariants } from '~/components/ui/button';
import { Link } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utils';

import { PlainLink } from './plain-link';

export interface ButtonLinkProps
    extends
        Omit<ComponentProps<typeof Link>, 'as'>,
        VariantProps<typeof buttonVariants> {
    readonly as?: ElementType;
}

export function ButtonLink({
    as: Anchor = Link,
    className,
    size = 'default',
    variant = 'default',
    ...props
}: ButtonLinkProps) {
    const Shown = Anchor === 'a' ? PlainLink : Anchor;

    return (
        <Shown
            className={cn(buttonVariants({ size, variant }), className)}
            data-size={size}
            data-slot="button"
            data-variant={variant}
            {...props}
        />
    );
}
