import { ToastSource } from '~/scripts/types';
import {
    ajax,
    emitCartErrorToast,
    forgetFailures,
    MinoCache,
    type Skeleton,
    whenNearViewport,
} from '~/scripts/utils';

enum ModalRead {
    Product = 'mino_quick_view',
    Bundle = 'mino_bundle_configure',
}

interface OpeningSteps {
    wait: () => Skeleton;
    present: (content: DocumentFragment) => void;
    giveUp: () => void;
}

let latestOpen = 0;
const FORM_TTL_MS = 5 * 60 * 1000;

function contentOf(html: string): DocumentFragment {
    return document.createRange().createContextualFragment(html);
}

export class BuyModalContent {
    static readonly product = new BuyModalContent(
        ModalRead.Product,
        'product_id',
    );
    static readonly bundle = new BuyModalContent(ModalRead.Bundle, 'bundle_id');

    private readonly cache: MinoCache<string>;
    private readonly templates = new MinoCache<HTMLTemplateElement>({
        namespace: 'inline-buy-form',
        defaultTtlMs: FORM_TTL_MS,
    });
    private prefetching = false;
    private restoringFocus = false;

    restoreFocus(element: HTMLElement): void {
        this.restoringFocus = true;
        try {
            element.focus({ preventScroll: true });
        } finally {
            this.restoringFocus = false;
        }
    }

    private constructor(
        private readonly action: ModalRead,
        private readonly parameter: 'product_id' | 'bundle_id',
    ) {
        this.cache = new MinoCache<string>({
            namespace: `window-${action}`,
            storage: 'session',
            defaultTtlMs: FORM_TTL_MS,
            validate: (value) => typeof value === 'string',
        });
    }

    private key(id: number): string {
        const { nonces, locale, currency, userAllergenIds } = window.MinoData;
        return [
            id,
            nonces.mino,
            locale,
            currency.code,
            userAllergenIds.join(','),
        ].join(':');
    }

    forget(id: number): void {
        const key = this.key(id);
        this.templates.delete(key);
        this.cache.delete(key);
    }

    private load(id: number): Promise<string> {
        return this.cache.remember(this.key(id), async () => {
            const response = await ajax<{ ok: boolean; html: string }>(
                this.action,
                {
                    [this.parameter]: id,
                },
            );
            if (
                response.ok !== true ||
                typeof response.html !== 'string' ||
                !response.html.trim()
            ) {
                throw new Error('Invalid buy modal content');
            }
            forgetFailures(ToastSource.CartChange);
            return response.html;
        });
    }

    bindIntent(selector: string, idOf: (trigger: HTMLElement) => number): void {
        const primary = document.querySelector<HTMLElement>(
            selector + '[data-mino-modal-primary]',
        );
        if (primary) {
            const id = idOf(primary);
            const template = document.querySelector<HTMLTemplateElement>(
                `template[data-mino-modal-template="${id}"]`,
            );
            if (template?.content.firstElementChild) {
                const key = this.key(id);
                this.cache.delete(key);
                const deadline = Number(template.dataset.minoModalUntil);
                const ttl = Number.isFinite(deadline)
                    ? Math.min(FORM_TTL_MS, deadline * 1000 - Date.now())
                    : FORM_TTL_MS;
                if (ttl > 0) this.templates.set(key, template, ttl);
            }
        }
        const connection =
            'connection' in navigator ? navigator.connection : null;
        if (
            connection &&
            typeof connection === 'object' &&
            'saveData' in connection &&
            connection.saveData
        )
            return;

        const prefetch = async (trigger: HTMLElement): Promise<void> => {
            const id = idOf(trigger);
            const key = this.key(id);
            if (
                !trigger.isConnected ||
                trigger.matches(':disabled') ||
                !(id > 0) ||
                this.prefetching ||
                this.templates.get(key) !== undefined ||
                this.cache.get(key) !== undefined
            )
                return;
            this.prefetching = true;
            try {
                await this.load(id);
            } catch (error) {
                console.debug('[Mino] Modal prefetch failed', error);
            } finally {
                this.prefetching = false;
            }
        };
        const triggerFor = (event: Event): HTMLElement | null =>
            event.target instanceof Element
                ? event.target.closest<HTMLElement>(selector)
                : null;
        const prepare = (event: Event): void => {
            const trigger = triggerFor(event);
            if (trigger && !this.restoringFocus) void prefetch(trigger);
        };
        let timer: number | undefined;
        document.addEventListener('pointerover', (event) => {
            const trigger = triggerFor(event);
            if (
                event.pointerType !== 'mouse' ||
                !trigger ||
                (event.relatedTarget instanceof Node &&
                    trigger.contains(event.relatedTarget))
            )
                return;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => void prefetch(trigger), 80);
        });
        document.addEventListener('pointerout', (event) => {
            const trigger = triggerFor(event);
            if (
                trigger &&
                !(
                    event.relatedTarget instanceof Node &&
                    trigger.contains(event.relatedTarget)
                )
            )
                window.clearTimeout(timer);
        });
        document.addEventListener('focusin', prepare);
        document.addEventListener(
            'pointerdown',
            (event) => {
                if (event.isPrimary && event.button === 0) prepare(event);
            },
            { passive: true },
        );

        if (primary)
            whenNearViewport(primary, () => void prefetch(primary), '0px');
    }

    async open(id: number, steps: OpeningSteps): Promise<void> {
        const request = ++latestOpen;
        const key = this.key(id);
        const template = this.templates.get(key);
        const cached = this.cache.get(key);
        if (template) {
            steps.present(document.importNode(template.content, true));
        } else if (cached !== undefined) {
            steps.present(contentOf(cached));
        } else {
            const isCurrent = (): boolean => request === latestOpen;
            const skeleton = steps.wait();
            try {
                const html = await this.load(id);
                await skeleton.shown;
                if (isCurrent()) {
                    steps.present(contentOf(html));
                }
            } catch (error) {
                await skeleton.shown;
                if (isCurrent()) {
                    steps.giveUp();
                    emitCartErrorToast(error);
                }
            } finally {
                void skeleton.end();
            }
        }
    }

    static cancelPendingOpen(): void {
        ++latestOpen;
    }
}
