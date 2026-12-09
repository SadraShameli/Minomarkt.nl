<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

final class AlgoliaRequestFailed extends \RuntimeException
{
    private const int NOT_FOUND = 404;

    public function __construct(
        string $method,
        string $path,
        string $reason,
        public readonly int $status = 0,
    ) {
        parent::__construct(sprintf('Algolia %s %s failed: %s', $method, $path, $reason));
    }

    public function isNotFound(): bool
    {
        return $this->status === self::NOT_FOUND;
    }
}
