<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile;

use App\Core\Config\Section\GoogleBusinessProfileOptions;
use App\Core\EnvironmentType;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenu;
use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenus;

final readonly class MenuSynchronizer
{
    public function __construct(
        public GoogleBusinessProfileOptions $options,
        private FoodMenuSource $source,
        private FoodMenuGateway $google,
    ) {
    }

    public function preview(): FoodMenu
    {
        return $this->source->build();
    }

    public function synchronize(): FoodMenu
    {
        if (!$this->options->enabled || !$this->options->hasLocation()) {
            throw new MenuValidationFailed('de synchronisatie is uitgeschakeld of de Google-instellingen zijn onvolledig.');
        }
        if (EnvironmentType::current() !== EnvironmentType::Production) {
            throw new MenuValidationFailed('publiceren is alleen toegestaan in de productieomgeving. Gebruik --dry-run voor controle.');
        }

        return DatabaseLock::run(
            DatabaseLockScope::GoogleMenuSync,
            $this->options->menuName(),
            function (): FoodMenu {
                $menu = $this->preview();
                $this->google->publish(new FoodMenus($this->options->menuName(), $menu));

                return $menu;
            },
            static fn (): never => throw new MenuSyncBusy(),
        );
    }
}
