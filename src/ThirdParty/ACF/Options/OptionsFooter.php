<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\PostTypes\PostTypeLogo;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class OptionsFooter extends BaseOptions
{
    public static string $pageTitle = 'Footer Settings';

    public static string $menuTitle = 'Footer';

    public static string $menuSlug = 'footer';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addGroup('footer', [
                'label' => 'Footer',
            ])
            ->addFields(ReusableFields::tabContent())
            ->addFields(ReusableFields::image('footer_logo', 'Footer Logo'))
            ->addRelationship('footer_logos', [
                'label' => 'Logos',
                'post_type' => [PostTypeLogo::$postTypeName],
                'filters' => ['search'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
            ])
            ->addTab('newsletter', [
                'label' => 'Nieuwsbrief',
            ])
            ->addText('newsletter_title', [
                'label' => 'Nieuwsbrief titel',
            ])
            ->addTextarea('newsletter_description', [
                'label' => 'Nieuwsbrief beschrijving',
                'rows' => 3,
            ])
            ->addField('newsletter_form', 'forms', [
                'label' => 'Nieuwsbrief formulier',
                'instructions' => 'Aanmeldingen via dit formulier worden doorgestuurd naar je e-mailprovider (zie Nieuwsbrief-instellingen).',
                'return_format' => 'id',
                'multiple' => 0,
                'allow_null' => 1,
            ])
            ->addFields(ReusableFields::tabSettings())
            ->addGroup('settings', [
                'label' => 'Settings',
            ])
            ->addTrueFalse('show_logo', [
                'label' => 'Show Logo',
                'default_value' => 0,
                'ui' => true,
            ])
            ->addTrueFalse('show_logos', [
                'label' => 'Show Logos',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_socials', [
                'label' => 'Show Socials',
                'ui' => true,
                'default_value' => true,
            ])
            ->endGroup()
            ->endGroup()
        ;
    }
}
