import { Combobox } from '@medusajs/dashboard/components';
import {
    Button,
    FocusModal,
    Input,
    Label,
    RadioGroup,
    Text,
} from '@medusajs/ui';
import { type FormEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { CALM_WHEN_WRONG } from '../settings/field-frame.tsx';
import {
    dishAddress,
    useCatalogueSave,
    useDishes,
} from './catalogue-client.ts';

const Start = {
    Copy: 'copy',
    Empty: 'empty',
} as const;

type Start = (typeof Start)[keyof typeof Start];

const MadeDish = z.object({ productId: z.string() });

function DishToCopy({
    dishId,
    onChange,
}: {
    readonly dishId: string;
    readonly onChange: (dishId: string) => void;
}) {
    const { t } = useTranslation('catalogue');
    const { data = [], isError } = useDishes();
    return (
        <>
            <Combobox<string>
                aria-label={t('newDish.which')}
                onChange={(chosen) => onChange(chosen ?? '')}
                options={data.map(({ id, name }) => ({
                    label: name,
                    value: id,
                }))}
                placeholder={t('newDish.which')}
                value={dishId}
            />
            <Text
                className="text-ui-fg-subtle"
                role={isError ? 'alert' : undefined}
                size="small"
            >
                {t(isError ? 'dishes.failed' : 'newDish.copyHint')}
            </Text>
        </>
    );
}

function NewDishForm({ onMade }: { readonly onMade: (id: string) => void }) {
    const id = useId();
    const [start, setStart] = useState<Start>(Start.Empty);
    const [name, setName] = useState('');
    const [dishId, setDishId] = useState('');
    const [isWrong, setIsWrong] = useState(false);
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const isCopy = start === Start.Copy;
    const isReady = isCopy ? dishId !== '' : name.trim() !== '';

    async function make(event: FormEvent): Promise<void> {
        event.preventDefault();
        if (!isReady) {
            setIsWrong(true);
            return;
        }
        const made = await save({
            address: isCopy
                ? `${dishAddress(dishId)}/copy`
                : '/admin/shop/dishes',
            body: isCopy ? {} : { title: name.trim() },
            title: t('newDish.title'),
        });
        if (made.isSaved) {
            onMade(MadeDish.parse(made.answer).productId);
        }
    }

    return (
        <form
            className="flex w-full max-w-lg flex-col gap-y-6"
            noValidate
            onSubmit={(event) => void make(event)}
        >
            <RadioGroup
                aria-label={t('newDish.start')}
                onValueChange={(chosen) => {
                    setIsWrong(false);
                    setStart(chosen === Start.Copy ? Start.Copy : Start.Empty);
                }}
                value={start}
            >
                {Object.values(Start).map((one) => (
                    <div className="flex items-center gap-x-3" key={one}>
                        <RadioGroup.Item id={`${id}-${one}`} value={one} />
                        <Label htmlFor={`${id}-${one}`}>
                            {t(`newDish.starts.${one}`)}
                        </Label>
                    </div>
                ))}
            </RadioGroup>
            {isCopy ? (
                <DishToCopy
                    dishId={dishId}
                    onChange={(chosen) => {
                        setIsWrong(false);
                        setDishId(chosen);
                    }}
                />
            ) : (
                <div className="flex flex-col gap-y-2">
                    <Label htmlFor={`${id}-name`} size="small" weight="plus">
                        {t('fields.title.label')}
                    </Label>
                    <Input
                        aria-invalid={isWrong}
                        className={CALM_WHEN_WRONG}
                        id={`${id}-name`}
                        onChange={({ target }) => {
                            setIsWrong(false);
                            setName(target.value);
                        }}
                        value={name}
                    />
                </div>
            )}
            {isWrong && (
                <Text role="alert" size="small" weight="plus">
                    {t(isCopy ? 'newDish.chooseFirst' : 'newDish.nameFirst')}
                </Text>
            )}
            <Text className="text-ui-fg-subtle" size="small">
                {t('newDish.draft')}
            </Text>
            <div>
                <Button isLoading={isSaving} type="submit">
                    {t('newDish.make')}
                </Button>
            </div>
        </form>
    );
}

export function NewDish() {
    const [isOpen, setIsOpen] = useState(false);
    const navigate = useNavigate();
    const { t } = useTranslation('catalogue');
    return (
        <FocusModal onOpenChange={setIsOpen} open={isOpen}>
            <FocusModal.Trigger asChild>
                <Button size="small" type="button">
                    {t('newDish.title')}
                </Button>
            </FocusModal.Trigger>
            <FocusModal.Content aria-describedby={undefined}>
                <FocusModal.Header>
                    <FocusModal.Title>{t('newDish.title')}</FocusModal.Title>
                </FocusModal.Header>
                <FocusModal.Body className="flex justify-center overflow-y-auto px-6 py-10">
                    <NewDishForm
                        onMade={(productId) => {
                            setIsOpen(false);
                            void navigate(`/products/${productId}`);
                        }}
                    />
                </FocusModal.Body>
            </FocusModal.Content>
        </FocusModal>
    );
}
