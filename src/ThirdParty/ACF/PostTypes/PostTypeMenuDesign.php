<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\ThirdParty\ACF\Base\BasePostType;
use App\ThirdParty\ACF\Blocks\MenuBook\LayoutFields;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuVariantKind;

final class PostTypeMenuDesign extends BasePostType
{
    public const FIELD_VARIANT = 'variant';

    public static string $postTypeName = 'mino_menu_design';

    public static string $pluralName = 'Menu-ontwerpen';

    public static string $singularName = 'Menu-ontwerp';

    public static string $slug = 'menu-ontwerpen';

    public static string $menuIcon = 'dashicons-media-document';

    public static bool $showInRest = false;

    public static bool $excludeFromSearch = true;

    public static bool $showInNavMenus = false;

    public static bool $defaultFields = false;

    /** @var array<string> */
    public static array $supports = ['page-attributes'];

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addSelect(self::FIELD_VARIANT, [
                'label' => 'Variant',
                'instructions' => 'Volgorde op het menubord: Attributen · Volgorde.',
                'choices' => MenuVariantKind::choices(),
                'return_format' => 'value',
                'allow_null' => 0,
                'required' => 1,
            ])
        ;

        foreach (MenuVariantKind::cases() as $kind) {
            $this->fields
                ->addGroup($kind->value, [
                    'label' => $kind->label(),
                    'layout' => 'block',
                    'conditional_logic' => [
                        [
                            [
                                'field' => self::FIELD_VARIANT,
                                'operator' => '==',
                                'value' => $kind->value,
                            ],
                        ],
                    ],
                ])
                ->addFields(LayoutFields::builder($kind->value, $kind->fields()))
                ->endGroup()
            ;
        }
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsRelations(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
