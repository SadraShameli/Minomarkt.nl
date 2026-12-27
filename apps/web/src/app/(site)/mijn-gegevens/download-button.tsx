'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { useState, useTransition } from 'react';

import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';

import { downloadOwnData } from './actions';
import { FileKind } from './file-kinds';

const FILES = {
    [FileKind.ForMachines]: {
        label: 'Als gegevensbestand (JSON)',
        type: 'application/json;charset=utf-8',
    },
    [FileKind.Readable]: {
        label: 'Gegevens downloaden',
        type: 'text/html;charset=utf-8',
    },
} as const satisfies Readonly<
    Record<FileKind, { readonly label: string; readonly type: string }>
>;
const ASK_AGAIN = 'Vraag je gegevens opnieuw aan in je account.';

const PROBLEM_TEXTS: Readonly<Partial<Record<ProblemCode, string>>> = {
    [ProblemCode.LinkExpired]: `Deze link werkt niet meer. ${ASK_AGAIN}`,
    [ProblemCode.LinkUnknown]: `Deze link klopt niet. ${ASK_AGAIN}`,
    [ProblemCode.LinkUsed]: `Deze link werkt niet meer. ${ASK_AGAIN}`,
    [ProblemCode.TooManyAttempts]:
        'Je hebt dit te vaak geprobeerd. Wacht even en probeer het dan opnieuw.',
};

function textOf({ code }: Refusal): string {
    return PROBLEM_TEXTS[code] ?? GENERAL_FAULT;
}

function saveFile(content: string, kind: FileKind): void {
    const address = URL.createObjectURL(
        new Blob([content], { type: FILES[kind].type }),
    );
    const link = document.createElement('a');
    link.href = address;
    link.download = `mijn-gegevens.${kind}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

export function DownloadButton({ code }: { readonly code: string }) {
    const [text, setText] = useState<string | null>(null);
    const [isWrong, setIsWrong] = useState(false);
    const [asked, setAsked] = useState<FileKind>(FileKind.Readable);
    const [isBusy, startDownload] = useTransition();

    function download(kind: FileKind): void {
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
                setText(textOf(answer));
            } else {
                saveFile(answer.content, kind);
                setText('Gelukt. Het bestand staat bij je downloads.');
            }
        });
    }

    return (
        <div className="flex flex-col items-start gap-space-20-24">
            <div className="flex flex-wrap gap-2">
                {[FileKind.Readable, FileKind.ForMachines].map((kind) => (
                    <Button
                        disabled={isBusy}
                        key={kind}
                        onClick={() => download(kind)}
                        type="button"
                        variant={
                            kind === FileKind.Readable ? 'dark' : 'secondary'
                        }
                    >
                        {isBusy && asked === kind
                            ? 'Even geduld'
                            : FILES[kind].label}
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
