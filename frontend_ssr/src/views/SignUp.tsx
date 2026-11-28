"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "../api/axios";
import { describeError } from "../api/errors";
import { formatPhoneNumber, stripPhoneNumberMask } from "../utils/phone";
import AuthShell, { AuthSteps } from "../components/auth/AuthShell";
import PasswordInput from "../components/auth/PasswordInput";
import { CarTop } from "../components/blueprints/Blueprints";
import ui from "../components/ui/ui.module.scss";
import styles from "./AuthForm.module.scss";

const SignUp: React.FC = () => {
  const router = useRouter();
  const [formData, setFormData] = useState({
    phone_number: "",
    password: "",
    r_password: "",
  });
  const [mismatch, setMismatch] = useState(false);
  const [error, setError] = useState("");
  // Кожна реєстрація надсилає платний код у Telegram, тож повторне
  // натискання, поки запит іде, нічого не відправляє.
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const formattedValue = name === "phone_number" ? formatPhoneNumber(value) : value;
    setFormData((prev) => ({ ...prev, [name]: formattedValue }));
    // The mismatch message goes once the user starts fixing either password.
    if (name === "password" || name === "r_password") {
      setMismatch(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }
    setError("");
    if (formData.password !== formData.r_password) {
      setMismatch(true);
      return;
    }
    const phoneNumber = stripPhoneNumberMask(formData.phone_number);
    setIsSubmitting(true);
    try {
      await api.post("/users/sign_up/", {
        phone_number: phoneNumber,
        password: formData.password,
        r_password: formData.r_password,
      });
      // Carry the number over so the confirmation form is prefilled and the
      // user does not retype what they just entered.
      const query = new URLSearchParams({ phone_number: phoneNumber });
      router.push(`/confirm_phone?${query.toString()}`);
    } catch (err) {
      setError(describeError(err, "Не вдалося зареєструватися."));
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      sheet="02"
      heading="Створіть акаунт"
      drawing={<CarTop title="Креслення легкового авто, вид зверху, з розмірами" />}
      aside={
        <AuthSteps
          steps={[
            { title: "Номер і пароль", note: "Зараз", state: "current" },
            { title: "Код із Telegram", note: "Підтвердження номера", state: "next" },
          ]}
        />
      }
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.head}>
          <span className={ui.eyebrow}>Крок 1 з 2</span>
          <h1 className={styles.title}>Реєстрація</h1>
        </div>

        {error && (
          <div className={`${ui.alert} ${ui.alertError}`} role="alert">
            <i className="bi bi-exclamation-circle" aria-hidden="true"></i>
            <span>{error}</span>
          </div>
        )}

        <div className={ui.field}>
          <label htmlFor="phone_number" className={ui.label}>
            Номер телефону
          </label>
          <input
            type="tel"
            id="phone_number"
            name="phone_number"
            placeholder="+380 XX XXX XX XX"
            autoComplete="tel"
            maxLength={17}
            className={`${ui.input} ${styles.phoneInput}`}
            value={formData.phone_number}
            onChange={handleChange}
            required
          />
        </div>

        <div className={ui.field}>
          <label htmlFor="password" className={ui.label}>
            Пароль
          </label>
          <PasswordInput
            id="password"
            name="password"
            placeholder="Введіть пароль"
            autoComplete="new-password"
            value={formData.password}
            onChange={handleChange}
            required
          />
        </div>

        <div className={ui.field}>
          <label htmlFor="r_password" className={ui.label}>
            Повторіть пароль
          </label>
          <PasswordInput
            id="r_password"
            name="r_password"
            placeholder="Повторне введення пароля"
            autoComplete="new-password"
            value={formData.r_password}
            onChange={handleChange}
            invalid={mismatch}
            describedBy={mismatch ? "r_password-error" : undefined}
            required
          />
          {mismatch && (
            <span id="r_password-error" className={ui.fieldError}>
              <i className="bi bi-exclamation-circle" aria-hidden="true"></i>
              Паролі не збігаються
            </span>
          )}
        </div>

        <div className={styles.telegramNote}>
          <i className="bi bi-telegram" aria-hidden="true"></i>
          <span>Ми надішлемо 6-значний код підтвердження в Telegram на цей номер.</span>
        </div>

        <button
          type="submit"
          className={`${ui.btn} ${ui.btnPrimary} ${styles.submit}`}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Надсилаємо код..." : "Зареєструватися"}
        </button>

        <p className={styles.footer}>
          Вже є акаунт? <Link href="/sign_in">Увійти</Link>
        </p>
      </form>
    </AuthShell>
  );
};

export default SignUp;
