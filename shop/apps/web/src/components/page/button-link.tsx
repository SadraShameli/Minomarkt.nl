'use client';

import type { VariantProps } from 'class-variance-authority';
import Link from 'next/link';
import type { ComponentProps, ElementType } from 'react';

import { buttonVariants } from '~/components/ui/button';
import { cn } from '~/lib/utils';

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
    return (
        <Anchor
            className={cn(buttonVariants({ size, variant }), className)}
            data-size={size}
            data-slot="button"
            data-variant={variant}
            {...props}
        />
    );
}
