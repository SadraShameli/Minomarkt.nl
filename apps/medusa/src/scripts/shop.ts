import type { ExecArgs } from '@medusajs/framework/types';

import { runCommand } from './shop-runner/runner.ts';

export default async function shop({
    args,
    container,
}: ExecArgs): Promise<void> {
    process.stdout.write(`${await runCommand(container, args)}\n`);
}
