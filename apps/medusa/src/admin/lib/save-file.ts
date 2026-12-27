const FILE_NAME = /filename="([^"]+)"/;
const KEPT_FOR_MS = 60_000;

export async function saveFile(
    response: Response,
    nameWithout: string,
): Promise<void> {
    const [, name = nameWithout] =
        FILE_NAME.exec(response.headers.get('content-disposition') ?? '') ?? [];
    const address = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.download = name;
    link.href = address;
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), KEPT_FOR_MS);
}
