import { toast } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { useTranslation } from 'react-i18next';

export type Refuse = (
    problem: ShopProblem | null,
    isUnanswered: boolean,
) => void;

type Values = Readonly<Record<string, string>>;

export function namesOf(items: readonly { readonly name: string }[]): string {
    return items.map(({ name }) => name).join(', ');
}

function whoUsesIt(problem: ShopProblem): Values {
    return problem.code === ProblemCode.StillUsed
        ? { names: namesOf(problem.values.by) }
        : {};
}

export function useWarning(
    ownTexts: string | null = null,
    valuesOf: (problem: ShopProblem) => Values = whoUsesIt,
): Refuse {
    const { t } = useTranslation('access');
    return (problem, isUnanswered) => {
        const general = t('problems.general');
        if (problem === null) {
            toast.warning(isUnanswered ? t('problems.no_answer') : general);
            return;
        }
        toast.warning(
            t(
                [
                    ...(ownTexts === null
                        ? []
                        : [`${ownTexts}.${problem.code}`]),
                    `problems.${problem.code}`,
                ],
                { defaultValue: general, ...valuesOf(problem) },
            ),
        );
    };
}
