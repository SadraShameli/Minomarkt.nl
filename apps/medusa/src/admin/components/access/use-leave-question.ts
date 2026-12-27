import { useEffect, useEffectEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useBlocker } from 'react-router-dom';

import { askQuestion } from './ask-question';

export function useLeaveQuestion(isTyped: boolean): () => void {
    const isLetGo = useRef(false);
    const { t } = useTranslation('access');
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            isTyped &&
            !isLetGo.current &&
            currentLocation.pathname !== nextLocation.pathname,
    );

    const ask = useEffectEvent(async (): Promise<void> => {
        const mayLeave = await askQuestion({
            cancelText: t('leave.stay'),
            confirmText: t('leave.leave'),
            lines: [t('leave.text')],
            title: t('leave.title'),
        });
        if (mayLeave) {
            blocker.proceed?.();
        } else {
            blocker.reset?.();
        }
    });

    useEffect(() => {
        if (blocker.state === 'blocked') {
            void ask();
        }
    }, [blocker.state]);

    useEffect(() => {
        if (!isTyped) {
            return undefined;
        }
        const keepPage = (event: BeforeUnloadEvent): void => {
            if (!isLetGo.current && !document.documentElement.hidden) {
                event.preventDefault();
            }
        };
        window.addEventListener('beforeunload', keepPage);
        return () => {
            window.removeEventListener('beforeunload', keepPage);
        };
    }, [isTyped]);

    return () => {
        isLetGo.current = true;
    };
}
