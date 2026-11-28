import Link from "next/link";
import AccountForm from "./account-form";

export default function ConnexionPage() {
  return <main className="account-page"><Link href="/decouvrir" className="account-back">← Retour à la découverte</Link><section className="account-panel"><p className="account-kicker">VERSENOVA</p><h1>Votre espace, à votre rythme.</h1><p className="account-intro">Crée ton compte VerseNova ou connecte-toi pour retrouver ton espace personnel.</p><AccountForm /></section></main>;
}
