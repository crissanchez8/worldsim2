import { Select as BaseSelect } from '@base-ui/react/select';
import { cx } from '../cx';
import { Icon } from '../icons/Icon';
import css from './Field.module.css';
import type { Option } from './Segmented';

/** Elegir uno entre muchos. Con cinco o menos, mejor todos a la vista (Segmented o RadioList). */
export function Select<T extends string>({
  label,
  hint,
  options,
  value,
  onChange,
  disabled = false,
}: {
  readonly label: string;
  readonly hint?: string;
  readonly options: readonly Option<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly disabled?: boolean;
}) {
  return (
    <div className={css['field']}>
      <BaseSelect.Root
        value={value}
        disabled={disabled}
        items={options.map((o) => ({ value: o.value, label: o.label }))}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <BaseSelect.Label className={css['label']}>{label}</BaseSelect.Label>
        <BaseSelect.Trigger className={cx(css['input'], css['selectTrigger'])}>
          <BaseSelect.Value />
          <Icon name="chevronDown" />
        </BaseSelect.Trigger>
        <BaseSelect.Portal>
          <BaseSelect.Positioner
            alignItemWithTrigger={false}
            sideOffset={2}
            className={css['selectLayer']}
          >
            <BaseSelect.Popup className={css['selectPopup']}>
              <BaseSelect.List>
                {options.map((o) => (
                  <BaseSelect.Item
                    key={o.value}
                    value={o.value}
                    disabled={o.disabled ?? false}
                    className={css['selectItem']}
                  >
                    <span className={css['selectCheck']}>
                      <BaseSelect.ItemIndicator>
                        <Icon name="check" size={14} />
                      </BaseSelect.ItemIndicator>
                    </span>
                    <BaseSelect.ItemText>{o.label}</BaseSelect.ItemText>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
      {hint && <p className={css['hint']}>{hint}</p>}
    </div>
  );
}
