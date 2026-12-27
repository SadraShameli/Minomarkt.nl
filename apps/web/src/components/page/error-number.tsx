export function ErrorNumber({
    label,
    number,
}: {
    readonly label: string;
    readonly number: string;
}) {
    return (
        <p className="mt-3 text-14-15">
            {label} <span dir="ltr">{number}</span>
        </p>
    );
}
