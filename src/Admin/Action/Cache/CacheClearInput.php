<?php

declare(strict_types=1);

namespace App\Admin\Action\Cache;

use App\Admin\Action\AdminActionInput;

final readonly class CacheClearInput implements AdminActionInput
{
    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        return new self();
    }

    /**
     * @return array{}
     */
    public function jsonSerialize(): array
    {
        return [];
    }
}
