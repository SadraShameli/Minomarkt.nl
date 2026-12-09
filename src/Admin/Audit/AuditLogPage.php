<?php

declare(strict_types=1);

namespace App\Admin\Audit;

final readonly class AuditLogPage
{
    /**
     * @param list<AuditLogRecord> $records
     */
    public function __construct(
        public array $records,
        public int $total,
        public int $page,
        public int $totalPages,
    ) {
    }
}
