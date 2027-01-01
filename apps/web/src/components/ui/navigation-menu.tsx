'use client';

import { NavigationMenu as NavigationMenuPrimitive } from '@base-ui/react/navigation-menu';
import { ChevronDownIcon } from 'lucide-react';
import * as React from 'react';

import {
    navigationMenuLinkLook,
    navigationMenuTriggerLook,
} from '~/components/ui/navigation-menu-look';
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
                        className="relative h-(--popup-height) w-(--popup-width) overflow-clip rounded-(--popup-corner) bg-primary-200 text-primary-950 transition-[clip-path,height,width] duration-550 ease-soft outline-none [--popup-corner:28px] [clip-path:inset(0_round_var(--popup-corner))] data-ending-style:[clip-path:inset(0_0_100%_round_var(--popup-corner))] data-starting-style:[clip-path:inset(0_0_100%_round_var(--popup-corner))] desktop:[--popup-corner:44px]"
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

function NavigationMenuTrigger({
    className,
    children,
    hasArrow = true,
    ...props
}: NavigationMenuPrimitive.Trigger.Props & { hasArrow?: boolean }) {
    return (
        <NavigationMenuPrimitive.Trigger
            data-slot="navigation-menu-trigger"
            className={cn(hasArrow && navigationMenuTriggerLook, className)}
            {...props}
        >
            {children}
            {hasArrow && <ChevronDownIcon />}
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
                'group/navigation-menu-content px-12 py-11 transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0',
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
            className={cn(navigationMenuLinkLook, className)}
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
};
