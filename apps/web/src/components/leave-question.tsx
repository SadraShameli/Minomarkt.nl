'use client';

import { useTranslations } from 'next-intl';

import { useLeaving } from '~/lib/leaving';

import { LateConfirmDialog } from './late-confirm-dialog';

interface LeaveQuestionProps {
    readonly hasOwnSearch?: boolean;
    readonly isTyped: boolean;
}

export function LeaveQuestion({
    hasOwnSearch = false,
    isTyped,
}: LeaveQuestionProps) {
    const t = useTranslations('faults');
    const { isAsked, isLeaving, leave, stay } = useLeaving(
        isTyped,
        hasOwnSearch,
    );

    return (
        (isTyped || isAsked) && (
            <LateConfirmDialog
                cancelLabel={t('stay')}
                confirmLabel={t('leaveAnyway')}
                confirmVariant="dark"
                description={t('typedIsLost')}
                isBusy={isLeaving}
                onClose={stay}
                onConfirm={leave}
                open={isAsked}
                title={t('leaveTitle')}
            />
        )
    );
}
