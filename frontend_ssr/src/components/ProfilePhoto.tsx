"use client";

import React from "react";
import { fileUrl } from "../api/files";
import styles from "./ProfilePhoto.module.scss";

interface ProfilePhotoProps {
  // A stored photo_url ("/files/…"), a local preview ("blob:…") or none.
  src: string | null;
  // Shown on the orange circle when there is no photo; an icon otherwise.
  initials?: string;
  size?: "md" | "lg";
}

const ProfilePhoto: React.FC<ProfilePhotoProps> = ({ src, initials, size = "md" }) => {
  const className = `${styles.photo} ${styles[size]}`;
  if (!src) {
    return (
      <span className={`${className} ${styles.placeholder}`} role="img" aria-label="Фото профілю">
        {initials ? initials : <i className="bi bi-person" aria-hidden="true"></i>}
      </span>
    );
  }
  return <img src={fileUrl(src)} alt="Фото профілю" className={className} />;
};

export default ProfilePhoto;
