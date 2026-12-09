<?php

declare(strict_types=1);

namespace App\Core\Http;

final readonly class MultipartUpload
{
    private string $boundary;

    /** @param array<string, string> $fields */
    public function __construct(
        private array $fields,
        private string $part,
        private string $filename,
        private string $mimeType,
        private string $bytes,
    ) {
        foreach ([$part, ...array_keys($fields)] as $name) {
            if (preg_match('/^[a-zA-Z0-9_]+$/D', $name) !== 1) {
                throw new \InvalidArgumentException('Invalid multipart form field.');
            }
        }
        if (preg_match('/^[a-zA-Z0-9._-]+$/D', $filename) !== 1 || preg_match('#^[a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+$#D', $mimeType) !== 1) {
            throw new \InvalidArgumentException('Invalid multipart file headers.');
        }
        $this->boundary = bin2hex(random_bytes(24));
    }

    public function contentType(): string
    {
        return 'multipart/form-data; boundary=' . $this->boundary;
    }

    public function encode(): string
    {
        $body = '';
        foreach ($this->fields as $name => $value) {
            $body .= sprintf("--%s\r\nContent-Disposition: form-data; name=\"%s\"\r\n\r\n%s\r\n", $this->boundary, $name, $value);
        }
        $body .= sprintf(
            "--%s\r\nContent-Disposition: form-data; name=\"%s\"; filename=\"%s\"\r\nContent-Type: %s\r\n\r\n",
            $this->boundary,
            $this->part,
            $this->filename,
            $this->mimeType,
        );

        return $body . $this->bytes . "\r\n--" . $this->boundary . "--\r\n";
    }
}
