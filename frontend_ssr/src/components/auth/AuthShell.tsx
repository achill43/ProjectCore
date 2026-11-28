import React from "react";
import ui from "../ui/ui.module.scss";
import styles from "./AuthShell.module.scss";

interface AuthShellProps {
  // The drawing sheet's number in the corner: "01", "02"…
  sheet: string;
  heading: string;
  drawing: React.ReactNode;
  // Under the drawing, such as the sign-up steps.
  aside?: React.ReactNode;
  children: React.ReactNode;
}

/** The sign-in, sign-up and confirmation screens: a blueprint beside the form. */
const AuthShell: React.FC<AuthShellProps> = ({ sheet, heading, drawing, aside, children }) => (
  <div className={`${ui.page} ${styles.page}`}>
    <div className={`${ui.cardRaised} ${styles.shell}`}>
      <div className={styles.panel}>
        <div className={ui.blueprintCaption}>
          <span>STO.UA / Акаунт</span>
          <span>Аркуш {sheet}</span>
        </div>
        <h2 className={styles.heading}>{heading}</h2>
        <div className={styles.drawing}>{drawing}</div>
        {aside && <div className={styles.aside}>{aside}</div>}
      </div>
      <div className={styles.formSide}>{children}</div>
    </div>
  </div>
);

export default AuthShell;

interface Step {
  title: string;
  note: string;
  state: "done" | "current" | "next";
}

/** The two sign-up steps: number and password, then the Telegram code. */
export const AuthSteps: React.FC<{ steps: Step[] }> = ({ steps }) => (
  <ol className={styles.steps}>
    {steps.map((step, index) => (
      <li key={step.title} aria-current={step.state === "current" ? "step" : undefined}>
        <span className={`${styles.stepMark} ${styles[step.state]}`} aria-hidden="true">
          {step.state === "done" ? (
            <i className="bi bi-check-lg"></i>
          ) : (
            String(index + 1).padStart(2, "0")
          )}
        </span>
        <span className={styles.stepText}>
          <b>{step.title}</b>
          <span>{step.note}</span>
        </span>
      </li>
    ))}
  </ol>
);
