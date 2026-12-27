'use client';

import { dayWithoutYearText } from '@minomarkt/shared/format';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { CartLine } from '@minomarkt/shared/shapes/cart';

import { Icon, IconName } from '~/components/icons';
import { Button } from '~/components/ui/button';
import { refusalText } from '~/features/cart/cart-texts';
import { DishChoices } from '~/features/order';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

const LOST_CHOICE: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.ChoiceOff,
    ProblemCode.ChoiceRequired,
    ProblemCode.ChoiceTooFew,
    ProblemCode.ChoiceTooMany,
]);

const NOT_OFFERED: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.DishGone,
    ProblemCode.DishOff,
]);

function warningKey({ code, values }: ShopProblem): string {
    return 'group' in values ? `${code}:${values.group.id}` : code;
}

function warningText(problem: ShopProblem): string {
    switch (problem.code) {
        case ProblemCode.HasYourAllergen: {
            return 'Bevat je allergenen';
        }
        case ProblemCode.DishOff:
        case ProblemCode.NotEnoughStock: {
            return 'Niet op voorraad';
        }
        default: {
            return refusalText(problem);
        }
    }
}

export function isOffered({ problems }: Pick<CartLine, 'problems'>): boolean {
    return !problems.some(({ code }) => NOT_OFFERED.has(code));
}

function mayChange(line: Pick<CartLine, 'hasChoices' | 'problems'>): boolean {
    return (
        isOffered(line) &&
        (line.hasChoices ||
            line.problems.some(({ code }) => LOST_CHOICE.has(code)))
    );
}

export function Warnings({
    className,
    problems,
}: {
    readonly className?: string;
    readonly problems: readonly ShopProblem[];
}) {
    return problems.map((problem) => (
        <p
            className={cn(
                'mt-2 flex gap-2 text-16-17 leading-[1.3] font-bold text-primary-700',
                className,
            )}
            key={warningKey(problem)}
        >
            <span className="mt-px grid size-size-18-20 flex-none place-items-center rounded-full border-2 border-current [&>svg]:size-3/4">
                <Icon name={IconName.Alert} />
            </span>
            {unbroken(warningText(problem))}
        </p>
    ));
}

export function ChangeButton({
    className,
    name,
    onOpen,
}: {
    readonly className?: string;
    readonly name: string;
    readonly onOpen: (opener: HTMLElement) => void;
}) {
    return (
        <Button
            aria-label={`Wijzigen: ${name}`}
            className={cn(
                'relative mt-2.5 min-h-0 justify-self-start text-[15px] leading-[1.3] after:absolute after:-inset-x-1.5 after:-inset-y-3 desktop:text-[17px] noscript:hidden',
                className,
            )}
            onClick={({ currentTarget }) => {
                onOpen(currentTarget);
            }}
            size="link"
            variant="link"
        >
            <span className="link-line">Wijzigen</span>
        </Button>
    );
}

export function LineChoices({
    line,
    onOpen,
}: {
    readonly line: CartLine;
    readonly onOpen?: (opener: HTMLElement) => void;
}) {
    return (
        <>
            {line.preorder && (
                <p className="mt-2 text-[15px] leading-[1.3] font-bold desktop:text-[17px]">
                    Afhalen op {dayWithoutYearText(line.preorder.day)}
                </p>
            )}
            <DishChoices choices={line.choices} />
            {onOpen && mayChange(line) && (
                <ChangeButton name={line.name} onOpen={onOpen} />
            )}
            <Warnings problems={line.problems} />
        </>
    );
}
