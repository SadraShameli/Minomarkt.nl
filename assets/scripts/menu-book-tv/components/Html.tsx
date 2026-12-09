export function Html({
    html,
    className,
}: {
    html: string;
    className?: string;
}) {
    return (
        <span
            className={className}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
}
