<?php

declare(strict_types=1);

namespace App\Pages;

enum KnowledgeBaseParameter: string
{
    case Search = '_kb_search';
    case Topic = '_kb_category';
    case Page = '_paged';

    public function requested(): string
    {
        $value = $_GET[$this->value] ?? null;

        return is_string($value) ? trim(sanitize_text_field(wp_unslash($value))) : '';
    }
}
