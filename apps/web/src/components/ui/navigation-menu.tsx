'use client';

import { NavigationMenu as NavigationMenuPrimitive } from '@base-ui/react/navigation-menu';
import { cva } from 'class-variance-authority';
import * as React from 'react';

import { Icon, IconName } from '~/components/icons';
import { cn } from '~/lib/utils';

function NavigationMenu({
    align = 'start',
    anchor,
    className,
    children,
    collisionAvoidance,
    positionMethod,
    sideOffset = 12,
    ...props
}: NavigationMenuPrimitive.Root.Props &
    Pick<
        NavigationMenuPrimitive.Positioner.Props,
        | 'align'
        | 'anchor'
        | 'collisionAvoidance'
        | 'positionMethod'
        | 'sideOffset'
    >) {
    return (
        <NavigationMenuPrimitive.Root
            data-slot="navigation-menu"
            className={cn('relative flex max-w-max items-center', className)}
            {...props}
        >
            {children}
            <NavigationMenuPrimitive.Portal>
                <NavigationMenuPrimitive.Positioner
                    align={align}
                    anchor={anchor}
                    className="isolate z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width)"
                    collisionAvoidance={collisionAvoidance}
                    positionMethod={positionMethod}
                    sideOffset={sideOffset}
                >
                    <NavigationMenuPrimitive.Popup
                        data-slot="navigation-menu-popup"
                        className="relative h-(--popup-height) w-(--popup-width) overflow-clip rounded-(--popup-corner) bg-primary-200 text-primary-950 transition-[clip-path,height,width] duration-550 ease-soft outline-none [--popup-corner:28px] [clip-path:inset(0_round_var(--popup-corner))] data-ending-style:[clip-path:inset(0_0_100%_round_var(--popup-corner))] data-starting-style:[clip-path:inset(0_0_100%_round_var(--popup-corner))] motion-reduce:transition-none desktop:[--popup-corner:44px]"
                        render={<div />}
                    >
                        <NavigationMenuPrimitive.Viewport className="relative size-full overflow-hidden" />
                    </NavigationMenuPrimitive.Popup>
                </NavigationMenuPrimitive.Positioner>
            </NavigationMenuPrimitive.Portal>
        </NavigationMenuPrimitive.Root>
    );
}

function NavigationMenuList({
    className,
    ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuPrimitive.List>) {
    return (
        <NavigationMenuPrimitive.List
            data-slot="navigation-menu-list"
            className={cn('flex items-center gap-1', className)}
            {...props}
        />
    );
}

function NavigationMenuItem({
    ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuPrimitive.Item>) {
    return (
        <NavigationMenuPrimitive.Item
            data-slot="navigation-menu-item"
            {...props}
        />
    );
}

const navigationMenuTriggerStyle = cva(
    'inline-flex h-size-44-52 items-center justify-center gap-2 rounded-pill px-space-16-20 text-17-19 font-bold whitespace-nowrap transition-colors select-none hover:bg-primary-100 focus-visible:rounded-pill focus-visible:-outline-offset-3 data-popup-open:bg-primary-950 data-popup-open:text-white [&>svg]:size-size-14-16 [&>svg]:transition-[rotate] [&>svg]:duration-350 [&>svg]:ease-soft data-popup-open:[&>svg]:rotate-180 motion-reduce:[&>svg]:transition-none',
);

function NavigationMenuTrigger({
    className,
    children,
    hasArrow = true,
    ...props
}: NavigationMenuPrimitive.Trigger.Props & { hasArrow?: boolean }) {
    return (
        <NavigationMenuPrimitive.Trigger
            data-slot="navigation-menu-trigger"
            className={cn(hasArrow && navigationMenuTriggerStyle(), className)}
            {...props}
        >
            {children}
            {hasArrow && <Icon name={IconName.Chevron} />}
        </NavigationMenuPrimitive.Trigger>
    );
}

function NavigationMenuContent({
    className,
    ...props
}: NavigationMenuPrimitive.Content.Props) {
    return (
        <NavigationMenuPrimitive.Content
            data-slot="navigation-menu-content"
            className={cn(
                'group/navigation-menu-content px-12 py-11 transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none',
                className,
            )}
            {...props}
        />
    );
}

function NavigationMenuLink({
    children,
    className,
    ...props
}: NavigationMenuPrimitive.Link.Props) {
    return (
        <NavigationMenuPrimitive.Link
            data-slot="navigation-menu-link"
            className={cn(
                'block rounded-corner-17-20 px-space-12-14 py-2 text-[clamp(21px,calc(4vw-22px),34px)] leading-[1.05] font-extrabold tracking-[-0.02em] transition-opacity group-has-[[data-slot=navigation-menu-link]:hover]/navigation-menu-content:not-hover:opacity-50 focus-visible:rounded-corner-17-20 aria-[current=page]:[&>span]:bg-[length:100%_2px]',
                className,
            )}
            {...props}
        >
            <span className="link-line">{children}</span>
        </NavigationMenuPrimitive.Link>
    );
}

function NavigationMenuAction({
    ...props
}: NavigationMenuPrimitive.Link.Props) {
    return (
        <NavigationMenuPrimitive.Link
            closeOnClick
            data-slot="navigation-menu-action"
            {...props}
        />
    );
}

export {
    NavigationMenu,
    NavigationMenuAction,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    NavigationMenuTrigger,
    navigationMenuTriggerStyle,
};
