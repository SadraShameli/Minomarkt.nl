import type { MedusaContainer } from '@medusajs/framework/types';
import load from '@medusajs/medusa/loaders/index';

type UnusedApp = Parameters<typeof load>[0]['expressApp'];

export interface OpenedScope {
    readonly close: () => Promise<void>;
    readonly scope: MedusaContainer;
}

let isOpen = false;

export async function openScope(
    folder: string,
    settings: Readonly<Record<string, string>>,
): Promise<OpenedScope> {
    if (isOpen) {
        throw new Error(
            'Medusa keeps one container per program: use one shop per test file.',
        );
    }
    isOpen = true;
    Object.assign(process.env, settings, { MEDUSA_WORKER_MODE: 'server' });
    const startedIn = process.cwd();
    process.chdir(folder);
    const { container, shutdown } = await load({
        directory: folder,
        expressApp: {} as UnusedApp,
        skipLoadingEntryPoints: true,
    });
    return {
        close: async () => {
            await shutdown();
            process.chdir(startedIn);
        },
        scope: container,
    };
}
