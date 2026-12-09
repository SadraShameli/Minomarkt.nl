<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

final readonly class PersonalDataItem
{
    /**
     * @param list<PersonalDataField> $fields
     */
    public function __construct(
        public string $groupId,
        public string $groupLabel,
        public string $itemId,
        public array $fields,
    ) {
    }

    /**
     * @return array{group_id: string, group_label: string, item_id: string, data: list<array{name: string, value: string}>}
     */
    public function toArray(): array
    {
        $data = [];
        foreach ($this->fields as $field) {
            if ($field->value !== '') {
                $data[] = ['name' => $field->name, 'value' => $field->value];
            }
        }

        return [
            'group_id' => $this->groupId,
            'group_label' => $this->groupLabel,
            'item_id' => $this->itemId,
            'data' => $data,
        ];
    }
}
