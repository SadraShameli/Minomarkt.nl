import { WorkerMode } from './environment';

export const CONNECTIONS = {
    [WorkerMode.Server]: 20,
    [WorkerMode.Worker]: 10,
} as const satisfies Readonly<Record<WorkerMode, number>>;

const KEPT_OPEN = 2;

export function databasePool(mode: WorkerMode) {
    return { max: CONNECTIONS[mode], min: KEPT_OPEN };
}
