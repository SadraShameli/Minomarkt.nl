import { PAGE_PERSON } from '~/lib/page-person';

const UNAUTHORIZED = 401;
const SESSION = '/auth/session';
const STAFF = '/admin/';

type Send = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

interface Asked extends Omit<RequestInit, 'credentials' | 'headers'> {
    readonly headers?: Readonly<Record<string, string>>;
}

class PagePerson {
    #id: string | null = null;
    #isOver = false;
    #look: (() => void) | null = null;
    #named: Send | null = null;
    #sentName: string | null = null;
    #unnamed: Send = (input, init) => window.fetch(input, init);

    #nameQuestions(): void {
        if (window.fetch === this.#named) {
            return;
        }
        const send = window.fetch.bind(window);
        this.#unnamed = send;
        this.#named = (input, init) => this.#send(send, input, init);
        Object.assign(window, { fetch: this.#named });
    }

    #startAnew(isSignedIn: boolean): void {
        this.#sentName = null;
        this.#isOver = false;
        if (isSignedIn) {
            this.#look?.();
        }
    }

    async #send(
        send: Send,
        input: RequestInfo | URL,
        init?: RequestInit,
    ): Promise<Response> {
        const { origin, pathname } = new URL(
            input instanceof Request ? input.url : input,
            window.location.href,
        );
        if (origin !== window.location.origin) {
            return send(input, init);
        }
        if (pathname === SESSION) {
            const response = await send(input, init);
            if (response.ok) {
                this.#startAnew(init?.method === 'POST');
            }
            return response;
        }
        if (!pathname.startsWith(STAFF)) {
            return send(input, init);
        }
        if (this.#isOver) {
            return new Response(null, {
                status: UNAUTHORIZED,
                statusText: 'Unauthorized',
            });
        }
        const headers = new Headers(
            init?.headers ??
                (input instanceof Request ? input.headers : undefined),
        );
        if (this.#sentName !== null) {
            headers.set(PAGE_PERSON, this.#sentName);
        }
        const response = await send(input, { ...init, headers });
        if (response.status === UNAUTHORIZED) {
            this.#look?.();
        }
        return response;
    }

    watch(look: () => void): () => void {
        this.#nameQuestions();
        this.#look = look;
        return () => {
            this.#look = null;
        };
    }

    isStill(id: string | null): boolean {
        this.#id ??= id;
        this.#sentName = this.#id;
        this.#isOver = id === null || id !== this.#id;
        return !this.#isOver;
    }

    askWithoutName(address: string): Promise<Response> {
        return this.#unnamed(address, { credentials: 'include' });
    }

    ask(address: string, request: Asked = {}): Promise<Response> {
        return fetch(address, { ...request, credentials: 'include' });
    }
}

export const pagePerson = new PagePerson();
