import { createContext } from 'react';

type WindowId = string | null;

interface TypedForm {
    readonly windowId: WindowId;
}

class TypedForms {
    readonly #forms = new Set<TypedForm>();
    readonly #followers = new Set<() => void>();

    #tell(): void {
        for (const tell of this.#followers) {
            tell();
        }
    }

    hold(windowId: WindowId): () => void {
        const form = { windowId };
        this.#forms.add(form);
        this.#tell();
        return () => {
            this.#forms.delete(form);
            this.#tell();
        };
    }

    readonly follow = (tell: () => void): (() => void) => {
        this.#followers.add(tell);
        return () => {
            this.#followers.delete(tell);
        };
    };

    readonly isAny = (): boolean => this.#forms.size > 0;

    letGoOfAll(): void {
        this.#forms.clear();
        this.#tell();
    }

    isIn(windowId: WindowId): boolean {
        return [...this.#forms].some((form) => form.windowId === windowId);
    }
}

export const typedForms = new TypedForms();

export const WindowOfForm = createContext<WindowId>(null);
