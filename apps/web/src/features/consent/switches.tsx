'use client';

import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';
import { motion } from 'motion/react';
import { useId, useRef, useState } from 'react';

import { Icon, IconName } from '~/components/icons';
import { showMessage } from '~/components/messages/messages';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { enterFoldContent } from '~/components/motion/fold-content';
import { FOLD_PART_MARK } from '~/components/motion/fold-part';
import { hasReducedMotion } from '~/components/motion/reduced';
import { Button } from '~/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { Switch } from '~/components/ui/switch';
import { cn } from '~/lib/utils';

import type { AskedKind, Choice } from './choice';
import { saveChoice, useConsent } from './consent';
import { type Answers, KindChoice } from './kind-choice';
import {
    KIND_EXPLANATIONS,
    KIND_TITLES,
    NOTICE_TEXTS,
    SWITCH_TEXTS,
} from './notice/texts';

const KINDS = Object.values(ConsentKind);
const UNANSWERED: Answers = { marketing: null, statistics: null };
const CRUMB_ANGLES = [-150, -110, -75, -40, -10, 160] as const;
const CRUMB_START = 12;
const CRUMB_TIME = 0.7;
const CRUMB_STEP = 0.018;

function save(choice: Choice): void {
    saveChoice(choice);
    showMessage({ kind: 'success', text: SWITCH_TEXTS.saved });
}

export function ConsentSwitches() {
    const { marketing, statistics } = useConsent();
    const [answers, setAnswers] = useState<Answers>(UNANSWERED);
    const [isAsking, setIsAsking] = useState(false);
    const isChosen =
        statistics !== MeasuringChoice.NotChosen &&
        marketing !== MeasuringChoice.NotChosen;
    const choice: Choice = {
        marketing: marketing === MeasuringChoice.Yes,
        statistics: statistics === MeasuringChoice.Yes,
    };

    const saveBoth = (): void => {
        if (answers.marketing === null || answers.statistics === null) {
            setIsAsking(true);
            return;
        }
        save({
            marketing: answers.marketing,
            statistics: answers.statistics,
        });
        setAnswers(UNANSWERED);
        setIsAsking(false);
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
                            kind === ConsentKind.Functional
                                ? null
                                : answers[kind]
                        }
                        isAsking={isAsking}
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
                        {NOTICE_TEXTS.save}
                    </Button>
                )}
            </div>
            <p className="not-noscript:hidden">{SWITCH_TEXTS.withoutScripts}</p>
        </>
    );
}

type RowProps = {
    readonly answer: boolean | null;
    readonly isAsking: boolean;
    readonly isChosen: boolean;
    readonly isOn: boolean;
    readonly kind: ConsentKind;
    readonly onAnswer: (kind: AskedKind, answer: boolean) => void;
    readonly onSwitch: (kind: AskedKind, isOn: boolean) => void;
};

function KindRow({
    answer,
    isAsking,
    isChosen,
    isOn,
    kind,
    onAnswer,
    onSwitch,
}: RowProps) {
    const titleId = useId();
    const text = useRef<HTMLDivElement>(null);

    return (
        <Enter
            className="rounded-[21px] bg-primary-100 desktop:rounded-[28px]"
            effect={EntranceEffect.Rise}
        >
            <Collapsible
                onOpenChange={(isOpen) => {
                    if (isOpen && text.current) {
                        enterFoldContent(text.current);
                    }
                }}
            >
                <div className="relative flex min-h-14 items-center gap-2 py-1.5 pr-1 pl-4 desktop:min-h-19 desktop:pr-2.75 desktop:pl-6.5">
                    <span
                        className="flex-1 text-[16px] leading-[1.2] font-extrabold tracking-[-0.01em] desktop:text-[21px]"
                        id={titleId}
                    >
                        {KIND_TITLES[kind]}
                    </span>
                    {kind === ConsentKind.Functional && (
                        <span className="text-[14px] font-medium desktop:text-[16px]">
                            {NOTICE_TEXTS.alwaysOn}
                        </span>
                    )}
                    {kind !== ConsentKind.Functional && isChosen && (
                        <SwitchWithCrumbs
                            isOn={isOn}
                            labelledBy={titleId}
                            onSwitch={(isSwitchedOn) =>
                                onSwitch(kind, isSwitchedOn)
                            }
                        />
                    )}
                    <CollapsibleTrigger
                        aria-labelledby={titleId}
                        className="grid size-touch flex-none place-items-center rounded-full after:absolute after:inset-0 after:rounded-[21px] desktop:after:rounded-[28px] [&>svg]:size-size-20-22 [&>svg]:transition-[rotate] [&>svg]:duration-250 aria-expanded:[&>svg]:rotate-180 motion-reduce:[&>svg]:transition-none"
                    >
                        <Icon name={IconName.Chevron} />
                    </CollapsibleTrigger>
                </div>
                <CollapsibleContent>
                    <div
                        className="px-4 pb-3.5 text-[16px] leading-normal desktop:px-6.5 desktop:pb-4.5"
                        ref={text}
                    >
                        <p {...{ [FOLD_PART_MARK]: '' }}>
                            {KIND_EXPLANATIONS[kind]}
                        </p>
                    </div>
                </CollapsibleContent>
                {kind !== ConsentKind.Functional && !isChosen && (
                    <div className="px-4 pb-4 desktop:px-6.5 desktop:pb-5">
                        <KindChoice
                            answer={answer}
                            isMissing={isAsking && answer === null}
                            labelledBy={titleId}
                            onAnswer={(given) => onAnswer(kind, given)}
                        />
                    </div>
                )}
            </Collapsible>
        </Enter>
    );
}

type SwitchProps = {
    readonly isOn: boolean;
    readonly labelledBy: string;
    readonly onSwitch: (isOn: boolean) => void;
};

function SwitchWithCrumbs({ isOn, labelledBy, onSwitch }: SwitchProps) {
    const [throws, setThrows] = useState(0);

    return (
        <span className="relative z-1 grid h-touch w-size-56-64 flex-none place-items-center in-entering:[&_[data-slot=switch-thumb]]:animate-enter-nudge in-entering:[&_[data-slot=switch-thumb]]:[animation-composition:add]">
            <Switch
                aria-labelledby={labelledBy}
                checked={isOn}
                onCheckedChange={(isSwitchedOn) => {
                    if (isSwitchedOn && !hasReducedMotion()) {
                        setThrows(throws + 1);
                    }
                    onSwitch(isSwitchedOn);
                }}
                variant="outline"
            />
            {throws > 0 &&
                CRUMB_ANGLES.map((angle, order) => (
                    <Crumb
                        angle={angle}
                        key={`${throws}-${angle}`}
                        order={order}
                    />
                ))}
        </span>
    );
}

type CrumbProps = {
    readonly angle: number;
    readonly order: number;
};

function Crumb({ angle, order }: CrumbProps) {
    const radius = 26 + (order % 3) * 9;
    const x = Math.cos((angle * Math.PI) / 180) * radius;
    const y = Math.sin((angle * Math.PI) / 180) * radius;

    return (
        <motion.i
            animate={{
                opacity: [1, 1, 0],
                scale: [0.4, 1, 0.8],
                x: [CRUMB_START, CRUMB_START + x, CRUMB_START + x * 1.25],
                y: [0, y, y + 34],
            }}
            aria-hidden
            className={cn(
                'pointer-events-none absolute top-1/2 left-1/2 -m-[3.5px] size-1.75 rounded-[50%_42%_55%_46%]',
                order % 2 === 0 ? 'bg-primary-700' : 'bg-primary-500',
            )}
            initial={{ opacity: 0 }}
            transition={{
                delay: order * CRUMB_STEP,
                duration: CRUMB_TIME,
                ease: ['easeOut', 'easeIn'],
            }}
        />
    );
}
