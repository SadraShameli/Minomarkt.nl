'use client';

import { Select as SelectPrimitive } from '@base-ui/react/select';

import { Icon, IconName } from '~/components/icons';
import { fieldHeight, fieldLook } from '~/components/ui/input';
import { cn } from '~/lib/utils';

const optionListLook =
    'z-50 max-h-[min(352px,var(--available-height))] w-(--anchor-width) overflow-y-auto overscroll-contain rounded-corner-24-28 bg-white p-space-9-10 text-16-17 font-medium text-primary-950 shadow-popover transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0';

const optionLook =
    'flex min-h-size-44-48 cursor-pointer items-center gap-2 rounded-corner-14-16 px-space-12-14 py-2 outline-none transition-[background-color] select-none not-first:mt-0.5 data-highlighted:bg-primary-100 data-selected:bg-primary-950 data-selected:text-white data-selected:data-highlighted:bg-primary-950 data-disabled:cursor-default data-disabled:not-data-selected:text-primary-400';

const Select = SelectPrimitive.Root;

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
    return (
        <SelectPrimitive.Group
            data-slot="select-group"
            className={cn('not-first:mt-0.5', className)}
            {...props}
        />
    );
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
    return (
        <SelectPrimitive.Value
            data-slot="select-value"
            className={cn('min-w-0 flex-1 truncate text-left', className)}
            {...props}
        />
    );
}

function SelectTrigger({
    className,
    children,
    ...props
}: SelectPrimitive.Trigger.Props) {
    return (
        <SelectPrimitive.Trigger
            data-slot="select-trigger"
            className={cn(
                fieldLook,
                fieldHeight,
                'flex cursor-pointer items-center gap-space-9-10 pr-space-16-18 pl-space-16-20 select-none',
                className,
            )}
            {...props}
        >
            {children}
            <SelectPrimitive.Icon className="shrink-0 transition-[rotate] data-popup-open:rotate-180 [&>svg]:size-size-20-22">
                <Icon name={IconName.Chevron} />
            </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
    );
}

function SelectContent({
    className,
    children,
    ...props
}: SelectPrimitive.Popup.Props) {
    return (
        <SelectPrimitive.Portal>
            <SelectPrimitive.Positioner
                align="start"
                alignItemWithTrigger={false}
                className="z-50 outline-none"
                sideOffset={8}
            >
                <SelectPrimitive.Popup
                    data-slot="select-content"
                    className={cn(optionListLook, className)}
                    {...props}
                >
                    <SelectPrimitive.List>{children}</SelectPrimitive.List>
                </SelectPrimitive.Popup>
            </SelectPrimitive.Positioner>
        </SelectPrimitive.Portal>
    );
}

function SelectLabel({
    className,
    ...props
}: SelectPrimitive.GroupLabel.Props) {
    return (
        <SelectPrimitive.GroupLabel
            data-slot="select-label"
            className={cn(
                'px-space-12-14 py-2 text-15-16 font-bold',
                className,
            )}
            {...props}
        />
    );
}

function SelectItem({
    className,
    children,
    ...props
}: SelectPrimitive.Item.Props) {
    return (
        <SelectPrimitive.Item
            data-slot="select-item"
            className={cn(optionLook, className)}
            {...props}
        >
            <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
        </SelectPrimitive.Item>
    );
}

function SelectSeparator({
    className,
    ...props
}: SelectPrimitive.Separator.Props) {
    return (
        <SelectPrimitive.Separator
            data-slot="select-separator"
            className={cn('my-2 h-0.5 bg-primary-200', className)}
            {...props}
        />
    );
}

export {
    optionListLook,
    optionLook,
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
};
