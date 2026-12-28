import { useTranslation } from 'react-i18next';

import { askQuestion } from './ask-question';

export function useAskToLeave(): () => Promise<boolean> {
    const { t } = useTranslation('access');

    return () =>
        askQuestion({
            cancelText: t('leave.stay'),
            confirmText: t('leave.leave'),
            lines: [t('leave.text')],
            title: t('leave.title'),
        });
}
