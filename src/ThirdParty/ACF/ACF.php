<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF;

use App\Core\Bootable;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Base\BaseFields;
use App\ThirdParty\ACF\Base\BaseMenu;
use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Base\BasePostType;
use App\ThirdParty\ACF\Base\BaseTaxonomy;
use App\ThirdParty\ACF\Base\FieldGroups;

final class ACF implements Bootable
{
    public function boot(): void
    {
        if (!class_exists('ACF')) {
            return;
        }

        add_action('acf/init', [$this, 'init']);
    }

    public function init(): void
    {
        $this->loadFields();
        $this->registerFields();
    }

    private function loadFields(): void
    {
        $discovery = new DefinitionDiscovery(__DIR__);
        foreach (DefinitionFamily::cases() as $family) {
            foreach ($discovery->classesFor($family) as $className) {
                new $className();
            }
        }
    }

    private function registerFields(): void
    {
        BaseBlock::register();
        BaseMenu::register();
        BaseOptions::register();
        BasePostType::register();
        BaseTaxonomy::register();
        BaseFields::register();
        FieldGroups::save();
    }
}
