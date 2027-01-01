'use client';

import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { showMessage } from '~/components/messages/messages';
import { Button } from '~/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { Switch } from '~/components/ui/switch';

import type { AskedKind, Choice } from './choice';
import { saveChoice, useConsent } from './consent';
import { KindChoice } from './kind-choice';

const KINDS = Object.values(ConsentKind);
const EVERYTHING: Choice = { marketing: true, statistics: true };

export function ConsentSwitches() {
    const t = useTranslations('consent');
    const { marketing, statistics } = useConsent();
    const [answers, setAnswers] = useState(EVERYTHING);
    const isChosen =
        statistics !== MeasuringChoice.NotChosen &&
        marketing !== MeasuringChoice.NotChosen;
    const choice: Choice = {
        marketing: marketing === MeasuringChoice.Yes,
        statistics: statistics === MeasuringChoice.Yes,
    };

    const save = (next: Choice): void => {
        saveChoice(next);
        showMessage({ kind: 'success', text: t('switchSaved') });
    };

    const saveBoth = (): void => {
        save(answers);
        setAnswers(EVERYTHING);
    };

    return (
        <>
            <div
                className="grid scroll-mt-42.5 grid-cols-1 gap-space-9-10 desktop:scroll-mt-57.5 noscript:hidden"
                data-consent-switches=""
                data-not-typeset=""
            >
                {KINDS.map((kind) => (
                    <KindRow
                        answer={
                            kind === ConsentKind.Functional || answers[kind]
                        }
                        isChosen={isChosen}
                        isOn={kind === ConsentKind.Functional || choice[kind]}
                        key={kind}
                        kind={kind}
                        onAnswer={(asked, answer) =>
                            setAnswers({ ...answers, [asked]: answer })
                        }
                        onSwitch={(asked, isOn) =>
                            save({ ...choice, [asked]: isOn })
                        }
                    />
                ))}
                {!isChosen && (
                    <Button
                        className="justify-self-start"
                        onClick={saveBoth}
                        size="sm"
                        variant="dark"
                    >
                        {t('save')}
                    </Button>
                )}
            </div>
            <p className="not-noscript:hidden">{t('withoutScripts')}</p>
        </>
    );
}

type RowProps = {
    readonly answer: boolean;
    readonly isChosen: boolean;
    readonly isOn: boolean;
    readonly kind: ConsentKind;
    readonly onAnswer: (kind: AskedKind, answer: boolean) => void;
    readonly onSwitch: (kind: AskedKind, isOn: boolean) => void;
};

function KindRow({
    answer,
    isChosen,
    isOn,
    kind,
    onAnswer,
    onSwitch,
}: RowProps) {
    const t = useTranslations('consent');
    const titleId = useId();

    return (
        <div className="rounded-[21px] bg-primary-100 desktop:rounded-[28px]">
            <Collapsible>
                <div className="relative flex min-h-14 items-center gap-2 py-1.5 ps-4 pe-1 desktop:min-h-19 desktop:ps-6.5 desktop:pe-2.75">
                    <span
                        className="flex-1 text-[16px] leading-[1.2] font-extrabold tracking-[-0.01em] desktop:text-[21px]"
                        id={titleId}
                    >
                        {t(`kinds.${kind}.title`)}
                    </span>
                    {kind === ConsentKind.Functional && (
                        <span className="text-[14px] font-medium desktop:text-[16px]">
                            {t('alwaysOn')}
                        </span>
                    )}
                    {kind !== ConsentKind.Functional && isChosen && (
                        <span className="relative z-1 grid h-touch w-size-56-64 flex-none place-items-center">
                            <Switch
                                aria-labelledby={titleId}
                                checked={isOn}
                                onCheckedChange={(isSwitchedOn) =>
                                    onSwitch(kind, isSwitchedOn)
                                }
                                variant="outline"
                            />
                        </span>
                    )}
                    <CollapsibleTrigger
                        aria-labelledby={titleId}
                        className="grid size-touch flex-none place-items-center rounded-full after:absolute after:inset-0 after:rounded-[21px] desktop:after:rounded-[28px] [&>svg]:size-size-20-22 [&>svg]:transition-[rotate] [&>svg]:duration-250 aria-expanded:[&>svg]:rotate-180"
                    >
                        <ChevronDown />
                    </CollapsibleTrigger>
                </div>
                <CollapsibleContent>
                    <div className="px-4 pb-3.5 text-[16px] leading-normal desktop:px-6.5 desktop:pb-4.5">
                        <p>{t(`kinds.${kind}.text`)}</p>
                    </div>
                </CollapsibleContent>
                {kind !== ConsentKind.Functional && !isChosen && (
                    <div className="px-4 pb-4 desktop:px-6.5 desktop:pb-5">
                        <KindChoice
                            answer={answer}
                            labelledBy={titleId}
                            onAnswer={(given) => onAnswer(kind, given)}
                        />
                    </div>
                )}
            </Collapsible>
        </div>
    );
}
