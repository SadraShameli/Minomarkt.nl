import { PAGE_PERSON } from '~/lib/page-person';

const UNAUTHORIZED = 401;

interface Asked extends Omit<RequestInit, 'credentials' | 'headers'> {
    readonly headers?: Readonly<Record<string, string>>;
}

class PagePerson {
    #id: string | null = null;
    #isOver = false;
    #look: (() => void) | null = null;

    watch(look: () => void): () => void {
        this.#look = look;
        return () => {
            this.#id = null;
            this.#isOver = false;
            this.#look = null;
        };
    }

    isStill(id: string | null): boolean {
        this.#id ??= id;
        this.#isOver = id === null || id !== this.#id;
        return !this.#isOver;
    }

    async ask(address: string, request: Asked = {}): Promise<Response> {
        if (this.#isOver) {
            return new Response(null, { status: UNAUTHORIZED });
        }
        const response = await fetch(address, {
            ...request,
            credentials: 'include',
            ...(this.#id !== null && {
                headers: { ...request.headers, [PAGE_PERSON]: this.#id },
            }),
        });
        if (response.status === UNAUTHORIZED) {
            this.#look?.();
        }
        return response;
    }
}

export const pagePerson = new PagePerson();
