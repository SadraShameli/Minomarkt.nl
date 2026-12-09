<?php

declare(strict_types=1);

namespace App\Core\Http;

final readonly class JsonHttpRequest
{
    /**
     * @param array<string, string> $headers
     * @param array<array-key, mixed>|null $body
     */
    public function __construct(
        public string $method,
        public string $url,
        public array $headers = [],
        public ?array $body = null,
        public int $timeoutSeconds = 8,
        public HttpBodyFormat $bodyFormat = HttpBodyFormat::Json,
        public ?MultipartUpload $upload = null,
    ) {
    }
}
