<?php

declare(strict_types=1);

namespace App\Admin\Audit;

interface AuditLogWriter
{
    public function record(AuditLogEntry $entry): void;
}
