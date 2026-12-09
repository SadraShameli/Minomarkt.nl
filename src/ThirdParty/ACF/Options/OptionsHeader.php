<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class OptionsHeader extends BaseOptions
{
    public static string $pageTitle = 'Header Settings';

    public static string $menuTitle = 'Header';

    public static string $menuSlug = 'header';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $header = $this->fields->addGroup('header', [
            'label' => 'Header',
        ]);

        $header->addFields(ReusableFields::tabContent());

        $header->addRepeater('menu_buttons', [
            'label' => 'Menu buttons',
            'layout' => 'block',
        ])
            ->addFields(ReusableFields::button())
            ->endRepeater();

        $header->addFields(ReusableFields::tabSettings());

        $header->addGroup('settings', [
            'label' => 'Settings',
        ])
            ->addTrueFalse('show_logo', [
                'label' => 'Show logo',
                'ui' => true,
            ])
            ->addTrueFalse('show_site_name', [
                'label' => 'Show site name',
                'ui' => true,
                'default_value' => true,
            ])
            ->endGroup();
    }
}
