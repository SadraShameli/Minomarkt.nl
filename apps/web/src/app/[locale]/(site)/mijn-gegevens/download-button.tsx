'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';

import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';
import type { Translator } from '~/lib/i18n/translator';
import { OwnDataKind } from '~/lib/own-data-kind';

import { downloadOwnData } from './actions';

const ENDINGS: Readonly<Record<OwnDataKind, string>> = {
    [OwnDataKind.ForMachines]: 'json',
    [OwnDataKind.Readable]: 'html',
};

function problemText(
    { code }: Refusal,
    t: Translator<'pages'>,
): string | null {
    switch (code) {
        case ProblemCode.LinkExpired:
        case ProblemCode.LinkUsed: {
            return t('ownData.deadLink');
        }
        case ProblemCode.LinkUnknown: {
            return t('ownData.wrongLink');
        }
        case ProblemCode.TooManyAttempts: {
            return t('link.tooMany');
        }
        default: {
            return null;
        }
    }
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
    const common = useTranslations('common');
    const faults = useTranslations('faults');
    const t = useTranslations('pages');
    const [text, setText] = useState<string | null>(null);
    const [isWrong, setIsWrong] = useState(false);
    const [asked, setAsked] = useState<OwnDataKind>(OwnDataKind.Readable);
    const [isBusy, startDownload] = useTransition();

    function download(kind: OwnDataKind): void {
        setAsked(kind);
        startDownload(async () => {
            const answer = await answerInTime(() =>
                downloadOwnData(code, kind),
            );
            const isFault = typeof answer === 'string' || isProblem(answer);
            setIsWrong(isFault);
            if (typeof answer === 'string') {
                setText(answer);
            } else if (isProblem(answer)) {
                setText(problemText(answer, t) ?? faults('general'));
            } else {
                saveFile(answer.content, kind, t('ownData.fileName'));
                setText(t('ownData.saved'));
            }
        });
    }

    return (
        <div className="flex flex-col items-start gap-space-20-24">
            <div className="flex flex-wrap gap-2">
                {[OwnDataKind.Readable, OwnDataKind.ForMachines].map((kind) => (
                    <Button
                        disabled={isBusy}
                        key={kind}
                        onClick={() => download(kind)}
                        type="button"
                        variant={
                            kind === OwnDataKind.Readable ? 'dark' : 'secondary'
                        }
                    >
                        {isBusy && asked === kind
                            ? common('wait')
                            : t(
                                  kind === OwnDataKind.Readable
                                      ? 'ownData.readable'
                                      : 'ownData.machine',
                              )}
                    </Button>
                ))}
            </div>
            <p
                className={isWrong ? 'text-primary-700' : undefined}
                role={isWrong ? 'alert' : 'status'}
            >
                {text}
            </p>
        </div>
    );
}
