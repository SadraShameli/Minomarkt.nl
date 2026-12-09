export class ReceiptError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'ReceiptError';
    }
}
