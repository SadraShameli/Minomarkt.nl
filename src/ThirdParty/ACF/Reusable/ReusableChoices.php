<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Reusable;

final class ReusableChoices
{
    /**
     * @return array<string, string>
     */
    public static function icon(): array
    {
        $icons = glob(get_template_directory() . '/assets/icons/*.svg');
        if (empty($icons)) {
            return [];
        }

        /** @var array<string, string> $choices */
        $choices = [];

        foreach ($icons as $icon) {
            $iconNameHyphenated = basename($icon, '.svg');
            $iconName = str_replace('-', ' ', $iconNameHyphenated);
            $choices[$iconNameHyphenated] = ucfirst($iconName);
        }

        return ['' => 'None'] + $choices;
    }

    /**
     * @return array<string, string>
     */
    public static function btnTypes(): array
    {
        return [
            'primary' => 'Button',
            'link' => 'Text link',
        ];
    }
}
