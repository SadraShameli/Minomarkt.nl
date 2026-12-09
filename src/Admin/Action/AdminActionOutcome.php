<?php

declare(strict_types=1);

namespace App\Admin\Action;

interface AdminActionOutcome
{
    /**
     * @return array<string, string>
     */
    public function auditFields(): array;
}
