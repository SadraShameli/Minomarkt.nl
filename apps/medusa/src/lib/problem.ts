import { MedusaError } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type ProblemValues,
    ShopProblem,
} from '@minomarkt/shared/shapes/problem';
import { z } from 'zod';

const PREFIX = 'shop:';

const ThrownProblem = z.object({
    code: z.string().startsWith(PREFIX),
    message: z.string(),
});

const LockNotFree = z.object({
    type: z.literal(MedusaError.Types.CONFLICT),
    message: z
        .string()
        .regex(/^(?:Failed to acquire lock for key |Timed-out acquiring lock)/),
});

export function throwProblem<Code extends ProblemCode>(
    code: Code,
    values: ProblemValues<Code>,
): never {
    throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        JSON.stringify(values),
        `${PREFIX}${code}`,
    );
}

function parseValues(message: string): unknown {
    try {
        return JSON.parse(message);
    } catch {
        return null;
    }
}

export function readProblem(error: unknown): ShopProblem | null {
    if (LockNotFree.safeParse(error).success) {
        return { code: ProblemCode.Busy, values: {} };
    }
    const thrown = ThrownProblem.safeParse(error);
    if (!thrown.success) {
        return null;
    }
    const problem = ShopProblem.safeParse({
        code: thrown.data.code.slice(PREFIX.length),
        values: parseValues(thrown.data.message),
    });
    return problem.success ? problem.data : null;
}
