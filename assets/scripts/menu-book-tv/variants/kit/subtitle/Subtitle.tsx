export function Subtitle({ text }: { text: string }) {
    return text !== '' && <p className="mino-tv-subtitle">{text}</p>;
}
