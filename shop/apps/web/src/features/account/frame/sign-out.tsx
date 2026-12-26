'use client';

import { showMessage } from '~/components/messages';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';

import { endSession, signOut } from './actions';
import { accountAddress, AccountSection } from './sections';

async function leave(): Promise<void> {
    const fault = await answerInTime(endSession);
    if (typeof fault === 'string') {
        showMessage({ kind: 'error', text: fault });
        return;
    }
    window.location.assign(accountAddress(AccountSection.Overview));
}

export function SignOut({ className }: { readonly className?: string }) {
    return (
        <form
            action={signOut}
            className={className}
            onSubmit={(event) => {
                event.preventDefault();
                void leave();
            }}
        >
            <Button
                className="desktop:text-18"
                size="link"
                type="submit"
                variant="link"
            >
                <span className="link-line">Uitloggen</span>
            </Button>
        </form>
    );
}

export function SignOutOnPhone() {
    return (
        <Enter
            className="mt-space-20 desktop:hidden"
            effect={EntranceEffect.Rise}
        >
            <SignOut />
        </Enter>
    );
}
