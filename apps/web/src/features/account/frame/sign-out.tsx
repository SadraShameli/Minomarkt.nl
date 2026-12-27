'use client';

import { type ReactNode, useState } from 'react';

import { showMessage } from '~/components/messages';
import { Button } from '~/components/ui/button';
import { endSession } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';
import { openAddress } from '~/lib/i18n/open-address';

import { accountAddress, AccountSection } from './sections';

export function SignOut({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const [isBusy, setIsBusy] = useState(false);

    async function leave(): Promise<void> {
        if (isBusy) {
            return;
        }
        setIsBusy(true);
        const fault = await answerInTime(endSession);
        if (typeof fault === 'string') {
            setIsBusy(false);
            showMessage({ kind: 'error', text: fault });
            return;
        }
        openAddress(accountAddress(AccountSection.Overview));
    }

    return (
        <div className={className}>
            <Button
                aria-disabled={isBusy}
                className="desktop:text-16-18"
                onClick={() => void leave()}
                size="link"
                variant="link"
            >
                <span className="link-line">{children}</span>
            </Button>
        </div>
    );
}
