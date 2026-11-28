"use client";

import React, { useState, useEffect, useRef } from "react";
import api from "../api/axios";
import { describeError } from "../api/errors";
import { IMAGE_UPLOAD_TIMEOUT_MS } from "../api/files";
import ProfilePhoto from "./ProfilePhoto";
import Dialog from "./ui/Dialog";
import ui from "./ui/ui.module.scss";
import styles from "./ProfileFormModal.module.scss";
import type { UserProfile, UserProfileResponse } from "../views/Profile";
import { UserType, USER_TYPE_LABELS, SELECTABLE_USER_TYPES } from "../utils/userTypes";
import { IMAGE_ACCEPT, IMAGE_HINT, validateImageFile } from "../utils/images";
import { initials } from "../utils/format";

// What each account type is for, under its name on the option card.
const USER_TYPE_NOTES: Partial<Record<UserType, string>> = {
  user: "Шукаю сервіс для свого авто",
  sto: "Додаю свої сервіси та адреси",
};

interface ProfileFormModalProps {
  // null creates the profile; otherwise this one is edited.
  profile: UserProfile | null;
  userId: number;
  // Must be stable (useCallback): the Esc listener is re-attached when it changes.
  onClose: () => void;
  onSaved: (profile: UserProfile) => void;
}

const ProfileFormModal: React.FC<ProfileFormModalProps> = ({
  profile,
  userId,
  onClose,
  onSaved,
}) => {
  const [formData, setFormData] = useState({
    first_name: profile?.first_name ?? "",
    last_name: profile?.last_name ?? "",
    email: profile?.email ?? "",
  });
  const [userType, setUserType] = useState<UserType>(profile?.user_type ?? "user");
  // The picked file and a local URL to preview it before it is saved.
  const [photo, setPhoto] = useState<{ file: File; previewUrl: string } | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Frees the preview once another file replaces it or the window closes.
  useEffect(() => {
    if (!photo) {
      return;
    }
    return () => URL.revokeObjectURL(photo.previewUrl);
  }, [photo]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      // The picker was cancelled: keep what was picked before.
      return;
    }
    const photoError = validateImageFile(file);
    if (photoError) {
      setError(photoError);
      // Dropped together with any earlier pick, so the empty input matches
      // what will be sent.
      e.target.value = "";
      setPhoto(null);
      return;
    }
    setError("");
    setPhoto({ file, previewUrl: URL.createObjectURL(file) });
  };

  const handlePhotoReset = () => {
    setPhoto(null);
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSaving(true);
    try {
      // multipart/form-data rather than JSON, because the photo is a file.
      const payload = new FormData();
      if (!profile) {
        payload.append("user_id", String(userId));
      }
      payload.append("first_name", formData.first_name);
      payload.append("last_name", formData.last_name);
      payload.append("email", formData.email);
      // Left out for an admin: the routes refuse "admin", and without the
      // field the backend keeps the current type.
      if (userType !== "admin") {
        payload.append("user_type", userType);
      }
      if (photo) {
        payload.append("photo", photo.file);
      }
      const config = {
        // Has to be set here: with the instance's JSON default, axios would
        // serialize the FormData into JSON. The browser then replaces it with
        // a header that carries the boundary.
        headers: { "Content-Type": "multipart/form-data" },
        timeout: IMAGE_UPLOAD_TIMEOUT_MS,
      };

      const response = profile
        ? await api.put<UserProfileResponse>("/users/user_profile/", payload, config)
        : await api.post<UserProfileResponse>("/users/user_profile/", payload, config);
      onSaved(response.data.user_profile);
    } catch (err) {
      setError(describeError(err, "Помилка при збереженні профілю."));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      titleId="profile-form-title"
      title={profile ? "Редагування профілю" : "Створення профілю"}
      eyebrow="Ваш профіль"
      onClose={onClose}
      onSubmit={handleSubmit}
      size="md"
      footer={
        <>
          <button type="button" className={`${ui.btn} ${ui.btnSecondary}`} onClick={onClose}>
            Скасувати
          </button>
          <button type="submit" className={`${ui.btn} ${ui.btnPrimary}`} disabled={isSaving}>
            <i className="bi bi-check2" aria-hidden="true"></i>
            {isSaving ? "Збереження..." : "Зберегти профіль"}
          </button>
        </>
      }
    >
      {error && (
        <div className={`${ui.alert} ${ui.alertError}`} role="alert">
          <i className="bi bi-exclamation-circle" aria-hidden="true"></i>
          <span>{error}</span>
        </div>
      )}

      <div className={styles.photoRow}>
        <ProfilePhoto
          src={photo?.previewUrl ?? profile?.photo_url ?? null}
          initials={initials(formData.first_name, formData.last_name)}
          size="md"
        />
        <div className={styles.photoControls}>
          <span className={ui.label}>Фото профілю</span>
          <div className={ui.chips}>
            <label htmlFor="photo" className={`${ui.btn} ${ui.btnSecondary} ${ui.btnSm}`}>
              <i className="bi bi-camera" aria-hidden="true"></i>
              {photo || profile?.photo_url ? "Змінити фото" : "Завантажити фото"}
            </label>
            {photo && (
              <button
                type="button"
                className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
                onClick={handlePhotoReset}
              >
                Скасувати вибір
              </button>
            )}
          </div>
          <input
            ref={photoInputRef}
            type="file"
            id="photo"
            name="photo"
            accept={IMAGE_ACCEPT}
            className={ui.visuallyHidden}
            onChange={handlePhotoChange}
          />
          <span className={ui.help}>{IMAGE_HINT}</span>
        </div>
      </div>

      <div className={styles.grid2}>
        <div className={ui.field}>
          <label htmlFor="first_name" className={ui.label}>
            Ім&apos;я
          </label>
          <input
            type="text"
            id="first_name"
            name="first_name"
            autoComplete="given-name"
            className={ui.input}
            value={formData.first_name}
            onChange={handleChange}
            required
          />
        </div>
        <div className={ui.field}>
          <label htmlFor="last_name" className={ui.label}>
            Прізвище
          </label>
          <input
            type="text"
            id="last_name"
            name="last_name"
            autoComplete="family-name"
            className={ui.input}
            value={formData.last_name}
            onChange={handleChange}
            required
          />
        </div>
      </div>

      <div className={ui.field}>
        <label htmlFor="email" className={ui.label}>
          Email
        </label>
        <input
          type="email"
          id="email"
          name="email"
          autoComplete="email"
          placeholder="name@example.com"
          className={ui.input}
          value={formData.email}
          onChange={handleChange}
          required
        />
      </div>

      <fieldset className={`${ui.field} ${styles.plainFieldset}`}>
        <legend className={ui.label}>Тип акаунта</legend>
        {userType === "admin" ? (
          // Granted, not chosen, so there is nothing to pick here.
          <p className={styles.note}>{USER_TYPE_LABELS.admin}</p>
        ) : (
          <div className={styles.options}>
            {SELECTABLE_USER_TYPES.map((type) => (
              <label
                key={type}
                className={`${styles.option} ${userType === type ? styles.optionSelected : ""}`}
              >
                <input
                  type="radio"
                  name="user_type"
                  value={type}
                  checked={userType === type}
                  onChange={() => setUserType(type)}
                />
                <span className={styles.optionText}>
                  <b>{USER_TYPE_LABELS[type]}</b>
                  <span>{USER_TYPE_NOTES[type]}</span>
                </span>
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </Dialog>
  );
};

export default ProfileFormModal;
