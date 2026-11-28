"use client";

import React, { useState } from "react";
import ui from "../ui/ui.module.scss";
import styles from "./PasswordInput.module.scss";

interface PasswordInputProps {
  id: string;
  name: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  autoComplete: "current-password" | "new-password";
  invalid?: boolean;
  describedBy?: string;
  required?: boolean;
}

/** A password field with a button that shows what was typed. */
const PasswordInput: React.FC<PasswordInputProps> = ({
  id,
  name,
  value,
  onChange,
  placeholder,
  autoComplete,
  invalid = false,
  describedBy,
  required = false,
}) => {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className={styles.wrap}>
      <input
        id={id}
        name={name}
        type={isVisible ? "text" : "password"}
        className={`${ui.input} ${styles.input} ${invalid ? ui.inputInvalid : ""}`}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        required={required}
      />
      <button
        type="button"
        className={styles.toggle}
        aria-label={isVisible ? "Сховати пароль" : "Показати пароль"}
        aria-pressed={isVisible}
        onClick={() => setIsVisible((visible) => !visible)}
      >
        <i className={`bi ${isVisible ? "bi-eye-slash" : "bi-eye"}`} aria-hidden="true"></i>
      </button>
    </div>
  );
};

export default PasswordInput;
