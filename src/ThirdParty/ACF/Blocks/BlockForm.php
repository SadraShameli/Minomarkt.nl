<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\GravityForms\ActiveForm;
use Timber\Timber;

final class BlockForm extends BaseBlock
{
    public static string $blockName = 'form';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Form';

    public static string $blockIcon = 'feedback';

    /** @var array<string> */
    public static array $blockKeywords = ['formulier', 'gravity forms', 'contact', 'catering'];

    /**
     * @param array<string, mixed> $context
     * @param array<string, mixed> $fields
     * @param array<string, mixed> $block
     */
    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        $formId = ActiveForm::id($fields['form'] ?? null);
        if ($formId === null) {
            return;
        }

        $context['formId'] = $formId;

        Timber::render('blocks/form.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Title',
            ])
            ->addTextarea('description', [
                'label' => 'Description',
            ])
            ->addField('form', 'forms', [
                'label' => 'Formulier',
                'instructions' => 'Selecteer het Gravity Form dat in dit blok getoond wordt.',
                'return_format' => 'id',
                'multiple' => 0,
                'allow_null' => 0,
                'required' => true,
            ])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
