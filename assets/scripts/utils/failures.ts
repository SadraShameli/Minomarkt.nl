import type { MinoToastSource } from '~/scripts/types';

import { emit } from './events';

export function forgetFailures(source: MinoToastSource): void {
    emit('mino:toasts:replaced', { messages: [], source });
}
