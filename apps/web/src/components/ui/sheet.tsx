'use client';

import { Dialog as SheetPrimitive } from '@base-ui/react/dialog';
import * as React from 'react';

import { Icon, IconName } from '~/components/icons';
import {
    windowBodyStyle,
    windowCloseVariants,
    windowOverlayStyle,
} from '~/components/ui/dialog';
import { useWindowRoot } from '~/lib/use-window-root';
import { cn } from '~/lib/utils';

function Sheet(props: SheetPrimitive.Root.Props) {
    const root = useWindowRoot(props);

    return <SheetPrimitive.Root {...props} {...root} />;
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
    return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
    return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
    return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
    return (
        <SheetPrimitive.Backdrop
            data-slot="sheet-overlay"
            className={cn(windowOverlayStyle, className)}
            {...props}
        />
    );
}

function SheetContent({
    className,
    children,
    hasOverlay = true,
    side = 'right',
    showCloseButton = true,
    ...props
}: SheetPrimitive.Popup.Props & {
    hasOverlay?: boolean;
    side?: 'top' | 'right' | 'bottom' | 'left' | 'header';
    showCloseButton?: boolean;
}) {
    return (
        <SheetPortal>
            {hasOverlay && <SheetOverlay />}
            <SheetPrimitive.Popup
                data-slot="sheet-content"
                data-side={side}
                className={cn(
                    'fixed z-50 flex flex-col overflow-clip bg-popover text-popover-foreground transition-[clip-path,opacity,translate] duration-500 ease-soft outline-none [--sheet-corner:32px] [--sheet-pad:20px] data-ending-style:duration-250 data-ending-style:ease-in motion-reduce:transition-none desktop:[--sheet-corner:44px] desktop:[--sheet-pad:36px] [&>form]:flex [&>form]:min-h-0 [&>form]:flex-auto [&>form]:flex-col',
                    'data-[side=left]:left-2.5 data-[side=left]:data-ending-style:-translate-x-15 data-[side=left]:data-starting-style:-translate-x-15 data-[side=right]:right-2.5 data-[side=right]:data-ending-style:translate-x-15 data-[side=right]:data-starting-style:translate-x-15 desktop:data-[side=left]:left-6 desktop:data-[side=right]:right-6',
                    'data-[side=left]:inset-y-2.5 data-[side=left]:w-[calc(100%-20px)] data-[side=left]:rounded-(--sheet-corner) data-[side=left]:data-ending-style:opacity-0 data-[side=left]:data-starting-style:opacity-0 desktop:data-[side=left]:inset-y-6 desktop:data-[side=left]:w-[min(620px,calc(100%-48px))]',
                    'data-[side=right]:inset-y-2.5 data-[side=right]:w-[calc(100%-20px)] data-[side=right]:rounded-(--sheet-corner) data-[side=right]:data-ending-style:opacity-0 data-[side=right]:data-starting-style:opacity-0 desktop:data-[side=right]:inset-y-6 desktop:data-[side=right]:w-[min(620px,calc(100%-48px))]',
                    'data-[side=top]:inset-0 data-[side=top]:m-auto data-[side=top]:h-fit data-[side=top]:max-h-[calc(100dvh-24px)] data-[side=top]:w-[calc(100%-24px)] data-[side=top]:max-w-[1120px] data-[side=top]:rounded-(--sheet-corner) data-[side=top]:bg-primary-200 data-[side=top]:[clip-path:inset(0_round_var(--sheet-corner))] data-[side=top]:data-ending-style:-translate-y-5 data-[side=top]:data-ending-style:opacity-0 data-[side=top]:data-ending-style:[clip-path:inset(0_0_100%_round_var(--sheet-corner))] data-[side=top]:data-starting-style:-translate-y-5 data-[side=top]:data-starting-style:opacity-0 data-[side=top]:data-starting-style:[clip-path:inset(0_0_100%_round_var(--sheet-corner))] desktop:data-[side=top]:max-h-[calc(100dvh-48px)] desktop:data-[side=top]:w-[calc(100%-48px)]',
                    'data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:mx-auto data-[side=bottom]:max-h-[calc(100dvh-var(--spacing-below-73-82))] data-[side=bottom]:max-w-[560px] data-[side=bottom]:rounded-t-corner-28-32 data-[side=bottom]:data-ending-style:translate-y-full data-[side=bottom]:data-starting-style:translate-y-full',
                    'data-[side=header]:inset-x-3 data-[side=header]:top-[74px] data-[side=header]:block data-[side=header]:rounded-(--sheet-corner) data-[side=header]:bg-primary-200 data-[side=header]:duration-550 data-[side=header]:ease-soft data-[side=header]:[--sheet-corner:28px] data-[side=header]:[clip-path:inset(0_round_var(--sheet-corner))] data-[side=header]:data-ending-style:[clip-path:inset(0_0_100%_round_var(--sheet-corner))] data-[side=header]:data-starting-style:[clip-path:inset(0_0_100%_round_var(--sheet-corner))] supports-[top:anchor(bottom)]:data-[side=header]:top-[calc(anchor(--header-bar_bottom,66px)+8px)] desktop:data-[side=header]:inset-x-[max(16px,calc((100vw-1400px)/2))] desktop:data-[side=header]:top-[104px] desktop:data-[side=header]:[--sheet-corner:44px] desktop:supports-[top:anchor(bottom)]:data-[side=header]:top-[calc(anchor(--header-bar_bottom,92px)+12px)]',
                    className,
                )}
                {...props}
            >
                {children}
                {showCloseButton && (
                    <SheetPrimitive.Close
                        data-slot="sheet-close"
                        aria-label="Sluiten"
                        className={cn(
                            windowCloseVariants(),
                            'top-3.5 right-3 desktop:top-[26px] desktop:right-7',
                        )}
                    >
                        <Icon name={IconName.Close} />
                    </SheetPrimitive.Close>
                )}
            </SheetPrimitive.Popup>
        </SheetPortal>
    );
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="sheet-header"
            className={cn(
                'flex min-h-[62px] flex-none flex-col justify-center gap-1 pt-3.5 pr-16 pb-1 pl-(--sheet-pad) desktop:min-h-[84px] desktop:pt-[26px] desktop:pr-24 desktop:pb-1.5',
                className,
            )}
            {...props}
        />
    );
}

function SheetBody({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="sheet-body"
            className={cn(
                windowBodyStyle,
                'px-(--sheet-pad) pb-space-23-28',
                className,
            )}
            {...props}
        />
    );
}

function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="sheet-footer"
            className={cn(
                'mt-auto flex flex-none items-center gap-space-11-12 border-t-2 border-primary-100 px-3 pt-[9px] pb-[max(12px,calc(env(safe-area-inset-bottom)-9px))] desktop:px-7 desktop:py-4 large-text:flex-col large-text:items-stretch large-text:gap-0',
                className,
            )}
            {...props}
        />
    );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
    return (
        <SheetPrimitive.Title
            data-slot="sheet-title"
            className={cn(
                'text-[29px] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance desktop:text-[44px]',
                className,
            )}
            {...props}
        />
    );
}

function SheetDescription({
    className,
    ...props
}: SheetPrimitive.Description.Props) {
    return (
        <SheetPrimitive.Description
            data-slot="sheet-description"
            className={cn('text-16-18 text-pretty', className)}
            {...props}
        />
    );
}

export {
    Sheet,
    SheetTrigger,
    SheetClose,
    SheetContent,
    SheetHeader,
    SheetBody,
    SheetFooter,
    SheetTitle,
    SheetDescription,
};
