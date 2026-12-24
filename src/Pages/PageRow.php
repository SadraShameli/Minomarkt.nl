<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class PageRow extends FieldReader
{
    /**
     * @param array<array-key, mixed> $data
     */
    public function __construct(array $data, string $prefix)
    {
        parent::__construct($data, $prefix);
    }
}
