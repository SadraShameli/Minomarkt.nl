<?php

declare(strict_types=1);

namespace App\Search;

final class SearchEngineUnavailable extends \RuntimeException
{
    public function __construct(string $engine, string $reason, ?\Throwable $previous = null)
    {
        parent::__construct(sprintf('%s search is unavailable: %s', $engine, $reason), 0, $previous);
    }
}
