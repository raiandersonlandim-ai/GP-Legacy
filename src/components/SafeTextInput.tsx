import React, { useEffect, useRef, useState } from 'react';

interface SafeTextInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'value' | 'onChange' | 'dir' | 'type'
  > {
  value: string;
  onValueChange: (nextValue: string) => void;
  numericOnly?: boolean;
  fallbackOnBlur?: string;
  type?: 'text' | 'email' | 'password';
}

/**
 * Controlled-sync text input engineered to guarantee strict Left-to-Right (LTR) cursor order,
 * full dead-key accent / IME composition support (á, ã, ç, ê...), Backspace/Delete accuracy,
 * mid-string editing without caret jumping to index 0, and isolation from global racing keybinds.
 */
export const SafeTextInput: React.FC<SafeTextInputProps> = ({
  value,
  onValueChange,
  numericOnly = false,
  fallbackOnBlur,
  type = 'text',
  className = '',
  style,
  onBlur,
  onFocus,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  maxLength,
  ...rest
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const composingRef = useRef(false);
  const focusedRef = useRef(false);
  const lastEmittedRef = useRef<string>(value ?? '');
  const [draftValue, setDraftValue] = useState<string>(value ?? '');

  // Only resync local draft when parent value genuinely changes externally (e.g. reset or mode switch)
  useEffect(() => {
    const incoming = value ?? '';
    if (incoming === lastEmittedRef.current) return;
    lastEmittedRef.current = incoming;
    if (!composingRef.current) {
      setDraftValue(incoming);
    }
  }, [value]);

  const applyFilter = (raw: string): string => {
    let next = raw;
    if (numericOnly) {
      next = next.replace(/\D/g, '');
    }
    if (typeof maxLength === 'number' && maxLength > 0 && next.length > maxLength) {
      next = next.slice(0, maxLength);
    }
    return next;
  };

  const commitChange = (nextVal: string) => {
    lastEmittedRef.current = nextVal;
    setDraftValue(nextVal);
    onValueChange(nextVal);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const raw = el.value;

    if (composingRef.current) {
      setDraftValue(raw);
      if (!numericOnly) {
        const filteredDuringComp = applyFilter(raw);
        lastEmittedRef.current = filteredDuringComp;
        onValueChange(filteredDuringComp);
      }
      return;
    }

    const filtered = applyFilter(raw);
    if (filtered !== raw) {
      const selStart = el.selectionStart ?? filtered.length;
      const validBeforeCursor = applyFilter(raw.slice(0, selStart)).length;
      commitChange(filtered);
      window.requestAnimationFrame(() => {
        if (inputRef.current && document.activeElement === inputRef.current) {
          try {
            inputRef.current.setSelectionRange(validBeforeCursor, validBeforeCursor);
          } catch {
            // Selection range not supported on some input types
          }
        }
      });
      return;
    }

    commitChange(filtered);
  };

  const handleCompositionStart = () => {
    composingRef.current = true;
  };

  const handleCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    composingRef.current = false;
    const filtered = applyFilter(e.currentTarget.value);
    commitChange(filtered);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    focusedRef.current = true;
    onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    focusedRef.current = false;
    composingRef.current = false;
    let finalVal = applyFilter(e.currentTarget.value);
    if (fallbackOnBlur !== undefined && finalVal.length === 0) {
      finalVal = fallbackOnBlur;
    }
    if (finalVal !== lastEmittedRef.current || finalVal !== draftValue) {
      commitChange(finalVal);
    }
    onBlur?.(e);
  };

  return (
    <input
      {...rest}
      ref={inputRef}
      type={type}
      dir="ltr"
      lang="pt-BR"
      value={draftValue}
      maxLength={maxLength}
      onChange={handleChange}
      onCompositionStart={handleCompositionStart}
      onCompositionEnd={handleCompositionEnd}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          composingRef.current = false;
          const liveVal = applyFilter(e.currentTarget.value);
          if (liveVal !== lastEmittedRef.current || liveVal !== draftValue) {
            commitChange(liveVal);
          }
        }
        onKeyDown?.(e);
      }}
      onKeyUp={(e) => {
        e.stopPropagation();
        onKeyUp?.(e);
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        onPointerDown?.(e);
      }}
      style={{
        direction: 'ltr',
        unicodeBidi: 'isolate',
        textAlign: 'left',
        userSelect: 'text',
        WebkitUserSelect: 'text',
        ...style,
      }}
      className={className}
    />
  );
};
