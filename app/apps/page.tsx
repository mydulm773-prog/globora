"use client";

import Link from "next/link";
import { Search, Globe, Users, BriefcaseBusiness, BrainCircuit, AppWindow } from "lucide-react";
import styles from "./apps.module.css";

const apps = [
  {
    name: "GLOBORA Search",
    desc: "ওয়েব অনুসন্ধানের জন্য স্বতন্ত্র সার্চ অ্যাপ",
    icon: Search,
    href: "https://globora-search.vercel.app",
    active: true,
  },
  {
    name: "GLOBORA Browser",
    desc: "ওয়েব ব্রাউজিংয়ের জন্য স্বতন্ত্র অ্যাপ",
    icon: Globe,
    active: false,
  },
  {
    name: "GLOBORABook",
    desc: "সামাজিক যোগাযোগ, পোস্ট ও কমিউনিটি",
    icon: Users,
    href: "https://globorabook.vercel.app",
    active: true,
  },
  {
    name: "GLOBORADin",
    desc: "পেশাগত পরিচয়, সংযোগ ও চাকরি",
    icon: BriefcaseBusiness,
    href: "https://globoradin.vercel.app",
    active: true,
  },
  {
    name: "GLOBORA Office",
    desc: "ডকুমেন্ট, স্প্রেডশিট ও প্রেজেন্টেশন",
    icon: AppWindow,
    href: "https://globora-official.vercel.app",
    active: true,
  },
  {
    name: "GLOBORA AI",
    desc: "বাংলা ও ইংরেজি AI সহায়ক",
    icon: BrainCircuit,
    active: false,
  },
];

export default function AppsPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.logo}>
          <span className={styles.logoMark}>G</span>
          <span>GLOBORA</span>
        </Link>
        <div className={styles.headerRight}>
          <Link href="/" className={styles.homeLink}>Home</Link>
        </div>
      </header>

      <section className={styles.content}>
        <div className={styles.hero}>
          <div className={styles.heroLogo}>
            <span className={styles.blue}>G</span>
            <span className={styles.red}>L</span>
            <span className={styles.yellow}>O</span>
            <span className={styles.blue}>B</span>
            <span className={styles.green}>O</span>
            <span className={styles.red}>R</span>
            <span className={styles.blue}>A</span>
          </div>
          <h1>GLOBORA Apps</h1>
          <p>একটি মূল ব্র্যান্ডের অধীনে ছয়টি স্বতন্ত্র পণ্য।</p>
        </div>

        <div className={styles.sectionHeading}>
          <h2>আমাদের অ্যাপসমূহ</h2>
          <span>৬টি পণ্য</span>
        </div>

        <div className={styles.grid}>
          {apps.map((app, index) => {
            const Icon = app.icon;
            const card = (
              <div className={`${styles.appCard} ${!app.active ? styles.coming : ""}`}>
                <div className={`${styles.iconBox} ${styles["icon" + (index % 8)]}`}>
                  <Icon size={27} strokeWidth={1.8} />
                </div>
                <div className={styles.appName}>{app.name}</div>
                <div className={styles.description}>{app.desc}</div>
                {!app.active && <span className={styles.comingLabel}>প্রস্তুত হচ্ছে</span>}
              </div>
            );

            return app.active && app.href ? (
              <a
                href={app.href}
                className={styles.cardLink}
                key={app.name}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${app.name} খুলুন`}
              >
                {card}
              </a>
            ) : (
              <div className={styles.cardLink} key={app.name} aria-disabled="true">
                {card}
              </div>
            );
          })}
        </div>

        <footer className={styles.footer}>
          <span>GLOBORA</span> — Your World, Connected
        </footer>
      </section>
    </main>
  );
}
