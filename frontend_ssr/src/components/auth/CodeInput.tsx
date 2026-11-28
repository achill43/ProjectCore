"use client";

import React, { useRef } from "react";
import styles from "./CodeInput.module.scss";

interface CodeInputProps {
  // The digits typed so far, at most `length` of them.
  value: string;
  onChange: (value: string) => void;
  length?: number;
  invalid?: boolean;
  describedBy?: string;
}

/**
 * A one-time code as separate boxes, one digit each. Typing moves to the next
 * box, Backspace to the previous one, and a pasted code fills them all.
 */
const CodeInput: React.FC<CodeInputProps> = ({
  value,
  onChange,
  length = 6,
  invalid = false,
  describedBy,
}) => {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, index) => value[index] ?? "");

  const focusBox = (index: number) => {
    inputs.current[Math.max(0, Math.min(length - 1, index))]?.focus();
  };

  const setDigit = (index: number, digit: string) => {
    const next = digits.slice();
    next[index] = digit;
    // Boxes after the first empty one are dropped, so the code stays contiguous.
    onChange(next.join("").slice(0, length));
  };

  const handleChange = (index: number, event: React.ChangeEvent<HTMLInputElement>) => {
    const typed = event.target.value.replace(/\D/g, "");
    if (!typed) {
      setDigit(index, "");
      return;
    }
    if (typed.length > 1) {
      // Autofill or a fast typist put several digits into one box.
      const merged = (value.slice(0, index) + typed).slice(0, length);
      onChange(merged);
      focusBox(merged.length);
      return;
    }
    setDigit(index, typed);
    focusBox(index + 1);
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      setDigit(index - 1, "");
      focusBox(index - 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) {
      return;
    }
    event.preventDefault();
    onChange(pasted);
    focusBox(pasted.length);
  };

  return (
    <div className={styles.boxes}>
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            inputs.current[index] = element;
          }}
          className={`${styles.box} ${invalid ? styles.invalid : ""}`}
          inputMode="numeric"
          // Lets phones offer the code from the message on the first box.
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={length}
          value={digit}
          aria-label={`Цифра ${index + 1}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          onFocus={(event) => event.target.select()}
        />
      ))}
    </div>
  );
};

export default CodeInput;
