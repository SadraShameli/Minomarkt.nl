'use client';

import { Combobox as ComboboxPrimitive } from '@base-ui/react';

import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
} from '~/components/ui/input-group';
import { cn } from '~/lib/utils';

const optionListLook =
    'z-50 max-h-[min(352px,var(--available-height))] w-(--anchor-width) overflow-y-auto overscroll-contain rounded-corner-24-28 bg-white p-space-9-10 text-16-17 font-medium text-primary-950 shadow-popover transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0';

const optionLook =
    'flex min-h-size-44-48 cursor-pointer items-center gap-2 rounded-corner-14-16 px-space-12-14 py-2 outline-none transition-[background-color] select-none not-first:mt-0.5 data-highlighted:bg-primary-100 data-selected:bg-primary-950 data-selected:text-white data-selected:data-highlighted:bg-primary-950 data-disabled:cursor-default data-disabled:not-data-selected:text-primary-400';

const Combobox = ComboboxPrimitive.Root;

function ComboboxInput({
    className,
    children,
    disabled = false,
    ...props
}: Omit<ComboboxPrimitive.Input.Props, 'className'> & { className?: string }) {
    return (
        <ComboboxPrimitive.InputGroup
            render={<InputGroup className={className} />}
        >
            <ComboboxPrimitive.Input
                render={<InputGroupInput disabled={disabled} />}
                {...props}
            />
            <InputGroupAddon align="inline-end" />
            {children}
        </ComboboxPrimitive.InputGroup>
    );
}

function ComboboxContent({
    className,
    side = 'bottom',
    sideOffset = 8,
    align = 'start',
    alignOffset = 0,
    anchor,
    ...props
}: ComboboxPrimitive.Popup.Props &
    Pick<
        ComboboxPrimitive.Positioner.Props,
        'side' | 'align' | 'sideOffset' | 'alignOffset' | 'anchor'
    >) {
    return (
        <ComboboxPrimitive.Portal>
            <ComboboxPrimitive.Positioner
                side={side}
                sideOffset={sideOffset}
                align={align}
                alignOffset={alignOffset}
                anchor={anchor}
                className="isolate z-50"
            >
                <ComboboxPrimitive.Popup
                    data-slot="combobox-content"
                    className={cn(
                        'group/combobox-content',
                        optionListLook,
                        '*:data-[slot=input-group]:mb-2',
                        className,
                    )}
                    {...props}
                />
            </ComboboxPrimitive.Positioner>
        </ComboboxPrimitive.Portal>
    );
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
    return (
        <ComboboxPrimitive.List
            data-slot="combobox-list"
            className={className}
            {...props}
        />
    );
}

function ComboboxItem({
    className,
    children,
    ...props
}: ComboboxPrimitive.Item.Props) {
    return (
        <ComboboxPrimitive.Item
            data-slot="combobox-item"
            className={cn(optionLook, className)}
            {...props}
        >
            {children}
        </ComboboxPrimitive.Item>
    );
}

function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props) {
    return (
        <ComboboxPrimitive.Group
            data-slot="combobox-group"
            className={cn('not-first:mt-0.5', className)}
            {...props}
        />
    );
}

function ComboboxLabel({
    className,
    ...props
}: ComboboxPrimitive.GroupLabel.Props) {
    return (
        <ComboboxPrimitive.GroupLabel
            data-slot="combobox-label"
            className={cn(
                'px-space-12-14 py-2 text-15-16 font-bold',
                className,
            )}
            {...props}
        />
    );
}

function ComboboxCollection({ ...props }: ComboboxPrimitive.Collection.Props) {
    return (
        <ComboboxPrimitive.Collection
            data-slot="combobox-collection"
            {...props}
        />
    );
}

export {
    Combobox,
    ComboboxInput,
    ComboboxContent,
    ComboboxList,
    ComboboxItem,
    ComboboxGroup,
    ComboboxLabel,
    ComboboxCollection,
};
