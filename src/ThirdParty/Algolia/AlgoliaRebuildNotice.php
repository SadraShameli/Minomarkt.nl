<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

final readonly class AlgoliaRebuildNotice
{
    private const string SUCCESS_CLASS = 'notice-success';

    private const string ERROR_CLASS = 'notice-error';

    public function __construct(
        public bool $succeeded,
        public string $message,
    ) {
    }

    public function cssClass(): string
    {
        return $this->succeeded ? self::SUCCESS_CLASS : self::ERROR_CLASS;
    }
}
