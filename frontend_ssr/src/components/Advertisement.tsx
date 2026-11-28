import React from 'react';
// Link, not NavLink: NavLink adds the global .active class when the target
// matches the current route, which paints a green underline on the button.
import Link from "next/link";
import styles from "./Advertisement.module.scss";

interface AdvertisementProps {
    title?: string;
    description?: string;
    image?: string;
    icon?: string;
    link?: string;
}

const Advertisement: React.FC<AdvertisementProps> = ({
    title = "Назва сервісу",
    description = "Опис сервісу. This is a wider card with supporting text in additional content. This content is a little bit longer.",
    image = "https://placehold.co/600x400/png",
    icon = "bi-car-front-fill",
    link = "/",
}) => {
    return (
        <div className={styles.card}>
            <div className={styles.imageWrapper}>
                <img src={image} className={styles.image} alt={title} />
            </div>
            <h5 className={styles.title}>
                <i className={`bi ${icon} ${styles.icon}`}></i>
                {title}
            </h5>
            <p className={styles.text}>{description}</p>
            <Link href={link} className={styles.button}>
                Переглянути
            </Link>
        </div>
    )
}

export default Advertisement
