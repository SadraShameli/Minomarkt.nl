<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Helpers\PanelTone;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\NavigationLabel;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;

abstract class AbstractAccountSection implements AccountSectionInterface
{
    abstract public function slug(): string;

    abstract public function label(): string;

    abstract public function icon(): string;

    abstract public function priority(): int;

    abstract public function render(string $subpath): AccountPage;

    public function heading(): SectionHeading
    {
        return new SectionHeading($this->label());
    }

    public function navigationLabel(): NavigationLabel
    {
        return new NavigationLabel($this->label());
    }

    public function placement(): SectionPlacement
    {
        return SectionPlacement::Navigation;
    }

    public function tone(): PanelTone
    {
        return PanelTone::Sand;
    }

    public function drawing(): ?SectionDrawing
    {
        return null;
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
    protected function view(string $template, array $context = [], ?SectionHeading $heading = null, ?SectionDrawing $drawing = null): AccountPage
    {
        return new AccountPage($template, $context, $heading ?? $this->heading(), $this->tone(), $drawing ?? $this->drawing());
    }
}
