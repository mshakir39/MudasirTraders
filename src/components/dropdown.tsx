import React, {
  ChangeEvent,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import { ChevronDown } from 'lucide-react';

export interface DropdownOption {
  label: string;
  value: string | number;
  icon?: ReactNode;
}

interface DropdownProps
  extends Omit<
    SelectHTMLAttributes<HTMLSelectElement>,
    'value' | 'defaultValue' | 'onChange' | 'onSelect'
  > {
  options?: DropdownOption[];
  placeholder?: string;
  defaultValue?: string | number;
  value?: DropdownOption | string | number | null;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
  onSelect?: (option: DropdownOption) => void;
  variant?: 'default' | 'compact' | 'overlay';
  children?: ReactNode;
}

const Dropdown: React.FC<DropdownProps> = ({
  options,
  placeholder,
  defaultValue,
  value,
  onChange,
  onSelect,
  variant = 'default',
  className = '',
  children,
  ...selectProps
}) => {
  const resolvedValue =
    value && typeof value === 'object' ? value.value : value;
  const defaultOption = options?.find(
    (option) =>
      String(option.value) === String(defaultValue ?? '') ||
      option.label === String(defaultValue ?? '')
  );
  const resolvedDefaultValue =
    defaultValue === undefined
      ? undefined
      : String(defaultOption?.value ?? defaultValue);

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    onChange?.(event);
    const selectedOption = options?.find(
      (option) => String(option.value) === event.currentTarget.value
    );
    if (selectedOption) onSelect?.(selectedOption);
  };

  const variantClasses = {
    default:
      'h-11 rounded-xl border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100',
    compact:
      'h-9 rounded-lg border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 shadow-sm hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 sm:text-sm',
    overlay:
      'h-8 rounded-lg border-white/20 bg-slate-950/75 px-3 py-1.5 text-xs text-white shadow-md hover:bg-slate-950/90 focus:border-white/50 focus:ring-2 focus:ring-white/40',
  };

  return (
    <div className={`relative w-full ${className}`}>
      <select
        {...selectProps}
        value={
          resolvedValue === undefined ? undefined : String(resolvedValue ?? '')
        }
        defaultValue={
          resolvedValue === undefined ? resolvedDefaultValue : undefined
        }
        onChange={handleChange}
        className={`block w-full appearance-none border pr-10 font-medium outline-none transition duration-150 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 ${variantClasses[variant]}`}
      >
        {placeholder !== undefined && <option value=''>{placeholder}</option>}
        {options?.map((option) => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
        {children}
      </select>
      <ChevronDown
        aria-hidden='true'
        className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 ${variant === 'overlay' ? 'text-white/80' : 'text-slate-400'}`}
      />
    </div>
  );
};

export default Dropdown;
