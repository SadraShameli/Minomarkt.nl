<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\ThirdParty\Account\View\SectionHeading;

interface AccountSectionInterface
{
    public function slug(): string;

    public function label(): string;

    public function icon(): string;

    public function priority(): int;

    public function heading(): SectionHeading;

    public function visibleInNav(): bool;

    public function capability(): string;

    public function wcEndpoint(): string;

    public function bootstrap(): void;

    public function render(string $subpath): string;

    public function navParentSlug(): string;
}
