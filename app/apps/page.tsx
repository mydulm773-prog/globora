"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Search, Globe, Mail, Map, HardDrive, Images, Languages,
  CalendarDays, Video, Newspaper, Users, MessageCircle,
  Play, Bell, UserRound, Compass, Cloud, X, Grid3X3
} from "lucide-react";
import styles from "./apps.module.css";

const apps = [
  { name: "Browser", desc: "Browse the web inside GLOBORA", icon: Globe, href: "/browser", active: true },
  { name: "Search", desc: "Search the web", icon: Search, href: "/", active: true },
  { name: "Feed", desc: "Connect with people", icon: Users, href: "/feed", active: true },
  { name: "Videos", desc: "Discover videos", icon: Play, href: "/videos", active: true },
  { name: "Video Search", desc: "Find videos online", icon: Video, href: "/search", active: true },
  { name: "Mail", desc: "Your email inbox", icon: Mail },
  { name: "Maps", desc: "Explore the world", icon: Map },
  { name: "Drive", desc: "Store your files", icon: HardDrive },
  { name: "Photos", desc: "Your photo library", icon: Images },
  { name: "Translate", desc: "Translate languages", icon: Languages },
  { name: "Calendar", desc: "Plan your schedule", icon: CalendarDays },
  { name: "Messenger", desc: "Chat with friends", icon: MessageCircle },
  { name: "Reels", desc: "Short videos", icon: Video },
  { name: "News", desc: "Explore the news", icon: Newspaper },
  { name: "Notifications", desc: "Stay updated", icon: Bell },
  { name: "Profile", desc: "Your GLOBORA profile", icon: UserRound },
  { name: "Cloud", desc: "Your cloud space", icon: Cloud },
  { name: "Explore", desc: "Discover more", icon: Compass },
];

export default function AppsPage() {
  const [query, setQuery] = useState("");

  const filteredApps = apps.filter((app) =>
    `${app.name} ${app.desc}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.logo}>
          <span className={styles.logoMark}>G</span>
          <span>GLOBORA</span>
        </Link>

        <div className={styles.headerRight}>
          <Link href="/" className={styles.homeLink}>Home</Link>
          <span className={styles.gridButton} aria-label="Apps">
            <Grid3X3 size={21} />
          </span>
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

          <h1>Global Apps</h1>
          <p>Everything you need, all in one place.</p>

          <div className={styles.searchBox}>
            <Search size={21} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your apps..."
              aria-label="Search apps"
            />
            {query && (
              <button onClick={() => setQuery("")} aria-label="Clear search">
                <X size={18} />
              </button>
            )}
          </div>
        </div>

        <div className={styles.sectionHeading}>
          <h2>Explore apps</h2>
          <span>{filteredApps.length} apps</span>
        </div>

        <div className={styles.grid}>
          {filteredApps.map((app, index) => {
            const Icon = app.icon;

            const card = (
              <div className={`${styles.appCard} ${!app.active ? styles.coming : ""}`}>
                <div className={`${styles.iconBox} ${styles["icon" + (index % 8)]}`}>
                  <Icon size={27} strokeWidth={1.8} />
                </div>
                <div className={styles.appName}>{app.name}</div>
                <div className={styles.description}>{app.desc}</div>
                {!app.active && (
                  <span className={styles.comingLabel}>Coming soon</span>
                )}
              </div>
            );

            return app.active && app.href ? (
              <Link href={app.href} className={styles.cardLink} key={app.name}>
                {card}
              </Link>
            ) : (
              <div className={styles.cardLink} key={app.name}>
                {card}
              </div>
            );
          })}
        </div>

        {filteredApps.length === 0 && (
          <p className={styles.empty}>No apps found. Try another name.</p>
        )}

        <footer className={styles.footer}>
          <span>GLOBORA</span> — Your World, Connected
        </footer>
      </section>
    </main>
  );
}
