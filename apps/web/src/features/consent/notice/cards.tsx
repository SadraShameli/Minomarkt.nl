'use client';

import { ConsentKind } from '@minomarkt/shared/values/people';
import { ArrowLeft, Check, X } from 'lucide-react';
import {
    animate,
    motion,
    MotionConfig,
    type PanInfo,
    useIsPresent,
    useMotionValue,
    useSpring,
} from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';

import { PlainLink } from '~/components/page/plain-link';
import { Button } from '~/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';
import type { AskedKind, Choice } from '~/features/consent/choice';
import { choiceWords } from '~/features/consent/choice-words';
import { type Answers, KindChoice } from '~/features/consent/kind-choice';
import { forwardOf } from '~/lib/i18n/forward';
import type { Translator } from '~/lib/i18n/translator';
import { holdPress } from '~/lib/press-guard';
import { followFinger, isSwiped } from '~/lib/swipe';
import { useIsMobile } from '~/lib/use-mobile';
import { cn } from '~/lib/utils';

import {
    CardDrawing,
    type CardName,
    CARDS,
    LAST,
    Sheet,
    START,
    Steps,
    Words,
} from './card-parts';
import { BEHIND, leanTo, startsSwipe } from './pile';
import { isWindowOpen, usePlace } from './use-place';

const MOUSE = 'mouse';
const FINE_POINTER = '(hover: hover) and (pointer: fine)';
const FADE = { duration: 0.25, ease: 'easeInOut' } as const;
const LEANING = { damping: 40, stiffness: 400 } as const;
const CLICK_MS = 60;
const CHOICE_BUTTON =
    'h-touch px-4 text-[16px] desktop:h-13.5 desktop:text-[18px]';

const EVERYTHING: Choice = { statistics: true, marketing: true };
const NOTHING: Choice = { statistics: false, marketing: false };
const UNANSWERED: Answers = { statistics: null, marketing: null };

type Props = {
    readonly isCookieDrawn: boolean;
    readonly onClose: () => void;
    readonly onSave: (choice: Choice) => void;
    readonly policyAddress: string;
    readonly present: Choice | null;
};

function isAsked(card: CardName | undefined): card is AskedKind {
    return card === ConsentKind.Statistics || card === ConsentKind.Marketing;
}

function titleOf(
    t: Translator<'consent'>,
    card: CardName,
    present: Choice | null,
): string {
    if (card !== START) {
        return t(`kinds.${card}.title`);
    }
    return t(present === null ? 'title' : 'chosenTitle');
}

function explanationOf(
    t: Translator<'consent'>,
    card: CardName,
    present: Choice | null,
): string {
    if (card !== START) {
        return t(`kinds.${card}.text`);
    }
    return present === null
        ? t('explanation')
        : t('chosen', choiceWords(present));
}

function guarded(run: () => void): () => void {
    return () => {
        run();
        holdPress()();
    };
}

export function ConsentNotice({
    isCookieDrawn,
    onClose,
    onSave,
    policyAddress,
    present,
}: Props) {
    const t = useTranslations('consent');
    const forward = forwardOf(useLocale());
    const isManaged = present !== null;
    const id = useId();
    const notice = useRef<HTMLElement>(null);
    const shownPosition = useRef(isManaged ? -1 : 0);
    const isPanned = useRef(false);
    const isPresent = useIsPresent();
    const isSmallScreen = useIsMobile();
    const { isAside, isBesideOrder, isShown } = usePlace(notice, isManaged);
    const [position, setPosition] = useState(0);
    const [answers, setAnswers] = useState<Answers>(present ?? UNANSWERED);
    const hold = useMotionValue(0);
    const leanX = useSpring(0, LEANING);
    const leanY = useSpring(0, LEANING);
    const card = CARDS[position] ?? START;

    const goTo = (goal: number): void => {
        setPosition(Math.min(Math.max(goal, 0), LAST));
    };

    const isAnswered = !isAsked(card) || answers[card] !== null;

    const goOn = (): void => {
        if (isAnswered) {
            goTo(position + 1);
        }
    };

    const save = ({ marketing, statistics }: Answers): void => {
        if (marketing !== null && statistics !== null) {
            onSave({ marketing, statistics });
        }
    };

    const answerWith = (kind: AskedKind, answer: boolean): void => {
        const answered = { ...answers, [kind]: answer };
        setAnswers(answered);
        if (position === LAST) {
            save(answered);
        } else {
            goTo(position + 1);
        }
    };

    const turnCard = (info: PanInfo): void => {
        if (isSwiped(info, notice.current?.offsetWidth ?? 0)) {
            if (info.offset.x * forward > 0) {
                goTo(position - 1);
            } else if (position < LAST) {
                goOn();
            }
        }
    };

    const followPan = (event: PointerEvent, { offset }: PanInfo): void => {
        if (event.pointerType === MOUSE) {
            return;
        }
        isPanned.current ||= startsSwipe(offset);
        if (isPanned.current) {
            hold.set(followFinger(offset.x));
        }
    };

    const endPan = (event: PointerEvent, info: PanInfo): void => {
        if (!isPanned.current) {
            return;
        }
        window.setTimeout(() => {
            isPanned.current = false;
        }, CLICK_MS);
        if (event.type !== 'pointercancel') {
            turnCard(info);
        }
        void animate(hold, 0, FADE);
    };

    const leave = useEffectEvent((event: KeyboardEvent): void => {
        if (
            event.key !== 'Escape' ||
            event.defaultPrevented ||
            !isShown ||
            isAside ||
            isWindowOpen()
        ) {
            return;
        }
        if (position > 0) {
            setAnswers(present ?? UNANSWERED);
            goTo(0);
        } else if (isManaged) {
            onClose();
        }
    });

    useEffect(() => {
        const press = (event: KeyboardEvent): void => leave(event);
        document.addEventListener('keydown', press);
        return () => document.removeEventListener('keydown', press);
    }, []);

    useEffect(() => {
        if (shownPosition.current !== position) {
            shownPosition.current = position;
            notice.current
                ?.querySelector<HTMLElement>(':scope [data-current] h2')
                ?.focus({ preventScroll: true });
        }
    }, [position]);

    useEffect(() => {
        if (!window.matchMedia(FINE_POINTER).matches) {
            return;
        }
        const lean = (event: PointerEvent): void => {
            const box = notice.current?.getBoundingClientRect();
            if (box) {
                const { x, y } = leanTo(event, box);
                leanX.set(x);
                leanY.set(y);
            }
        };
        window.addEventListener('pointermove', lean, { passive: true });
        return () => window.removeEventListener('pointermove', lean);
    }, [leanX, leanY]);

    return (
        <MotionConfig reducedMotion="user">
            <motion.section
                aria-describedby={`${id}-${card}-text`}
                aria-labelledby={`${id}-${card}-title`}
                aria-modal="false"
                className={cn(
                    'fixed end-4 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-55 w-[min(25rem,calc(100vw-32px))] text-[16px] leading-[1.375] desktop:end-6 desktop:w-105 desktop:text-[17px] desktop:leading-[1.4] desktop:max-[1100px]:w-95 desktop:max-[1100px]:text-[16px] print:hidden max-2xl:with-bar:bottom-above-bar short:text-[15px] short:leading-[1.3]',
                    isBesideOrder
                        ? 'min-[1001px]:start-6 min-[1001px]:end-auto max-[1000px]:[:root:has([data-sonner-toast])_&]:invisible'
                        : '[:root:has([data-sonner-toast])_&]:invisible',
                    !isShown && 'invisible',
                )}
                data-consent-notice=""
                data-nosnippet=""
                exit={{ opacity: 0, y: 6 }}
                inert={!isShown || isAside || !isPresent}
                ref={notice}
                role="dialog"
                transition={FADE}
            >
                <div
                    className={cn(
                        'relative [touch-action:pan-y_pinch-zoom] transition-[opacity,visibility] duration-250',
                        isAside && 'invisible opacity-0',
                    )}
                >
                    {BEHIND.toReversed().map((sheet, index) => (
                        <Sheet
                            isShown={isShown}
                            isSmallScreen={isSmallScreen}
                            key={sheet.depth}
                            leanX={leanX}
                            leanY={leanY}
                            order={BEHIND.length - 1 - index}
                            sheet={sheet}
                        />
                    ))}
                    <motion.div
                        animate={{ opacity: isShown ? 1 : 0 }}
                        className="relative"
                        initial={{ opacity: 0 }}
                        onClickCapture={(event) => {
                            if (isPanned.current) {
                                event.preventDefault();
                                event.stopPropagation();
                            }
                        }}
                        onPan={followPan}
                        onPanEnd={endPan}
                        onPointerDownCapture={() => {
                            isPanned.current = false;
                        }}
                        transition={{ duration: 0.26, ease: 'easeOut' }}
                    >
                        <Card
                            className="grid grid-cols-1 gap-0 rounded-[28px] p-5 shadow-card-pile desktop:data-[size=default]:rounded-2xl desktop:data-[size=default]:p-7"
                            variant="tint"
                        >
                            {CARDS.map((name, order) => (
                                <Words
                                    hold={hold}
                                    isCurrent={order === position}
                                    isPassed={order < position}
                                    key={name}
                                    label={`${id}-${name}`}
                                >
                                    <CardHeader className="flex h-13 items-center justify-between gap-space-11-12 desktop:h-17 short:h-6.5 large-text:h-auto large-text:min-h-13">
                                        <CardTitle className="text-[23px] leading-none tracking-[-0.03em] whitespace-nowrap desktop:text-[29px] desktop:max-[1100px]:text-[25px] short:text-[21px] large-text:whitespace-normal">
                                            <h2
                                                className="rounded-[10px] focus-visible:outline-offset-6"
                                                id={`${id}-${name}-title`}
                                                tabIndex={-1}
                                            >
                                                {titleOf(t, name, present)}
                                            </h2>
                                        </CardTitle>
                                        {name === START && isManaged ? (
                                            <Button
                                                aria-label={t('close')}
                                                className="desktop:size-12"
                                                onClick={onClose}
                                                size="icon-sm"
                                                variant="secondary"
                                            >
                                                <X />
                                            </Button>
                                        ) : (
                                            !(
                                                name === START && isCookieDrawn
                                            ) && <CardDrawing name={name} />
                                        )}
                                    </CardHeader>
                                    <CardDescription
                                        className="mt-2 mb-4 desktop:mt-3 desktop:mb-5.5 short:mt-1.5 short:mb-2.75"
                                        id={`${id}-${name}-text`}
                                    >
                                        {explanationOf(t, name, present)}
                                    </CardDescription>
                                    <CardContent className="mt-auto">
                                        {name === START && (
                                            <div className="grid grid-cols-2 gap-2 large-text:grid-cols-1">
                                                <Button
                                                    className={CHOICE_BUTTON}
                                                    onClick={() =>
                                                        onSave(NOTHING)
                                                    }
                                                    variant="dark"
                                                >
                                                    {t('refuse')}
                                                </Button>
                                                <Button
                                                    className={CHOICE_BUTTON}
                                                    onClick={() =>
                                                        onSave(EVERYTHING)
                                                    }
                                                    variant="dark"
                                                >
                                                    {t('accept')}
                                                </Button>
                                            </div>
                                        )}
                                        {name === ConsentKind.Functional && (
                                            <p className="flex h-touch items-center gap-2 text-16-17 font-bold whitespace-nowrap desktop:h-13.5 [&_svg]:size-size-20-22">
                                                <Check />
                                                {t('alwaysOn')}
                                            </p>
                                        )}
                                        {isAsked(name) && (
                                            <KindChoice
                                                answer={answers[name]}
                                                labelledBy={`${id}-${name}-title`}
                                                onAnswer={(answer) => {
                                                    answerWith(name, answer);
                                                }}
                                            />
                                        )}
                                    </CardContent>
                                    <CardFooter className="mt-3 min-h-touch flex-nowrap justify-between gap-space-11-12 text-15-16 font-medium desktop:mt-4 desktop:min-h-12 short:mt-2 large-text:flex-wrap">
                                        {name === START ? (
                                            <>
                                                <Button
                                                    className="text-[15px] desktop:text-[17px]"
                                                    onClick={guarded(goOn)}
                                                    size="link"
                                                    variant="link"
                                                >
                                                    <span className="link-line-always">
                                                        {t('choosePerKind')}
                                                    </span>
                                                </Button>
                                                <PlainLink
                                                    className="inline-flex min-h-touch items-center text-[15px] desktop:text-[17px]"
                                                    href={policyAddress}
                                                >
                                                    <span className="link-line-always">
                                                        {t('policy')}
                                                    </span>
                                                </PlainLink>
                                            </>
                                        ) : (
                                            <>
                                                <Button
                                                    aria-label={t('previous')}
                                                    className="desktop:size-12"
                                                    onClick={guarded(() =>
                                                        goTo(position - 1),
                                                    )}
                                                    size="icon-sm"
                                                    variant="secondary"
                                                >
                                                    <ArrowLeft className="rtl:-scale-x-100" />
                                                </Button>
                                                <Steps step={order} />
                                                {isAnswered && (
                                                    <Button
                                                        className="min-w-size-96-112 px-space-18-22"
                                                        onClick={
                                                            order === LAST
                                                                ? () => {
                                                                      save(
                                                                          answers,
                                                                      );
                                                                  }
                                                                : guarded(goOn)
                                                        }
                                                        size="sm"
                                                        variant="dark"
                                                    >
                                                        {t(
                                                            order === LAST
                                                                ? 'save'
                                                                : 'next',
                                                        )}
                                                    </Button>
                                                )}
                                            </>
                                        )}
                                    </CardFooter>
                                </Words>
                            ))}
                        </Card>
                    </motion.div>
                </div>
            </motion.section>
        </MotionConfig>
    );
}
