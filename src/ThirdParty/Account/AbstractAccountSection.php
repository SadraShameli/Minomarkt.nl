<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\ThirdParty\Account\View\SectionHeading;
use Timber\Timber;

abstract class AbstractAccountSection implements AccountSectionInterface
{
    abstract public function slug(): string;

    abstract public function label(): string;

    abstract public function icon(): string;

    abstract public function priority(): int;

    abstract public function render(string $subpath): string;

    public function heading(): SectionHeading
    {
        return new SectionHeading($this->label());
    }

    public function visibleInNav(): bool
    {
        return true;
    }

    public function capability(): string
    {
        return '';
    }

    public function wcEndpoint(): string
    {
        return '';
    }

    public function navParentSlug(): string
    {
        return '';
    }

    public function bootstrap(): void
    {
    }

    /**
     * @param array<string, mixed> $context
     */
    protected function view(string $bodyTemplate, array $context = [], ?SectionHeading $heading = null): string
    {
        return (string) Timber::compile($bodyTemplate, [
            ...$context,
            'heading' => ($heading ?? $this->heading())->toArray(),
        ]);
    }
}
