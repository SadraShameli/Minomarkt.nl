'use client';

import { useTranslations } from 'next-intl';

import { useLeaving } from '~/lib/leaving';
import { onDemand, useLatePart } from '~/lib/on-demand';

const question = onDemand(() => import('./confirm-dialog'));

interface LeaveQuestionProps {
    readonly hasOwnSearch?: boolean;
    readonly isTyped: boolean;
}

export function LeaveQuestion({
    hasOwnSearch = false,
    isTyped,
}: LeaveQuestionProps) {
    const t = useTranslations('faults');
    const loaded = useLatePart(question, isTyped);
    const { isAsked, isLeaving, leave, stay } = useLeaving(
        isTyped && loaded !== null,
        hasOwnSearch,
    );

    return (
        loaded && (
            <loaded.ConfirmDialog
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
