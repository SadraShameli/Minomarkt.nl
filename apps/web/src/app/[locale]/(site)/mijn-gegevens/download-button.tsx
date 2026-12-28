'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';

import { NoticeActions } from '~/components/page/notice-sign';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';
import type { Translator } from '~/lib/i18n/translator';
import { OwnDataKind } from '~/lib/own-data-kind';

import { downloadOwnData } from './actions';

const ENDINGS: Readonly<Record<OwnDataKind, string>> = {
    [OwnDataKind.ForMachines]: 'json',
    [OwnDataKind.Readable]: 'html',
};

function problemText({ code }: Refusal, t: Translator<'pages'>): string | null {
    if (code === ProblemCode.LinkExpired || code === ProblemCode.LinkUsed) {
        return t('ownData.deadLink');
    }
    if (code === ProblemCode.LinkUnknown) {
        return t('ownData.wrongLink');
    }
    return code === ProblemCode.TooManyAttempts ? t('link.tooMany') : null;
}

function saveFile(content: string, kind: OwnDataKind, name: string): void {
    const address = URL.createObjectURL(
        new Blob([content], { type: `${kind};charset=utf-8` }),
    );
    const link = document.createElement('a');
    link.href = address;
    link.download = `${name}.${ENDINGS[kind]}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

export function DownloadButton({ code }: { readonly code: string }) {
    const faults = useTranslations('faults');
    const t = useTranslations('pages');
    const [fault, setFault] = useState<string | null>(null);
    const [asked, setAsked] = useState<OwnDataKind>(OwnDataKind.Readable);
    const [isBusy, startDownload] = useTransition();

    function download(kind: OwnDataKind): void {
        setAsked(kind);
        startDownload(async () => {
            const answer = await answerInTime(() =>
                downloadOwnData(code, kind),
            );
            if (typeof answer === 'string') {
                setFault(answer);
            } else if (isProblem(answer)) {
                setFault(problemText(answer, t) ?? faults('general'));
            } else {
                setFault(null);
                saveFile(answer.content, kind, t('ownData.fileName'));
            }
        });
    }

    return (
        <NoticeActions>
            {fault !== null && (
                <p className="w-full text-primary-700" role="alert">
                    {fault}
                </p>
            )}
            {[OwnDataKind.Readable, OwnDataKind.ForMachines].map((kind) => (
                <Button
                    aria-busy={isBusy && asked === kind}
                    disabled={isBusy}
                    key={kind}
                    onClick={() => download(kind)}
                    type="button"
                    variant={
                        kind === OwnDataKind.Readable ? 'dark' : 'secondary'
                    }
                >
                    {t(
                        kind === OwnDataKind.Readable
                            ? 'ownData.readable'
                            : 'ownData.machine',
                    )}
                </Button>
            ))}
        </NoticeActions>
    );
}
