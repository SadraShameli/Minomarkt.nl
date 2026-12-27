import { Button, Drawer } from '@medusajs/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AskingWindow } from '~/admin/components/access/asking-window';

interface FormDrawerProps {
    readonly children: ReactNode;
    readonly description: string;
    readonly isReady: boolean;
    readonly isRunning: boolean;
    readonly isTyped?: boolean;
    readonly onClose: () => void;
    readonly onSave: () => Promise<void>;
    readonly saveText: string;
    readonly title: string;
}

export function FormDrawer({
    children,
    description,
    isReady,
    isRunning,
    isTyped = false,
    onClose,
    onSave,
    saveText,
    title,
}: FormDrawerProps) {
    const { t } = useTranslation('orders');
    return (
        <AskingWindow
            isTyped={isTyped}
            onOpenChange={(open) => !open && onClose()}
            open
        >
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>{title}</Drawer.Title>
                    <Drawer.Description>{description}</Drawer.Description>
                </Drawer.Header>
                <Drawer.Body className="flex flex-col gap-y-4 overflow-y-auto">
                    {children}
                </Drawer.Body>
                <Drawer.Footer>
                    <Drawer.Close asChild>
                        <Button variant="secondary">{t('refund.back')}</Button>
                    </Drawer.Close>
                    <Button
                        disabled={!isReady}
                        isLoading={isRunning}
                        onClick={() => void onSave()}
                    >
                        {saveText}
                    </Button>
                </Drawer.Footer>
            </Drawer.Content>
        </AskingWindow>
    );
}
