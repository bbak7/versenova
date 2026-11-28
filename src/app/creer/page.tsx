import { Suspense } from "react";
import PosterEditor from "./poster-editor";
import styles from "./poster-editor.module.css";

export default function CreerPage() {
  return (
    <Suspense fallback={<main className={styles.loading}>Préparation de l’atelier…</main>}>
      <PosterEditor />
    </Suspense>
  );
}
