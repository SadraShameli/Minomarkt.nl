export class UnknownVariantError extends Error {
    constructor(key: string) {
        super(`[Mino TV] no menu variant is registered for "${key}"`);
        this.name = new.target.name;
    }
}
