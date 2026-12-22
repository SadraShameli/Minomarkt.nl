<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

final class ActiveForm
{
    public static function id(mixed $value): ?int
    {
        $formId = is_numeric($value) ? (int) $value : 0;
        if ($formId <= 0 || !class_exists(\GFAPI::class)) {
            return null;
        }

        $form = \GFAPI::get_form($formId);
        if (!is_array($form) || empty($form['is_active']) || !empty($form['is_trash'])) {
            return null;
        }

        return $formId;
    }
}
