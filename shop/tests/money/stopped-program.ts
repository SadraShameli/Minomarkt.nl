import { MEDUSA_FOLDER } from '../integration/places.ts';
import { openScope } from '../../apps/medusa/tests/open-scope.ts';
import { changeOrder } from '../../apps/medusa/src/workflows/orders/change-order.ts';
import { StoppedProgram } from './stop-at.ts';

const { after, before, input, settings } = StoppedProgram.parse(
    await Bun.stdin.json(),
);
const { scope } = await openScope(MEDUSA_FOLDER, settings);

let left = after?.times ?? 0;

function watch(name: string, call: string, work: () => void): void {
    const service = scope.resolve<Record<string, unknown>>(name);
    const real = service[call];
    if (typeof real !== 'function') {
        throw new Error(`Module ${name} has no function ${call}.`);
    }
    service[call] = (...given: unknown[]) => {
        work();
        return Reflect.apply(real, service, given);
    };
}

watch(before.service, before.call, () => {
    if (left === 0) {
        process.kill(process.pid, 'SIGKILL');
    }
});
if (after) {
    watch(after.service, after.call, () => {
        left = Math.max(0, left - 1);
    });
}

await changeOrder(scope, input);
process.exit(0);
