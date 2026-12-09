<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\ThirdParty\ACF\Base\BasePostType;

final class PostTypeOptionGroup extends BasePostType
{
    public static string $postTypeName = 'mino_option_group';

    public static string $pluralName = 'Product-opties';

    public static string $singularName = 'Product-optie groep';

    public static string $slug = 'product-opties';

    public static string $menuIcon = 'dashicons-list-view';

    public function __construct()
    {
        parent::__construct();

        add_filter('manage_' . static::$postTypeName . '_posts_columns', static function (array $cols): array {
            $new = [];
            foreach ($cols as $key => $label) {
                $new[$key] = $label;
                if ($key === 'title') {
                    $new['option_group_title'] = __('Title', 'minomarkt');
                }
            }
            return $new;
        });

        add_action('manage_' . static::$postTypeName . '_posts_custom_column', static function (string $column, int $postId): void {
            if ($column === 'option_group_title') {
                $value = trim((string) get_field('title', $postId));
                echo $value !== '' ? esc_html($value) : '<span style="color:#a00;">—</span>';
            }
        }, 10, 2);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
                'required' => 1,
            ])
            ->addTextarea('help_text', [
                'label' => 'Hulptekst',
                'rows' => 2,
            ])
            ->addRadio('selection_type', [
                'label' => 'Selectietype',
                'choices' => [
                    'single' => 'Eén optie (radio)',
                    'multi' => 'Meerdere opties (checkbox)',
                ],
                'default_value' => 'single',
                'layout' => 'horizontal',
                'wrapper' => ['width' => '33'],
            ])
            ->addTrueFalse('is_required', [
                'label' => 'Verplicht',
                'ui' => 1,
                'wrapper' => ['width' => '33'],
            ])
            ->addNumber('min_selections', [
                'label' => 'Min. selecties',
                'default_value' => 0,
                'min' => 0,
                'wrapper' => ['width' => '17'],
            ])
            ->addNumber('max_selections', [
                'label' => 'Max. selecties (0 = ongelimiteerd)',
                'default_value' => 0,
                'min' => 0,
                'wrapper' => ['width' => '17'],
            ])
            ->addPostObject('condition_group', [
                'label' => 'Alleen tonen als groep',
                'post_type' => [static::$postTypeName],
                'return_format' => 'id',
                'allow_null' => 1,
                'ui' => 1,
                'wrapper' => ['width' => '50'],
            ])
            ->addText('condition_option_slugs', [
                'label' => 'bij optie(s)',
                'instructions' => 'Optie-slugs, komma-gescheiden.',
                'wrapper' => ['width' => '50'],
            ])
            ->addRepeater('options', [
                'label' => 'Opties',
                'layout' => 'block',
                'button_label' => 'Voeg optie toe',
                'min' => 1,
            ])
            ->addText('label', [
                'label' => 'Label',
                'required' => 1,
            ])
            ->addNumber('price_delta', [
                'label' => 'Toeslag (€)',
                'default_value' => 0,
                'step' => 0.01,
                'wrapper' => ['width' => '15'],
            ])
            ->addTextarea('description', [
                'label' => 'Korte beschrijving',
                'rows' => 2,
            ])
            ->addTrueFalse('is_default', [
                'label' => 'Standaard geselecteerd',
                'ui' => 1,
                'wrapper' => ['width' => '33'],
            ])
            ->addTrueFalse('available', [
                'label' => 'Beschikbaar',
                'ui' => 1,
                'default_value' => 1,
                'wrapper' => ['width' => '33'],
            ])
            ->addTaxonomy('allergens', [
                'label' => 'Allergenen',
                'taxonomy' => 'allergen',
                'field_type' => 'multi_select',
                'return_format' => 'id',
                'allow_null' => 1,
            ])
            ->addTaxonomy('ingredient', [
                'label' => 'Gekoppeld ingrediënt',
                'instructions' => 'Optioneel. Bij keuzegroepen met één optie wordt deze optie automatisch voorgeselecteerd wanneer het product dit ingrediënt bevat (bijv. de basissaus van een pizza).',
                'taxonomy' => 'ingredient',
                'field_type' => 'select',
                'return_format' => 'id',
                'allow_null' => 1,
            ])
            ->endRepeater()
        ;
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
