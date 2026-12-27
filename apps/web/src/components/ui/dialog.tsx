'use client';

import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { cva } from 'class-variance-authority';
import * as React from 'react';

import { Icon, IconName } from '~/components/icons';
import { useWindowRoot } from '~/lib/use-window-root';
import { cn } from '~/lib/utils';

const windowOverlayStyle =
    'fixed inset-0 isolate z-50 bg-primary-950/62 transition-opacity duration-300 data-ending-style:opacity-0 data-ending-style:duration-200 data-starting-style:opacity-0 motion-reduce:transition-none';

const windowPopupStyle =
    'fixed inset-0 z-50 m-auto flex h-fit w-[calc(100%-20px)] flex-col overflow-clip rounded-[28px] bg-popover text-popover-foreground outline-none transition-[opacity,translate] duration-450 ease-soft [--window-edge:max(10px,env(safe-area-inset-top),env(safe-area-inset-bottom))] [--window-pad:16px] data-ending-style:translate-y-10 data-ending-style:opacity-0 data-ending-style:duration-200 data-ending-style:ease-in data-starting-style:translate-y-10 data-starting-style:opacity-0 motion-reduce:transition-none desktop:w-[calc(100%-48px)] desktop:rounded-corner-38-44 desktop:[--window-edge:24px] desktop:[--window-pad:36px] narrow:[--window-pad:24px]';

const windowBodyStyle =
    'min-h-0 flex-auto overflow-x-hidden overflow-y-auto overscroll-contain before:sticky before:top-0 before:z-1 before:-mb-0.5 before:hidden before:h-0.5 before:bg-primary-100 before:opacity-0 before:animate-out before:fade-out-100 before:fill-mode-both before:[animation-range:0_12px] before:[animation-timeline:scroll()] supports-[animation-timeline:scroll()]:before:block';

const windowCloseVariants = cva(
    'absolute z-3 grid place-items-center rounded-full transition-colors focus-visible:rounded-full',
    {
        variants: {
            tone: {
                light: 'size-size-44-52 bg-primary-950 text-white hover:bg-primary-700 focus-visible:bg-primary-700 [&_svg]:size-size-22-24',
                dark: 'size-size-44-48 bg-white text-primary-950 hover:bg-primary-200 [&_svg]:size-size-20-22',
            },
        },
        defaultVariants: { tone: 'light' },
    },
);

function Dialog(props: DialogPrimitive.Root.Props) {
    const root = useWindowRoot(props);

    return <DialogPrimitive.Root {...props} {...root} />;
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
    return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
    return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
    return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
    className,
    ...props
}: DialogPrimitive.Backdrop.Props) {
    return (
        <DialogPrimitive.Backdrop
            data-slot="dialog-overlay"
            className={cn(windowOverlayStyle, className)}
            {...props}
        />
    );
}

function DialogContent({
    className,
    children,
    showCloseButton = true,
    ...props
}: DialogPrimitive.Popup.Props & {
    showCloseButton?: boolean;
}) {
    return (
        <DialogPortal>
            <DialogOverlay />
            <DialogPrimitive.Popup
                data-slot="dialog-content"
                className={cn(
                    windowPopupStyle,
                    'max-h-[calc(100dvh-2*var(--window-edge))] max-w-[1120px] desktop:max-h-[min(780px,calc(100dvh-2*var(--window-edge)))] [&>form]:flex [&>form]:min-h-0 [&>form]:flex-auto [&>form]:flex-col',
                    className,
                )}
                {...props}
            >
                {children}
                {showCloseButton && (
                    <DialogPrimitive.Close
                        data-slot="dialog-close"
                        aria-label="Sluiten"
                        className={cn(
                            windowCloseVariants(),
                            'top-3.5 right-3.5 desktop:top-7 desktop:right-7',
                        )}
                    >
                        <Icon name={IconName.Close} />
                    </DialogPrimitive.Close>
                )}
            </DialogPrimitive.Popup>
        </DialogPortal>
    );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="dialog-header"
            className={cn(
                'flex min-h-18 flex-none flex-col justify-center gap-2 py-3 pr-[66px] pl-(--window-pad) desktop:min-h-[92px] desktop:pt-(--window-pad) desktop:pr-24 desktop:pb-space-14-16 low:pt-6',
                className,
            )}
            {...props}
        />
    );
}

function DialogBody({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="dialog-body"
            className={cn(
                windowBodyStyle,
                'px-(--window-pad) pb-space-23-28',
                className,
            )}
            {...props}
        />
    );
}

function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="dialog-footer"
            className={cn(
                'flex flex-none items-center gap-1.5 border-t-2 border-primary-100 bg-white px-(--window-pad) pt-[9px] pb-[11px] desktop:gap-space-11-12 desktop:pt-space-14-16 desktop:pb-space-20-24 narrow:gap-2 large-text:flex-wrap',
                className,
            )}
            {...props}
        />
    );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
    return (
        <DialogPrimitive.Title
            data-slot="dialog-title"
            className={cn(
                'text-[clamp(22px,7vw,28px)] leading-none font-extrabold tracking-[-0.03em] text-balance wrap-break-word desktop:text-37-44 desktop:leading-[0.96] narrow:text-30-36',
                className,
            )}
            {...props}
        />
    );
}

function DialogDescription({
    className,
    ...props
}: DialogPrimitive.Description.Props) {
    return (
        <DialogPrimitive.Description
            data-slot="dialog-description"
            className={cn('text-16-18 text-pretty wrap-break-word', className)}
            {...props}
        />
    );
}

export {
    Dialog,
    DialogBody,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
    DialogTrigger,
    windowBodyStyle,
    windowCloseVariants,
    windowOverlayStyle,
    windowPopupStyle,
};
