'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import { showMessage } from '~/components/messages';
import { Button } from '~/components/ui/button';
import { endSession } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';
import { openAddress } from '~/lib/i18n/open-address';
import { routes } from '~/lib/routes';

import { usePageOwner } from './page-owner';
import { accountAddress, AccountSection } from './sections';

function emptyTab(): void {
    try {
        window.sessionStorage.clear();
    } catch (error) {
        reportError(error);
    }
}

async function leave(owner: Id | null): Promise<void> {
    const answer = await answerInTime(() => endSession(owner));
    if (typeof answer === 'string') {
        showMessage({ kind: 'error', text: answer });
        return;
    }
    emptyTab();
    openAddress(
        isProblem(answer)
            ? routes.home
            : accountAddress(AccountSection.Overview),
    );
}

export function SignOut({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const owner = usePageOwner();

    return (
        <div className={className}>
            <Button
                className="desktop:text-16-18"
                onClick={() => void leave(owner)}
                size="link"
                variant="link"
            >
                <span className="link-line">{children}</span>
            </Button>
        </div>
    );
}
