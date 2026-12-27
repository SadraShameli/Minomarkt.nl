'use client';

import { Menu as MenuPrimitive } from '@base-ui/react/menu';
import { CheckIcon } from 'lucide-react';

import { cn } from '~/lib/utils';

function DropdownMenu(props: MenuPrimitive.Root.Props) {
    return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />;
}

function DropdownMenuTrigger(props: MenuPrimitive.Trigger.Props) {
    return (
        <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
    );
}

function DropdownMenuContent({
    align = 'start',
    className,
    side = 'bottom',
    sideOffset = 8,
    ...props
}: MenuPrimitive.Popup.Props &
    Pick<MenuPrimitive.Positioner.Props, 'align' | 'side' | 'sideOffset'>) {
    return (
        <MenuPrimitive.Portal>
            <MenuPrimitive.Positioner
                align={align}
                className="isolate z-50"
                side={side}
                sideOffset={sideOffset}
            >
                <MenuPrimitive.Popup
                    data-slot="dropdown-menu-content"
                    className={cn(
                        'max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto overscroll-contain rounded-corner-24-28 bg-white p-space-9-10 text-16-17 font-medium text-primary-950 shadow-popover transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0',
                        className,
                    )}
                    {...props}
                />
            </MenuPrimitive.Positioner>
        </MenuPrimitive.Portal>
    );
}

function DropdownMenuRadioGroup(props: MenuPrimitive.RadioGroup.Props) {
    return (
        <MenuPrimitive.RadioGroup
            data-slot="dropdown-menu-radio-group"
            {...props}
        />
    );
}

function DropdownMenuRadioItem({
    children,
    className,
    ...props
}: MenuPrimitive.RadioItem.Props) {
    return (
        <MenuPrimitive.RadioItem
            data-slot="dropdown-menu-radio-item"
            className={cn(
                'flex min-h-size-44-48 cursor-pointer items-center gap-2 rounded-corner-14-16 px-space-12-14 py-2 outline-none select-none not-first:mt-0.5 data-highlighted:bg-primary-100 data-checked:font-extrabold [&_svg]:size-size-20-22',
                className,
            )}
            {...props}
        >
            {children}
            <MenuPrimitive.RadioItemIndicator className="ms-auto">
                <CheckIcon />
            </MenuPrimitive.RadioItemIndicator>
        </MenuPrimitive.RadioItem>
    );
}

export {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
};
