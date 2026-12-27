'use client';

import { nameVisitor } from '@minomarkt/observability/browser-reports';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { type ReactNode, useState } from 'react';

import { showMessage } from '~/components/messages';
import { Button } from '~/components/ui/button';
import { endSession } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';
import { openAddress } from '~/lib/i18n/open-address';
import { askBeforeAction } from '~/lib/leaving';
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

export function SignOut({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const owner = usePageOwner();
    const [isBusy, setIsBusy] = useState(false);

    async function leave(): Promise<void> {
        if (isBusy) {
            return;
        }
        setIsBusy(true);
        const answer = await answerInTime(() => endSession(owner));
        if (typeof answer === 'string') {
            setIsBusy(false);
            showMessage({ kind: 'error', text: answer });
            return;
        }
        nameVisitor(null);
        emptyTab();
        openAddress(
            isProblem(answer)
                ? routes.home
                : accountAddress(AccountSection.Overview),
        );
    }

    return (
        <div className={className}>
            <Button
                aria-disabled={isBusy}
                className="desktop:text-16-18"
                onClick={() => askBeforeAction(() => void leave())}
                size="link"
                variant="link"
            >
                <span className="link-line">{children}</span>
            </Button>
        </div>
    );
}
