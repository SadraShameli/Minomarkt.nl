'use client';

import { useTranslations } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';

interface ConfirmDialogProps extends Pick<
    ComponentProps<typeof AlertDialogContent>,
    'finalFocus'
> {
    readonly cancelLabel: string;
    readonly children?: ReactNode;
    readonly confirmLabel: string;
    readonly confirmVariant?: ComponentProps<
        typeof AlertDialogAction
    >['variant'];
    readonly description: ReactNode;
    readonly isBusy?: boolean;
    readonly onCancel?: () => void;
    readonly onClose: () => void;
    readonly onConfirm: () => void;
    readonly open: boolean;
    readonly title: string;
}

export function ConfirmDialog({
    cancelLabel,
    children,
    confirmLabel,
    confirmVariant,
    description,
    finalFocus,
    isBusy = false,
    onCancel,
    onClose,
    onConfirm,
    open,
    title,
}: ConfirmDialogProps) {
    const t = useTranslations('common');

    return (
        <AlertDialog
            onOpenChange={(isOpen) => {
                if (!isOpen && !isBusy) {
                    onClose();
                }
            }}
            open={open}
        >
            <AlertDialogContent finalFocus={finalFocus}>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {children}
                <AlertDialogFooter>
                    <AlertDialogAction
                        aria-disabled={isBusy}
                        onClick={onConfirm}
                        variant={confirmVariant}
                    >
                        {isBusy ? t('wait') : confirmLabel}
                    </AlertDialogAction>
                    {onCancel ? (
                        <AlertDialogAction
                            onClick={onCancel}
                            variant="secondary"
                        >
                            {cancelLabel}
                        </AlertDialogAction>
                    ) : (
                        <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
                    )}
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
