import { join } from 'node:path';

import { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import { z } from 'zod';

import { freeLocks } from '../integration/databases.ts';
import { SHOP_FOLDER } from '../integration/places.ts';
import type { MoneyShop } from './shop.ts';

const PROGRAM = join(SHOP_FOLDER, 'tests/money/stopped-program.ts');

const MOST_WORDS = 2000;

const ModuleCall = z.object({ call: z.string(), service: z.string() });

export const StoppedProgram = z.object({
    after: ModuleCall.extend({ times: z.int().positive() }).nullable(),
    before: ModuleCall,
    input: ChangeOrderInput,
    settings: z.record(z.string(), z.string()),
});
export type StoppedProgram = z.infer<typeof StoppedProgram>;

export type StopPoint = Pick<StoppedProgram, 'after' | 'before'>;

export async function stopChangeAt(
    { started: { settings } }: MoneyShop,
    input: ChangeOrderInput,
    point: StopPoint,
): Promise<void> {
    const given: StoppedProgram = {
        ...point,
        input,
        settings: { ...settings },
    };
    const program = Bun.spawn(['bun', '--bun', PROGRAM], {
        cwd: SHOP_FOLDER,
        stderr: 'pipe',
        stdin: new Blob([JSON.stringify(given)]),
        stdout: 'ignore',
    });
    const [said] = await Promise.all([
        new Response(program.stderr).text(),
        program.exited,
    ]);
    await freeLocks(settings['REDIS_URL'] ?? '');
    if (program.signalCode !== 'SIGKILL') {
        throw new Error(
            `The change was not stopped at ${point.before.service}.${point.before.call}. The program said: ${said.slice(-MOST_WORDS)}`,
        );
    }
}
