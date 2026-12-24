<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Reusable;

use StoutLogic\AcfBuilder\FieldsBuilder;

final class ReusableFields
{
    public static function setupGroup(
        string $title,
    ): FieldsBuilder {
        return new FieldsBuilder(sanitize_title_with_dashes($title), [
            'title' => $title,
        ]);
    }

    public static function tabContent(): FieldsBuilder
    {
        $fields = new FieldsBuilder('content');

        $fields
            ->addTab('content', [
                'label' => 'Content',
            ])
        ;

        return $fields;
    }

    public static function tabRelations(): FieldsBuilder
    {
        $fields = new FieldsBuilder('relations');

        $fields
            ->addTab('relations', [
                'label' => 'Relations',
            ])
        ;

        return $fields;
    }

    public static function tabSettings(): FieldsBuilder
    {
        $fields = new FieldsBuilder('settings');

        $fields
            ->addTab('settings', [
                'label' => 'Settings',
            ])
        ;

        return $fields;
    }

    public static function tabLayout(): FieldsBuilder
    {
        $fields = new FieldsBuilder('layout');

        $fields
            ->addTab('layout', [
                'label' => 'Layout',
            ])
        ;

        return $fields;
    }

    public static function anchor(): FieldsBuilder
    {
        $fields = new FieldsBuilder('anchor');

        $fields
            ->addText('anchor', [
                'label' => 'Anchor',
                'instructions' => 'De naam van deze plek op de pagina. Een link naar # met deze naam springt hierheen, bijvoorbeeld #bezoek.',
            ])
        ;

        return $fields;
    }

    /**
     * @param array<mixed> $args
     */
    public static function wysiwyg(
        string $fieldName = 'content',
        string $fieldLabel = 'Content',
        array $args = [],
    ): FieldsBuilder {
        $fields = new FieldsBuilder($fieldName);

        $fields->addWysiwyg($fieldName, [
            'label' => $fieldLabel,
            'tabs' => 'all',
            'toolbar' => 'full',
            'media_upload' => 1,
            'delay' => 1,
        ] + $args);

        return $fields;
    }

    /**
     * @param array<mixed> $args
     */
    public static function image(
        string $fieldName = 'image',
        string $fieldLabel = 'Image',
        array $args = [],
    ): FieldsBuilder {
        $fields = new FieldsBuilder($fieldName);

        $fields
            ->addImage($fieldName, [
                'label' => $fieldLabel,
                'preview_size' => 'medium',
                'return_format' => 'id',
            ] + $args)
        ;

        return $fields;
    }

    /**
     * @param array<mixed> $args
     */
    public static function imageFocusable(
        string $fieldName = 'image',
        string $fieldLabel = 'Image',
        array $args = [],
    ): FieldsBuilder {
        $fields = new FieldsBuilder($fieldName);

        $fields
            ->addField($fieldName, 'focuspoint', [
                'label' => $fieldLabel,
                'preview_size' => 'medium',
            ] + $args)
        ;

        return $fields;
    }

    /**
     * @param array<mixed> $args
     * @param mixed        $fieldName
     * @param mixed        $fieldLabel
     */
    public static function button(
        $fieldName = 'button',
        $fieldLabel = 'Button',
        array $args = [],
        string $instructions = '',
    ): FieldsBuilder {
        $fields = new FieldsBuilder($fieldName);

        $fields
            ->addGroup($fieldName, [
                'label' => $fieldLabel,
                'instructions' => $instructions,
            ])
            ->addLink('link', [
                'label' => 'Link',
                'return_format' => 'array',
                'wrapper' => [
                    'width' => '50',
                ],
            ] + $args)
            ->addSelect('type', [
                'label' => 'Type',
                'instructions' => 'Een gevulde knop of een gewone link met een pijl.',
                'choices' => ReusableChoices::btnTypes(),
                'default_value' => 'primary',
                'return_format' => 'value',
                'allow_null' => false,
                'wrapper' => [
                    'width' => '50',
                ],
            ] + $args)
            ->endGroup()
        ;

        return $fields;
    }

    /**
     * @param array<mixed> $args
     */
    public static function icon(
        string $fieldName = 'icon',
        string $fieldLabel = 'Icon',
        array $args = [],
    ): FieldsBuilder {
        $fields = new FieldsBuilder($fieldName);

        $fields->addSelect($fieldName, [
            'label' => $fieldLabel,
            'choices' => ReusableChoices::icon(),
            'default_value' => '',
            'return_format' => 'value',
            'allow_null' => false,
        ] + $args);

        return $fields;
    }
}
