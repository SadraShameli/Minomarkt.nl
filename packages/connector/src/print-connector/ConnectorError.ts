export class ConnectorError extends Error {
    constructor(
        message: string,
        public readonly uncertain = false,
    ) {
        super(message);
        this.name = 'ConnectorError';
    }
}
