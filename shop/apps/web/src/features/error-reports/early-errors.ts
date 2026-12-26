import { REPORT_SETTINGS_MARK } from './mark';

const MOST_WAITING = 20;

type Move = (address: string, kind: string) => void;

let moved: Move | null = null;

export async function reportErrors(): Promise<void> {
    const mark = document.querySelector<HTMLMetaElement>(
        `meta[name="${REPORT_SETTINGS_MARK}"]`,
    );
    if (mark === null) {
        return;
    }
    const waiting: unknown[] = [];
    const keep = (error: unknown): void => {
        if (waiting.length < MOST_WAITING) {
            waiting.push(error);
        }
    };
    const keepError = ({ error }: ErrorEvent): void => keep(error);
    const keepRejection = ({ reason }: PromiseRejectionEvent): void =>
        keep(reason);
    window.addEventListener('error', keepError);
    window.addEventListener('unhandledrejection', keepRejection);
    try {
        const { startInBrowser } = await import('./start-browser');
        moved = startInBrowser(mark.content, waiting);
    } catch {
        return;
    } finally {
        window.removeEventListener('error', keepError);
        window.removeEventListener('unhandledrejection', keepRejection);
    }
}

export function tellMove(address: string, kind: string): void {
    moved?.(address, kind);
}
