"use client";

import React from "react";
import { CarSide } from "../../components/blueprints/Blueprints";
import ui from "../../components/ui/ui.module.scss";
import styles from "./Home.module.scss";

const Home: React.FC = () => (
  <div className={styles.home}>
    <section className={styles.heroWrap}>
      <div className={`${ui.cardRaised} ${styles.hero}`}>
        <div className={styles.heroMain}>
          <div className={styles.heroMeta}>
            <span>Маркетплейс СТО</span>
            <span>Україна</span>
          </div>

          <figure className={`${ui.blueprint} ${styles.figure}`}>
            <span className={styles.sheetNumber} aria-hidden="true">01</span>
            <CarSide
              className={styles.figureDrawing}
              title="Креслення легкового авто, вид збоку, з розмірами"
            />
            <figcaption className={ui.blueprintCaption}>
              <span>Вид збоку · легковий авто</span>
              <span>Розміри в мм</span>
            </figcaption>
          </figure>

          <h1 className={styles.heroTitle}>Знайдіть майстра, якому довірите авто</h1>
        </div>
      </div>
    </section>
  </div>
);

export default Home;
