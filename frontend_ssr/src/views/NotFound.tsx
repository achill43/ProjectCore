import React from "react";
import Link from "next/link";
import { CarMissingWheel } from "../components/blueprints/Blueprints";
import ui from "../components/ui/ui.module.scss";
import styles from "./NotFound.module.scss";

const NotFound: React.FC = () => {
  return (
    <div className={`${ui.page} ${styles.page}`}>
      <figure className={`${ui.blueprint} ${styles.figure}`}>
        <div className={ui.blueprintCaption}>
          <span>Помилка 404</span>
          <span>Деталь не знайдено</span>
        </div>
        <CarMissingWheel className={styles.drawing} title="Креслення авто без заднього колеса" />
      </figure>

      <div className={styles.text}>
        <h1 className={styles.title}>Такої сторінки не існує</h1>
        <p className={ui.lead}>
          Можливо, посилання застаріло або в адресі є помилка. Почніть з головної.
        </p>
        <div className={styles.actions}>
          <Link href="/" className={`${ui.btn} ${ui.btnPrimary}`}>
            На головну
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
