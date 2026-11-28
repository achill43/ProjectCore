import React from "react";
import Link from "next/link";
import { CarSide } from "./blueprints/Blueprints";
import styles from "./Footer.module.scss";

const Footer: React.FC = () => {
  return (
    <footer className={styles.footer}>
      <CarSide className={styles.drawing} />
      <div className={styles.inner}>
        <div className={styles.columns}>
          <div className={styles.about}>
            <Link href="/" className={styles.brand} aria-label="STO.ua — на головну">
              <span className={styles.logo}>
                <i className="bi bi-wrench-adjustable" aria-hidden="true"></i>
              </span>
              <span className={styles.brandName}>STO.UA</span>
            </Link>
            <p className={styles.text}>
              Маркетплейс СТО, шиномонтажів і гаражів України. Працюємо з 2026.
            </p>
          </div>

          <nav aria-label="Меню в підвалі" className={styles.column}>
            <h2 className={styles.heading}>Меню</h2>
            <Link href="/" className={styles.link}>Головна</Link>
          </nav>

          <div className={styles.column}>
            <h2 className={styles.heading}>Контакти</h2>
            <a href="tel:+380638247809" className={styles.link}>
              <i className="bi bi-telephone" aria-hidden="true"></i>+380 63 824 78 09
            </a>
            <a href="mailto:info@sto.ua" className={styles.link}>
              <i className="bi bi-envelope" aria-hidden="true"></i>info@sto.ua
            </a>
            <span className={styles.link}>
              <i className="bi bi-geo-alt" aria-hidden="true"></i>м. Вінниця, вул. Степана Бандери, 9
            </span>
          </div>
        </div>

        <div className={styles.bottom}>
          <span>© 2026 STO.ua</span>
          <span>Зроблено в Україні</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
