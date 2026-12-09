export type CacheStorage = 'memory' | 'session';

export interface MinoCacheOptions {
    namespace: string;
    storage?: CacheStorage;
    defaultTtlMs?: number;
    validate?: (raw: unknown) => boolean;
}

interface CacheEntry<T> {
    value: T;
    expiresAt: number;
}

const KEY_ROOT = 'mino:cache';
const CACHE_VERSION = 'v1';
const NEVER = 0;

function physicalKey(namespace: string, key: string): string {
    return `${KEY_ROOT}:${CACHE_VERSION}:${namespace}:${key}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function isStoredEntry(
    value: unknown,
): value is { value: unknown; expiresAt: number } {
    return (
        isObject(value) &&
        'value' in value &&
        typeof value['expiresAt'] === 'number'
    );
}

function hasSessionStorage(): boolean {
    try {
        return (
            typeof window !== 'undefined' && window.sessionStorage !== undefined
        );
    } catch {
        return false;
    }
}

export class MinoCache<T> {
    private readonly memory = new Map<string, CacheEntry<T>>();
    private readonly inflight = new Map<string, Promise<T>>();
    private readonly namespace: string;
    private readonly storage: CacheStorage;
    private readonly defaultTtlMs: number;
    private readonly validate: (raw: unknown) => boolean;
    private sessionAvailable: boolean;

    constructor(options: MinoCacheOptions) {
        this.namespace = options.namespace;
        this.storage = options.storage ?? 'memory';
        this.defaultTtlMs = options.defaultTtlMs ?? Number.POSITIVE_INFINITY;
        this.validate = options.validate ?? ((): boolean => true);
        this.sessionAvailable =
            this.storage === 'session' && hasSessionStorage();
    }

    get(key: string): T | undefined {
        const fromMemory = this.memory.get(key);
        if (fromMemory !== undefined) {
            if (this.isFresh(fromMemory)) {
                return fromMemory.value;
            }
            this.memory.delete(key);
        }

        if (!this.sessionAvailable) {
            return undefined;
        }

        const entry = this.readSession(key);
        if (entry === undefined) {
            return undefined;
        }
        if (!this.isFresh(entry)) {
            this.removeSession(key);
            return undefined;
        }

        this.memory.set(key, entry);
        return entry.value;
    }

    set(key: string, value: T, ttlMs?: number): void {
        const ttl = ttlMs ?? this.defaultTtlMs;
        const entry: CacheEntry<T> = {
            value,
            expiresAt: Number.isFinite(ttl) ? Date.now() + ttl : NEVER,
        };
        this.memory.set(key, entry);
        this.writeSession(key, entry);
    }

    delete(key: string): void {
        this.memory.delete(key);
        this.removeSession(key);
    }

    remember(
        key: string,
        producer: () => Promise<T>,
        ttlMs?: number,
    ): Promise<T> {
        const cached = this.get(key);
        if (cached !== undefined) {
            return Promise.resolve(cached);
        }

        const pending = this.inflight.get(key);
        if (pending !== undefined) {
            return pending;
        }

        const promise = producer()
            .then((value) => {
                this.set(key, value, ttlMs);
                return value;
            })
            .finally(() => {
                this.inflight.delete(key);
            });

        this.inflight.set(key, promise);
        return promise;
    }

    dedupe(key: string, producer: () => Promise<T>): Promise<T> {
        const pending = this.inflight.get(key);
        if (pending !== undefined) {
            return pending;
        }

        const promise = producer().finally(() => {
            this.inflight.delete(key);
        });

        this.inflight.set(key, promise);
        return promise;
    }

    private isFresh(entry: CacheEntry<T>): boolean {
        return entry.expiresAt === NEVER || Date.now() < entry.expiresAt;
    }

    private readSession(key: string): CacheEntry<T> | undefined {
        try {
            const raw = window.sessionStorage.getItem(
                physicalKey(this.namespace, key),
            );
            if (raw === null) {
                return undefined;
            }

            const parsed: unknown = JSON.parse(raw);
            if (!isStoredEntry(parsed) || !this.validate(parsed.value)) {
                this.removeSession(key);
                return undefined;
            }

            return { value: parsed.value as T, expiresAt: parsed.expiresAt };
        } catch {
            return undefined;
        }
    }

    private writeSession(key: string, entry: CacheEntry<T>): void {
        if (!this.sessionAvailable) {
            return;
        }

        try {
            window.sessionStorage.setItem(
                physicalKey(this.namespace, key),
                JSON.stringify(entry),
            );
        } catch {
            this.sessionAvailable = false;
        }
    }

    private removeSession(key: string): void {
        if (!this.sessionAvailable) {
            return;
        }

        try {
            window.sessionStorage.removeItem(physicalKey(this.namespace, key));
        } catch {
            this.sessionAvailable = false;
        }
    }
}
