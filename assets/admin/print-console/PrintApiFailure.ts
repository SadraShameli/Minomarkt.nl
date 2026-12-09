export class PrintApiFailure extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'PrintApiFailure';
    }
}
