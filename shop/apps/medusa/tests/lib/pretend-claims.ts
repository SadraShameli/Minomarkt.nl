interface Copy {
    readonly service: string;
    readonly subject: string;
}

interface StoredCopy {
    error?: unknown;
    next_attempt_at?: unknown;
    sent_at?: unknown;
    service?: unknown;
    subject?: unknown;
}

export function pretendClaims<Row extends StoredCopy>(
    rows: Row[],
    create: (copy: Copy) => Promise<unknown>,
) {
    const busy = new Map<string, boolean>();
    const nameOf = ({ service, subject }: Copy) => `${service}:${subject}`;
    const findIndex = ({ service, subject }: Copy) =>
        rows.findIndex(
            (row) => row.service === service && row.subject === subject,
        );
    return {
        claimOutsideCopy: async (copy: Copy) => {
            const name = nameOf(copy);
            if (busy.has(name)) {
                busy.set(name, true);
                return 'busy';
            }
            busy.set(name, false);
            if (findIndex(copy) >= 0) {
                return 'known';
            }
            await create({ service: copy.service, subject: copy.subject });
            return 'new';
        },
        releaseOutsideCopy: async (
            copy: Copy,
            options: { mayGoOn: boolean; removesEmpty: boolean },
        ) => {
            const name = nameOf(copy);
            if (busy.get(name) && options.mayGoOn) {
                busy.set(name, false);
                return true;
            }
            busy.delete(name);
            const index = findIndex(copy);
            const row = rows[index];
            if (
                options.removesEmpty &&
                row?.error === null &&
                row.next_attempt_at === null &&
                row.sent_at === null
            ) {
                rows.splice(index, 1);
            }
            return false;
        },
    };
}
