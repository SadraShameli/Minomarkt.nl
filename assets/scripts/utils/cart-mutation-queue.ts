import { failureText } from './request';

export class CartMutationQueue {
    private tail: Promise<void> = Promise.resolve();
    private synchronized = true;

    constructor(private readonly synchronize: () => Promise<void>) {}

    run<T>(operation: () => Promise<T>): Promise<T> {
        const result = this.tail.then(async () => {
            if (!this.synchronized) {
                await this.refresh();
            }

            try {
                return await operation();
            } catch (error) {
                this.synchronized = false;
                await this.refresh();
                throw error;
            }
        });
        this.tail = result.then(
            () => undefined,
            () => undefined,
        );

        return result;
    }

    refreshNow(): Promise<void> {
        this.synchronized = false;
        const result = this.tail.then(() => this.refresh());
        this.tail = result.catch(() => undefined);

        return result;
    }

    private async refresh(): Promise<void> {
        try {
            await this.synchronize();
            this.synchronized = true;
        } catch (cause) {
            throw new CartSynchronizationError(cause);
        }
    }
}

class CartSynchronizationError extends Error {
    constructor(cause: unknown) {
        super(failureText(cause), { cause });
        this.name = 'CartSynchronizationError';
    }
}
