<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

interface SkipsWhatIsMissing
{
    /**
     * @return list<string>
     */
    public function skipped(): array;
}
