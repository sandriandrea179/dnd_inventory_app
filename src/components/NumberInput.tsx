import React, { useEffect, useState } from 'react';

interface NumberInputProps {
  id?: string;
  className?: string;
  value: number;
  min: number;
  max: number;
  fallback?: number;
  onChange: (value: number) => void;
}

export function NumberInput({
  id,
  className = 'input',
  value,
  min,
  max,
  fallback,
  onChange,
}: NumberInputProps) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(String(value));
    }
  }, [value, focused]);

  const clamp = (n: number) => Math.max(min, Math.min(max, n));

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    setText(digitsOnly);
    if (digitsOnly !== '') {
      const parsed = Number.parseInt(digitsOnly, 10);
      if (!Number.isNaN(parsed)) {
        onChange(parsed);
      }
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const parsed = Number.parseInt(text, 10);
    const next = Number.isNaN(parsed) ? (fallback ?? min) : clamp(parsed);
    setText(String(next));
    onChange(next);
  };

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      className={className}
      value={text}
      onFocus={() => setFocused(true)}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
}
