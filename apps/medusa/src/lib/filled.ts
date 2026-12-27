export function filled<Value>(value: Value | null): Value {
    if (value === null) {
        throw new Error('A value that is always filled in here is missing');
    }
    return value;
}
