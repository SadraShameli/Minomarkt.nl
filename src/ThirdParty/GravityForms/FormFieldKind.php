<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

enum FormFieldKind: string
{
    case Value = 'value';
    case Choice = 'choice';
    case Paragraph = 'paragraph';
    case FileUpload = 'file_upload';
    case Skipped = 'skipped';

    public static function fromField(\GF_Field $field): self
    {
        if ($field->is_administrative()) {
            return self::Skipped;
        }

        return self::fromInputType((string) $field->get_input_type());
    }

    public static function fromInputType(string $inputType): self
    {
        return match ($inputType) {
            'html', 'section', 'page', 'captcha', 'honeypot', 'submit', 'password', 'creditcard' => self::Skipped,
            'textarea', 'post_content', 'post_excerpt' => self::Paragraph,
            'fileupload', 'post_image' => self::FileUpload,
            'radio', 'checkbox', 'select', 'multiselect', 'consent', 'image_choice', 'multi_choice' => self::Choice,
            default => self::Value,
        };
    }

    public function stripsMarkup(): bool
    {
        return $this === self::Choice;
    }
}
