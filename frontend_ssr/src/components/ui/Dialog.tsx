"use client";

import React, { useEffect, useRef } from "react";
import styles from "./Dialog.module.scss";

interface DialogProps {
  // Ties the heading to the dialog for screen readers.
  titleId: string;
  title: React.ReactNode;
  // The small orange line above the title: the service or section it is about.
  eyebrow?: React.ReactNode;
  // Must be stable (useCallback): the Esc listener is re-attached when it changes.
  onClose: () => void;
  // Given, the panel is a <form> and the footer's submit button sends it.
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
}

// The shell every modal window shares: backdrop, panel, header with a close
// button, scrolling body and footer. Esc and a click on the backdrop close it.
const Dialog: React.FC<DialogProps> = ({
  titleId,
  title,
  eyebrow,
  onClose,
  onSubmit,
  footer,
  size = "md",
  children,
}) => {
  const panelRef = useRef<HTMLElement>(null);

  // Слухаємо на window, а не на document: поле всередині вікна, якому Esc
  // потрібен самому, може зупинити подію раніше, ніж вона дійде сюди.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    // Bootstrap's class: stops the page scrolling under the dialog.
    document.body.classList.add("modal-open");
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.classList.remove("modal-open");
    };
  }, [onClose]);

  // Focus moves into the dialog, so keyboard and screen-reader users start
  // inside it rather than on the page behind.
  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  const panelProps = {
    className: `${styles.panel} ${styles[size]}`,
    role: "dialog",
    "aria-modal": true,
    "aria-labelledby": titleId,
    tabIndex: -1,
  } as const;

  const content = (
    <>
      <div className={styles.header}>
        <div className={styles.heading}>
          {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
        </div>
        <button type="button" className={styles.close} aria-label="Закрити" onClick={onClose}>
          <i className="bi bi-x-lg" aria-hidden="true"></i>
        </button>
      </div>
      <div className={styles.body}>{children}</div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </>
  );

  return (
    <div
      className={styles.backdrop}
      // Клік по підкладці закриває вікно, але клік усередині — ні.
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      {onSubmit ? (
        <form
          {...panelProps}
          ref={panelRef as React.RefObject<HTMLFormElement>}
          onSubmit={onSubmit}
        >
          {content}
        </form>
      ) : (
        <section {...panelProps} ref={panelRef as React.RefObject<HTMLElement>}>
          {content}
        </section>
      )}
    </div>
  );
};

export default Dialog;
