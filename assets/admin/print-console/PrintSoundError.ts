export class PrintSoundError extends Error {
    constructor() {
        super('Print sound is unavailable.');
        this.name = 'PrintSoundError';
    }
}
