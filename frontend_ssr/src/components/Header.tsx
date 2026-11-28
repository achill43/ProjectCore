"use client";

import React from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import { RootState } from "../store";
import NavLink from "./NavLink";
import ui from "./ui/ui.module.scss";
import styles from "./Header.module.scss";

interface MenuLink {
  href: string;
  label: string;
  // Shown only to a signed-in user.
  private?: boolean;
}

const MENU: MenuLink[] = [
  { href: "/", label: "Головна" },
];

const Header: React.FC = () => {
  const session = useSelector((state: RootState) => state.auth.session);
  // The server cannot see the stored session, so the account links wait for
  // it to be restored instead of flashing "Вхід" to a signed-in user.
  const hydrated = useSelector((state: RootState) => state.auth.hydrated);

  const links = MENU.filter((link) => !link.private || (hydrated && session));

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="STO.ua — на головну">
          <span className={styles.logo}>
            <i className="bi bi-wrench-adjustable" aria-hidden="true"></i>
          </span>
          <span className={styles.brandText}>
            <span className={styles.brandName}>STO.UA</span>
            <span className={styles.brandTag}>Маркетплейс СТО</span>
          </span>
        </Link>

        <nav aria-label="Головне меню" className={styles.nav}>
          {links.map((link) => (
            <NavLink
              key={link.href}
              href={link.href}
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        {hydrated && !session && (
          <div className={styles.account}>
            <Link href="/sign_in" className={`${ui.btn} ${ui.btnSecondary} ${ui.btnSm} ${styles.accountBtn}`}>
              Вхід
            </Link>
            <Link href="/sign_up" className={`${ui.btn} ${ui.btnPrimary} ${ui.btnSm} ${styles.accountBtn}`}>
              Реєстрація
            </Link>
          </div>
        )}

        {hydrated && session && (
          <NavLink
            href="/profile"
            className={({ isActive }) =>
              `${styles.profile} ${isActive ? styles.profileActive : ""}`
            }
          >
            <span className={styles.avatar} aria-hidden="true">
              <i className="bi bi-person"></i>
            </span>
            Профіль
          </NavLink>
        )}
      </div>
    </header>
  );
};

export default Header;
