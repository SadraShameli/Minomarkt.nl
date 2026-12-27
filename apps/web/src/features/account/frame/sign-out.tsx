'use client';

import type { ReactNode } from 'react';

import { showMessage } from '~/components/messages';
import { Button } from '~/components/ui/button';
import { endSession } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';
import { openAddress } from '~/lib/i18n/open-address';

import { accountAddress, AccountSection } from './sections';

async function leave(): Promise<void> {
    const fault = await answerInTime(endSession);
    if (typeof fault === 'string') {
        showMessage({ kind: 'error', text: fault });
        return;
    }
    openAddress(accountAddress(AccountSection.Overview));
}

export function SignOut({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    return (
        <div className={className}>
            <Button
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
