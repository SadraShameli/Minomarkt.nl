import { useContext, useEffect, useRef } from 'react';

import { typedForms, WindowOfForm } from './typed-forms';

export function useLeaveQuestion(isTyped: boolean): () => void {
    const windowId = useContext(WindowOfForm);
    const release = useRef<() => void>(undefined);

    useEffect(() => {
        if (!isTyped) {
            return undefined;
        }
        const letGo = typedForms.hold(windowId);
        release.current = letGo;
        return letGo;
    }, [isTyped, windowId]);

    return () => release.current?.();
}
