"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RootState } from "../store";
import { User, clearAuthData } from "../store/authSlice";
import api from "../api/axios";
import ProfileFormModal from "../components/ProfileFormModal";
import ProfilePhoto from "../components/ProfilePhoto";
import { formatPhoneNumber } from "../utils/phone";
import { initials } from "../utils/format";
import { UserType, USER_TYPE_LABELS } from "../utils/userTypes";
import ui from "../components/ui/ui.module.scss";
import styles from "./Profile.module.scss";

export interface UserProfile {
  id: number;
  user_id: number;
  first_name: string;
  last_name: string;
  email: string;
  user_type: UserType;
  photo_url: string | null;
}

export interface UserProfileResponse {
  user_profile: UserProfile;
}

export interface CurrentUserProfileResponse {
  // Without a profile the backend still answers 200, with an empty one whose
  // id is null.
  user_profile: Omit<UserProfile, "id"> & { id: number | null };
}

const Profile: React.FC = () => {
  const session = useSelector((state: RootState) => state.auth.session);
  const currentUser: User | null = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const router = useRouter();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [globalError, setGlobalError] = useState("");

  const handleLogout = () => {
    // clearAuthData wipes the Redux state and drops the "auth" entry from
    // localStorage, so the session cannot be restored on the next load.
    dispatch(clearAuthData());
    // replace: the profile page is gone once signed out, so Back should not
    // return to it.
    router.replace("/");
  };

  useEffect(() => {
    const fetchProfile = async () => {
      if (!session || !currentUser) {
        setIsLoading(false);
        return;
      }
      try {
        const response = await api.get<CurrentUserProfileResponse>("/users/user_profile/");
        const fetched = response.data.user_profile;
        setProfile(fetched.id === null ? null : { ...fetched, id: fetched.id });
      } catch (error: any) {
        if (error.response && error.response.status !== 400) {
          console.error("❌ Error fetching profile:", error.response.data);
          setGlobalError("Не вдалося завантажити профіль.");
        } else if (!error.response) {
          console.error("❌ Error fetching profile:", error);
          setGlobalError("Не вдалося з'єднатися з сервером.");
        }
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, [session, currentUser]);

  // Stable, because the dialog re-attaches its Esc listener when it changes.
  const closeForm = useCallback(() => setIsFormOpen(false), []);

  const handleSaved = (saved: UserProfile) => {
    setProfile(saved);
    setIsFormOpen(false);
  };

  if (!session || !currentUser) {
    return (
      <div className={ui.page}>
        <h1 className={ui.pageTitle}>Профіль</h1>
        <div className={`${ui.alert} ${ui.alertWarn} ${styles.signedOut}`}>
          <i className="bi bi-info-circle" aria-hidden="true"></i>
          <span>
            Щоб переглянути або створити профіль, спочатку{" "}
            <Link href="/sign_in">увійдіть у систему</Link>.
          </span>
        </div>
      </div>
    );
  }

  const fullName = profile ? `${profile.first_name} ${profile.last_name}`.trim() : "";

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <h1 className={ui.pageTitle}>Профіль</h1>
        {profile && (
          <span className={ui.monoLabel}>Акаунт · {USER_TYPE_LABELS[profile.user_type]}</span>
        )}
      </div>

      {globalError && (
        <div className={`${ui.alert} ${ui.alertError} ${styles.error}`} role="alert">
          <i className="bi bi-exclamation-circle" aria-hidden="true"></i>
          <span>{globalError}</span>
        </div>
      )}

      {isLoading ? (
        <p className={ui.state}>Завантаження...</p>
      ) : (
        <div className={styles.layout}>
          <section aria-label="Коротко про вас" className={`${ui.cardRaised} ${styles.summary}`}>
            <div className={styles.summaryTop}>
              <div className={styles.photoWrap}>
                <ProfilePhoto
                  src={profile?.photo_url ?? null}
                  initials={profile ? initials(profile.first_name, profile.last_name) : undefined}
                  size="lg"
                />
                <button
                  type="button"
                  className={styles.photoEdit}
                  aria-label="Змінити фото"
                  onClick={() => setIsFormOpen(true)}
                >
                  <i className="bi bi-pencil" aria-hidden="true"></i>
                </button>
              </div>
              <div className={styles.identity}>
                <h2 className={styles.name}>{fullName || "Профіль не заповнено"}</h2>
                <span className={styles.phone}>{formatPhoneNumber(currentUser.phone_number)}</span>
              </div>
            </div>
            <div className={styles.summaryActions}>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnDark}`}
                onClick={() => setIsFormOpen(true)}
              >
                <i className={`bi ${profile ? "bi-pencil" : "bi-person-plus"}`} aria-hidden="true"></i>
                {profile ? "Редагувати профіль" : "Заповнити профіль"}
              </button>
              <button type="button" className={`${ui.btn} ${ui.btnDanger}`} onClick={handleLogout}>
                <i className="bi bi-box-arrow-right" aria-hidden="true"></i>
                Вийти
              </button>
            </div>
          </section>

          <div className={styles.details}>
            <section aria-labelledby="personal-title" className={`${ui.card} ${styles.personal}`}>
              <h2 id="personal-title" className={ui.sectionTitle}>
                Особисті дані
              </h2>
              {profile ? (
                <dl className={styles.facts}>
                  <div>
                    <dt>Ім’я</dt>
                    <dd>{profile.first_name}</dd>
                  </div>
                  <div>
                    <dt>Прізвище</dt>
                    <dd>{profile.last_name}</dd>
                  </div>
                  <div>
                    <dt>Номер телефону</dt>
                    <dd>{formatPhoneNumber(currentUser.phone_number)}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{profile.email}</dd>
                  </div>
                  <div>
                    <dt>Тип користувача</dt>
                    <dd>{USER_TYPE_LABELS[profile.user_type]}</dd>
                  </div>
                </dl>
              ) : (
                <div className={styles.emptyProfile}>
                  <p>Профіль ще не заповнено. Додайте ім’я, email та адресу.</p>
                  <button
                    type="button"
                    className={`${ui.btn} ${ui.btnPrimary}`}
                    onClick={() => setIsFormOpen(true)}
                  >
                    Заповнити профіль
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {isFormOpen && (
        <ProfileFormModal
          profile={profile}
          userId={currentUser.id}
          onClose={closeForm}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};

export default Profile;
