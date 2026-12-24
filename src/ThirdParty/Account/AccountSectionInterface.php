<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Helpers\PanelTone;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\NavigationLabel;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;

interface AccountSectionInterface
{
    public function slug(): string;

    public function label(): string;

    public function icon(): string;

    public function priority(): int;

    public function heading(): SectionHeading;

    public function navigationLabel(): NavigationLabel;

    public function placement(): SectionPlacement;

    public function tone(): PanelTone;

    public function drawing(): ?SectionDrawing;

    public function capability(): string;

    public function wcEndpoint(): string;

    public function bootstrap(): void;

    public function render(string $subpath): AccountPage;

    public function navParentSlug(): string;
}
