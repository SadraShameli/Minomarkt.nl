<?php

declare(strict_types=1);

namespace App\Admin\Action\Cache;

use App\Admin\Action\AdminActionOutcome;

final readonly class CacheClearOutcome implements AdminActionOutcome
{
    /**
     * @param list<string> $cleared
     */
    public function __construct(public array $cleared)
    {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'layers' => (string) count($this->cleared),
            'cleared' => implode('; ', $this->cleared),
        ];
    }
}
