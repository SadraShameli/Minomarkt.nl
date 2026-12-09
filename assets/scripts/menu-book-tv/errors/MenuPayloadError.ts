export abstract class MenuPayloadError extends Error {
    protected constructor(reason: string) {
        super(`[Mino TV] menu data: ${reason}`);
        this.name = new.target.name;
    }
}

export class MissingPayloadError extends MenuPayloadError {
    constructor() {
        super('the payload script is missing or empty');
    }
}

export class UnreadablePayloadError extends MenuPayloadError {
    constructor(cause: string) {
        super(`the payload is not valid JSON (${cause})`);
    }
}

export class InvalidPayloadError extends MenuPayloadError {
    constructor(issues: string) {
        super(`the payload does not match the schema\n${issues}`);
    }
}
