'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { useState, useTransition } from 'react';

import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';

import { downloadOwnData } from './actions';

const FILE_NAME = 'mijn-gegevens.html';
const FILE_TYPE = 'text/html;charset=utf-8';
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

function saveFile(content: string): void {
    const address = URL.createObjectURL(
        new Blob([content], { type: FILE_TYPE }),
    );
    const link = document.createElement('a');
    link.href = address;
    link.download = FILE_NAME;
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

export function DownloadButton({ code }: { readonly code: string }) {
    const [text, setText] = useState<string | null>(null);
    const [isWrong, setIsWrong] = useState(false);
    const [isBusy, startDownload] = useTransition();

    function download(): void {
        startDownload(async () => {
            const answer = await answerInTime(() => downloadOwnData(code));
            const isFault = typeof answer === 'string' || isProblem(answer);
            setIsWrong(isFault);
            if (typeof answer === 'string') {
                setText(answer);
            } else if (isProblem(answer)) {
                setText(textOf(answer));
            } else {
                saveFile(answer.content);
                setText('Gelukt. Het bestand staat bij je downloads.');
            }
        });
    }

    return (
        <div className="flex flex-col items-start gap-space-24">
            <Button
                disabled={isBusy}
                onClick={download}
                type="button"
                variant="dark"
            >
                {isBusy ? 'Even geduld' : 'Gegevens downloaden'}
            </Button>
            <p
                className={isWrong ? 'text-primary-700' : undefined}
                role={isWrong ? 'alert' : 'status'}
            >
                {text}
            </p>
        </div>
    );
}
