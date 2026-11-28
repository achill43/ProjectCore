"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { setAuthData } from "../store/authSlice";
import api from "../api/axios";
import { describeError } from "../api/errors";
import { formatPhoneNumber, stripPhoneNumberMask } from "../utils/phone";
import AuthShell, { AuthSteps } from "../components/auth/AuthShell";
import CodeInput from "../components/auth/CodeInput";
import PasswordInput from "../components/auth/PasswordInput";
import { Wheel } from "../components/blueprints/Blueprints";
import ui from "../components/ui/ui.module.scss";
import styles from "./AuthForm.module.scss";

// The backend's limits (CODE_LIFETIME, MAX_CODE_ATTEMPTS, CODE_RESEND_PAUSE).
const CODE_LENGTH = 6;
const RESEND_PAUSE_SECONDS = 60;

interface ConfirmPhoneNumberProps {
  // Passed by the sign-up page as ?phone_number=…. Empty when the page is
  // opened directly, in which case the field is typed by hand.
  initialPhoneNumber?: string;
}

const formatCountdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const ConfirmPhoneNumber: React.FC<ConfirmPhoneNumberProps> = ({ initialPhoneNumber = "" }) => {
  const router = useRouter();
  const dispatch = useDispatch();

  // Reformatted rather than trusted as-is, so the field matches the mask
  // whichever form the number arrives in.
  const [phoneNumber, setPhoneNumber] = useState(formatPhoneNumber(initialPhoneNumber));
  const [code, setCode] = useState("");
  // The password from sign-up. The server checks it with the code, so a code
  // that arrives after someone else signed the number up again does not
  // activate the account under their password.
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  // Coming from sign-up, a code was sent a moment ago: the server refuses
  // another one for the pause, so the button waits as long.
  const [resendIn, setResendIn] = useState(initialPhoneNumber ? RESEND_PAUSE_SECONDS : 0);

  useEffect(() => {
    if (resendIn <= 0) {
      return;
    }
    const timer = setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }
    setError("");
    setNotice("");
    if (code.length !== CODE_LENGTH) {
      setError(`Введіть усі ${CODE_LENGTH} цифр коду з Telegram.`);
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await api.post("/users/confirm_phone_number/", {
        phone_number: stripPhoneNumberMask(phoneNumber),
        one_time_code: code,
        password,
      });
      const { user, session } = response.data;
      dispatch(setAuthData({ user, session }));
      router.push("/profile");
    } catch (err) {
      setError(describeError(err, "Не вдалося підтвердити номер."));
      setIsSubmitting(false);
    }
  };

  // A new code is a repeated sign-up: for a number that was never confirmed
  // the server sends a fresh code and keeps this password.
  const handleResend = async () => {
    setError("");
    setNotice("");
    if (!stripPhoneNumberMask(phoneNumber) || !password) {
      setError("Щоб надіслати код ще раз, введіть номер телефону і пароль з реєстрації.");
      return;
    }
    setIsResending(true);
    try {
      await api.post("/users/sign_up/", {
        phone_number: stripPhoneNumberMask(phoneNumber),
        password,
        r_password: password,
      });
      setCode("");
      setNotice("Новий код надіслано в Telegram.");
      setResendIn(RESEND_PAUSE_SECONDS);
    } catch (err) {
      setError(describeError(err, "Не вдалося надіслати код ще раз."));
    } finally {
      setIsResending(false);
    }
  };

  const canResend = resendIn <= 0 && !isResending;

  return (
    <AuthShell
      sheet="03"
      heading="Перевірте Telegram"
      drawing={<Wheel title="Креслення колеса з диском, з розмірами" />}
      aside={
        <AuthSteps
          steps={[
            { title: "Номер і пароль", note: "Готово", state: "done" },
            { title: "Код із Telegram", note: "Зараз", state: "current" },
          ]}
        />
      }
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.head}>
          <span className={ui.eyebrow}>Крок 2 з 2</span>
          <h1 className={styles.title}>Підтвердження номера</h1>
          <p className={styles.subtitle}>Введіть код, який ми надіслали в Telegram.</p>
        </div>

        {error && (
          <div className={`${ui.alert} ${ui.alertError}`} role="alert">
            <i className="bi bi-exclamation-circle" aria-hidden="true"></i>
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className={`${ui.alert} ${ui.alertSuccess}`} role="status">
            <i className="bi bi-check-circle" aria-hidden="true"></i>
            <span>{notice}</span>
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
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(formatPhoneNumber(e.target.value))}
            required
          />
        </div>

        <fieldset className={ui.field}>
          <legend className={ui.label}>Код із Telegram</legend>
          <CodeInput value={code} onChange={setCode} length={CODE_LENGTH} describedBy="code-hint" />
          <span id="code-hint" className={ui.help}>
            Код дійсний 10 хвилин, на введення є 5 спроб.
          </span>
        </fieldset>

        <div className={ui.field}>
          <label htmlFor="password" className={ui.label}>
            Пароль
          </label>
          <PasswordInput
            id="password"
            name="password"
            placeholder="Пароль, вказаний під час реєстрації"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button
          type="submit"
          className={`${ui.btn} ${ui.btnPrimary} ${styles.submit}`}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Перевіряємо..." : "Підтвердити"}
        </button>

        <p className={styles.resend}>
          Не отримали код?{" "}
          <button
            type="button"
            className={styles.resendBtn}
            onClick={handleResend}
            disabled={!canResend}
          >
            {isResending
              ? "Надсилаємо..."
              : resendIn > 0
                ? `Надіслати ще раз через ${formatCountdown(resendIn)}`
                : "Надіслати ще раз"}
          </button>
        </p>
      </form>
    </AuthShell>
  );
};

export default ConfirmPhoneNumber;
