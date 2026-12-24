<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

interface ContentUpgradeStep
{
    public function name(): string;

    /**
     * @return list<string>
     */
    public function pending(): array;

    public function run(): void;
}
