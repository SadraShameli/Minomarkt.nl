import 'server-only';

import { cookies } from 'next/headers';

import { Icon, IconName } from '~/components/icons';
import { Alert, AlertContent } from '~/components/ui/alert';

import { MESSAGES_COOKIE, readPassed } from './passed-message';

const MARKS = {
    error: IconName.Alert,
    info: IconName.Info,
    success: IconName.Check,
} as const;

export async function PassedMessages() {
    const store = await cookies();
    const messages = readPassed(store.get(MESSAGES_COOKIE)?.value);

    return (
        messages.length > 0 && (
            <div className="fixed inset-x-4 bottom-[calc(116px+env(safe-area-inset-bottom,0px))] z-39 mx-auto grid max-h-[40svh] w-fit gap-2 overflow-y-auto rounded-[24px] shadow-float not-noscript:hidden desktop:bottom-[calc(132px+env(safe-area-inset-bottom,0px))]">
                {messages.map(({ kind, link, text }) => (
                    <Alert
                        key={text}
                        variant={kind === 'error' ? 'destructive' : 'info'}
                    >
                        <Icon name={MARKS[kind]} />
                        <AlertContent>
                            <p>{text}</p>
                            {link && (
                                <a className="self-start" href={link.address}>
                                    {link.text}
                                </a>
                            )}
                        </AlertContent>
                    </Alert>
                ))}
            </div>
        )
    );
}
