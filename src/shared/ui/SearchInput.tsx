// src/shared/ui/SearchInput.tsx
// Reusable search input - <50 lines

import React from 'react';
import { FaSearch } from 'react-icons/fa';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  id?: string;
  autoComplete?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Enter search term...',
  name = 'search',
  disabled = false,
  className = '',
  inputClassName = '',
  id,
  autoComplete = 'off',
}) => {
  return (
    <div className={`flex-1 ${className}`}>
      <input
        type='text'
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete={autoComplete}
        className={`h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-base text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-secondary-100 ${inputClassName}`}
      />
    </div>
  );
};
