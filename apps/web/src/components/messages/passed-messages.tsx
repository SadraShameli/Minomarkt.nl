import 'server-only';

import { Check, ExclamationMark } from 'lucide-react';
import { cookies } from 'next/headers';

import { BareInfo } from '~/components/icons';
import { PlainLink } from '~/components/page/plain-link';
import { Alert, AlertContent } from '~/components/ui/alert';

import { MESSAGES_COOKIE, readPassed } from './passed-message';

const MARKS = {
    error: <ExclamationMark />,
    info: <BareInfo />,
    success: <Check />,
} as const;

export async function PassedMessages() {
    const store = await cookies();
    const messages = readPassed(store.get(MESSAGES_COOKIE)?.value);

    return (
        messages.length > 0 && (
            <div className="fixed inset-x-4 bottom-above-bar z-39 mx-auto grid max-h-[40svh] w-fit gap-2 overflow-y-auto rounded-[24px] shadow-float not-noscript:hidden">
                {messages.map(({ kind, link, text }) => (
                    <Alert
                        key={text}
                        variant={kind === 'error' ? 'destructive' : 'info'}
                    >
                        {MARKS[kind]}
                        <AlertContent>
                            <p>{text}</p>
                            {link && (
                                <PlainLink
                                    className="self-start"
                                    href={link.address}
                                >
                                    {link.text}
                                </PlainLink>
                            )}
                        </AlertContent>
                    </Alert>
                ))}
            </div>
        )
    );
}
