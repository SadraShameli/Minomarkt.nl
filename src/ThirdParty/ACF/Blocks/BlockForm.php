<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\Forms\FormKind;
use App\Forms\SiteForm;
use Timber\Timber;

final class BlockForm extends BaseBlock
{
    public static string $blockName = 'form';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Form';

    public static string $blockIcon = 'feedback';

    /** @var array<string> */
    public static array $blockKeywords = ['formulier', 'contact', 'catering'];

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
        $form = SiteForm::find($fields['form'] ?? null);
        if ($form === null) {
            return;
        }

        $context['form'] = $form;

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
            ->addSelect('form', [
                'label' => 'Formulier',
                'choices' => FormKind::choices(),
                'return_format' => 'value',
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
