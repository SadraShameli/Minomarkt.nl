<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class OptionsTrust extends BaseOptions
{
    public static string $pageTitle = 'Trust Badges';

    public static string $menuTitle = 'Trust';

    public static string $menuSlug = 'trust';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addGroup('trust', ['label' => 'Vertrouwens-badges'])
            ->addFields(ReusableFields::tabContent())
            ->addRepeater('badges', [
                'label' => 'Badges',
                'button_label' => 'Voeg badge toe',
                'layout' => 'table',
            ])
                ->addFields(ReusableFields::icon('icon', 'Icoon'))
                ->addText('label', ['label' => 'Label', 'required' => 1])
                ->addText('tooltip', ['label' => 'Tooltip'])
            ->endRepeater()
            ->endGroup();
    }
}
