'use client';

import {
    Button,
    toast,
    useDocumentInfo,
    usePayloadAPI,
} from '@payloadcms/ui';
import { useState } from 'react';
import * as z from 'zod';

const Found = z.object({
    docs: z.array(z.object({ createdAt: z.string(), url: z.string() })),
});

const FAILED =
    'De vorige foto terugzetten is niet gelukt. Laad de pagina opnieuw en probeer het nog eens.';

const DAY = new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/Amsterdam',
});

function LastEarlierPhoto({ id }: { readonly id: number | string }) {
    const [isBusy, setIsBusy] = useState(false);
    const [{ data }] = usePayloadAPI('/api/earlier-photos', {
        initialParams: {
            depth: 0,
            limit: 1,
            sort: '-createdAt',
            where: { photoId: { equals: id } },
        },
    });
    const earlier = Found.safeParse(data).data?.docs[0];
    if (earlier === undefined) {
        return null;
    }
    const putBack = async () => {
        setIsBusy(true);
        try {
            const answer = await fetch(`/api/media/${id}/put-earlier-back`, {
                method: 'POST',
            });
            if (!answer.ok) {
                throw new Error(`Payload answered ${answer.status}.`);
            }
            window.location.reload();
        } catch {
            toast.error(FAILED);
            setIsBusy(false);
        }
    };
    return (
        <div>
            <p>
                Op {DAY.format(new Date(earlier.createdAt))} is deze foto
                vervangen. We bewaren de vorige 90 dagen.
            </p>
            <img
                alt="De vorige foto"
                src={earlier.url}
                style={{ marginTop: 'calc(var(--base) / 2)' }}
                width="100%"
            />
            <Button
                buttonStyle="secondary"
                disabled={isBusy}
                onClick={() => void putBack()}
            >
                Vorige foto terugzetten
            </Button>
        </div>
    );
}

export function EarlierPhoto() {
    const { id, savedDocumentData } = useDocumentInfo();
    return id === undefined ? null : (
        <LastEarlierPhoto
            id={id}
            key={String(savedDocumentData?.updatedAt)}
        />
    );
}
