'use client';

import { NEWSLETTER_FIELD } from '@minomarkt/shared/newsletter-field';
import dynamic from 'next/dynamic';
import {
    type ComponentType,
    useActionState,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';

import { showMissingPart } from '~/components/messages';

import { NEWSLETTER_ANCHOR, NOTHING_SENT, TRAP_FIELD } from './form-names';
import { StartWithoutScripts } from './hidden-parts';
import { NewsletterLine } from './newsletter-line';
import type { NewsletterStart } from './newsletter-sending';
import { submitWithoutScripts } from './send-request';

interface Loaded {
    readonly Sending: ComponentType<{ readonly start: NewsletterStart }>;
    readonly start: NewsletterStart;
}

const SentWithoutScripts = dynamic(
    async () => (await import('./newsletter-sending')).NewsletterSending,
);

export function NewsletterForm() {
    const [earlier, submitAction] = useActionState(
        submitWithoutScripts,
        NOTHING_SENT,
        `#${NEWSLETTER_ANCHOR}`,
    );
    const line = useRef<HTMLFormElement>(null);
    const isLoading = useRef(false);
    const isSent = useRef(false);
    const [email, setEmail] = useState('');
    const [isWaiting, setIsWaiting] = useState(false);
    const [loaded, setLoaded] = useState<Loaded | null>(null);

    function readField(name: string): HTMLInputElement | null {
        const field = line.current?.elements.namedItem(name);
        return field instanceof HTMLInputElement ? field : null;
    }

    function goOn(Sending: Loaded['Sending']): void {
        const field = readField(NEWSLETTER_FIELD.name);
        const start = {
            email: field?.value ?? '',
            hasFocus: field !== null && document.activeElement === field,
            isSent: isSent.current,
            trap: readField(TRAP_FIELD)?.value ?? '',
        };
        flushSync(() => setLoaded({ Sending, start }));
    }

    function load(): void {
        if (isLoading.current) {
            return;
        }
        isLoading.current = true;
        import('./newsletter-sending')
            .then(({ NewsletterSending }) => goOn(NewsletterSending))
            .catch((error: unknown) => {
                reportError(error);
                isLoading.current = false;
                isSent.current = false;
                setIsWaiting(false);
                showMissingPart();
            });
    }

    const followFocus = useEffectEvent(() => {
        const field = readField(NEWSLETTER_FIELD.name);
        if (field !== null && document.activeElement === field) {
            load();
        }
    });
    useEffect(() => followFocus(), []);

    if (earlier.answer !== null) {
        return <SentWithoutScripts />;
    }
    if (loaded !== null) {
        const { Sending, start } = loaded;
        return <Sending start={start} />;
    }

    return (
        <>
            <NewsletterLine
                action={submitAction}
                fieldRef={() => undefined}
                hasFocus={false}
                isSending={isWaiting}
                onChange={setEmail}
                onFocus={load}
                onPointerEnter={load}
                onSubmit={(event) => {
                    event.preventDefault();
                    isSent.current = true;
                    setIsWaiting(true);
                    load();
                }}
                ref={line}
                trap={null}
                value={email}
            />
            <StartWithoutScripts />
        </>
    );
}
