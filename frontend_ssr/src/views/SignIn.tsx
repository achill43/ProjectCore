"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { setAuthData } from "../store/authSlice";
import api from "../api/axios";
import { describeError } from "../api/errors";
import { formatPhoneNumber, stripPhoneNumberMask } from "../utils/phone";
import AuthShell from "../components/auth/AuthShell";
import PasswordInput from "../components/auth/PasswordInput";
import { CarFront } from "../components/blueprints/Blueprints";
import ui from "../components/ui/ui.module.scss";
import styles from "./AuthForm.module.scss";

const SignIn: React.FC = () => {
  const router = useRouter();
  const dispatch = useDispatch();
  const [formData, setFormData] = useState({
    phone_number: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const formattedValue = name === "phone_number" ? formatPhoneNumber(value) : value;
    setFormData((prev) => ({ ...prev, [name]: formattedValue }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      const response = await api.post("/users/sign_in/", {
        ...formData,
        phone_number: stripPhoneNumberMask(formData.phone_number),
      });
      const { user, session } = response.data;
      dispatch(setAuthData({ user, session }));
      router.push("/profile");
    } catch (err) {
      setError(describeError(err, "Не вдалося увійти. Перевірте номер і пароль."));
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      sheet="01"
      heading="З поверненням"
      drawing={<CarFront title="Креслення легкового авто, вид спереду, з розмірами" />}
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.head}>
          <span className={ui.eyebrow}>Ваш акаунт</span>
          <h1 className={styles.title}>Вхід</h1>
          <p className={styles.subtitle}>Увійдіть за номером телефону та паролем.</p>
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
            placeholder="Введіть ваш пароль"
            autoComplete="current-password"
            value={formData.password}
            onChange={handleChange}
            required
          />
        </div>

        <button
          type="submit"
          className={`${ui.btn} ${ui.btnPrimary} ${styles.submit}`}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Входимо..." : "Увійти"}
        </button>

        <p className={styles.footer}>
          Ще немає акаунта? <Link href="/sign_up">Зареєструватися</Link>
        </p>
      </form>
    </AuthShell>
  );
};

export default SignIn;
