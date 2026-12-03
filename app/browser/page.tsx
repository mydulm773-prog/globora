"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Globe, Search, ArrowLeft, ArrowRight, RotateCw,
  Home, Plus, X, Star, History, ExternalLink,
  ShieldCheck, Lock
} from "lucide-react";
import styles from "./browser.module.css";
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { PluginListenerHandle } from "@capacitor/core";

type GloboraBrowserPlugin = {
  show(options: { url: string; x: number; y: number; width: number; height: number }): Promise<void>;
  hide(): Promise<void>;
  loadUrl(options: { url: string }): Promise<void>;
  reload(): Promise<void>;
  goBack(): Promise<void>;
  goForward(): Promise<void>;
  addListener(eventName: "pageStarted" | "pageFinished", listener: (data: { url: string }) => void): Promise<PluginListenerHandle>;
};

const GloboraBrowser = registerPlugin<GloboraBrowserPlugin>("GloboraBrowser");


type Tab = {
  id: number;
  url: string;
  title: string;
  history: string[];
  historyIndex: number;
};

const HOME = "/";

function createTab(id: number): Tab {
  return {
    id,
    url: HOME,
    title: "GLOBORA Home",
    history: [HOME],
    historyIndex: 0
  };
}

export default function BrowserPage() {
  const [tabs, setTabs] = useState<Tab[]>([createTab(1)]);
  const [active, setActive] = useState(1);
  const [address, setAddress] = useState(HOME);
  const [history, setHistory] = useState<string[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [panel, setPanel] = useState<"none" | "history" | "bookmarks">("none");
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const openedQueryRef = useRef(false);
  const [isNativeBrowser, setIsNativeBrowser] = useState(false);
  const viewerRef = useRef<HTMLDivElement>(null);
  const lastNativeUrlRef = useRef("");
  const lastNativeReloadRef = useRef(0);


  const current = tabs.find(t => t.id === active);
  const currentUrl = current?.url || HOME;

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    setIsNativeBrowser(true);
    let mounted = true;
    let started: PluginListenerHandle | undefined;
    let finished: PluginListenerHandle | undefined;

    GloboraBrowser.addListener("pageStarted", () => {
      if (mounted) setLoading(true);
    }).then(handle => {
      if (mounted) started = handle;
      else void handle.remove();
    }).catch(() => {
      void GloboraBrowser.hide().catch(() => {});
      setIsNativeBrowser(false);
    });

    GloboraBrowser.addListener("pageFinished", () => {
      if (mounted) setLoading(false);
    }).then(handle => {
      if (mounted) finished = handle;
      else void handle.remove();
    }).catch(() => {
      void GloboraBrowser.hide().catch(() => {});
      setIsNativeBrowser(false);
    });

    return () => {
      mounted = false;
      if (started) void started.remove();
      if (finished) void finished.remove();
      void GloboraBrowser.hide().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let disposed = false;
    let syncing = false;
    let needsSync = false;

    const syncNative = async () => {
      if (syncing) {
        needsSync = true;
        return;
      }

      syncing = true;
      do {
        needsSync = false;
        if (disposed) break;

        const viewer = viewerRef.current;
        if (!viewer) break;

        const rect = viewer.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          try { await GloboraBrowser.hide(); } catch {}
          continue;
        }

        const url = new URL(currentUrl, window.location.origin).href;
        const sameUrl = lastNativeUrlRef.current === url;
        const shouldReload = sameUrl &&
          lastNativeReloadRef.current !== reloadKey;

        try {
          await GloboraBrowser.show({
            url,
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height
          });

          if (disposed) break;
          if (shouldReload) await GloboraBrowser.reload();

          lastNativeUrlRef.current = url;
          lastNativeReloadRef.current = reloadKey;
        } catch {
          if (!disposed) {
            try { await GloboraBrowser.hide(); } catch {}
            setIsNativeBrowser(false);
          }
        }
      } while (needsSync && !disposed);

      syncing = false;
    };

    const viewer = viewerRef.current;
    const observer = viewer ? new ResizeObserver(() => {
      void syncNative();
    }) : null;

    if (viewer) observer?.observe(viewer);

    window.addEventListener("resize", syncNative);
    window.addEventListener("scroll", syncNative, true);
    window.visualViewport?.addEventListener("resize", syncNative);
    window.visualViewport?.addEventListener("scroll", syncNative);

    void syncNative();

    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener("resize", syncNative);
      window.removeEventListener("scroll", syncNative, true);
      window.visualViewport?.removeEventListener("resize", syncNative);
      window.visualViewport?.removeEventListener("scroll", syncNative);
    };
  }, [active, currentUrl, reloadKey]);


  useEffect(() => {
    try {
      setHistory(JSON.parse(localStorage.getItem("glob_browser_history") || "[]"));
      setBookmarks(JSON.parse(localStorage.getItem("glob_browser_bookmarks") || "[]"));
    } catch {
      setHistory([]);
      setBookmarks([]);
    }
  }, []);

  useEffect(() => {
    setAddress(currentUrl);
  }, [active, currentUrl]);

  useEffect(() => {
    if (openedQueryRef.current) return;

    openedQueryRef.current = true;

    const requestedUrl = new URLSearchParams(
      window.location.search
    ).get("url");

    if (requestedUrl) {
      navigate(requestedUrl);
    }
  }, []);

  function saveHistory(url: string) {
    setHistory(old => {
      const next = [url, ...old.filter(item => item !== url)].slice(0, 100);
      try {
        localStorage.setItem("glob_browser_history", JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function navigate(value: string) {
    const raw = value.trim();
    if (!raw) return;

    let url = raw;

    try {
      if (url.startsWith("/")) {
        url = window.location.origin + url;
      } else if (!/^https?:\/\//i.test(url)) {
        if (url.includes(".") && !url.includes(" ")) {
          url = "https://" + url;
        } else {
          url = window.location.origin +
            "/search?q=" + encodeURIComponent(url) + "&type=web";
        }
      }

      const parsed = new URL(url);

      if (!["http:", "https:"].includes(parsed.protocol)) return;

      url = parsed.href;

      const title = parsed.hostname === window.location.hostname
        ? (parsed.pathname === "/" ? "GLOBORA Home" : "GLOBORA Search")
        : parsed.hostname;

      setTabs(old => old.map(tab => {
        if (tab.id !== active) return tab;

        const nextHistory = tab.history.slice(0, tab.historyIndex + 1);
        nextHistory.push(url);

        return {
          ...tab,
          url,
          title,
          history: nextHistory,
          historyIndex: nextHistory.length - 1
        };
      }));

      setAddress(url);
      setPanel("none");
      setLoading(true);
      setReloadKey(key => key + 1);
      saveHistory(url);
    } catch {
      return;
    }
  }

  function newTab() {
    const id = Date.now();
    const tab = createTab(id);

    setTabs(old => [...old, tab]);
    setActive(id);
    setAddress(HOME);
    setPanel("none");
    setLoading(true);
  }

  function closeTab(id: number) {
    if (tabs.length === 1) {
      const newId = Date.now();
      setTabs([createTab(newId)]);
      setActive(newId);
      setAddress(HOME);
      setLoading(true);
      return;
    }

    const next = tabs.filter(tab => tab.id !== id);
    setTabs(next);

    if (active === id) {
      const tab = next[next.length - 1];
      setActive(tab.id);
      setAddress(tab.url);
      setLoading(true);
    }
  }

  function selectTab(tab: Tab) {
    setActive(tab.id);
    setAddress(tab.url);
    setPanel("none");
  }

  function goBack() {
    if (!current || current.historyIndex <= 0) return;

    const index = current.historyIndex - 1;
    const url = current.history[index];

    setTabs(old => old.map(tab =>
      tab.id === active
        ? { ...tab, url, historyIndex: index }
        : tab
    ));

    setAddress(url);
    setLoading(true);
  }

  function goForward() {
    if (!current || current.historyIndex >= current.history.length - 1) return;

    const index = current.historyIndex + 1;
    const url = current.history[index];

    setTabs(old => old.map(tab =>
      tab.id === active
        ? { ...tab, url, historyIndex: index }
        : tab
    ));

    setAddress(url);
    setLoading(true);
  }

  function goHome() {
    navigate(HOME);
  }

  function reloadPage() {
    setLoading(true);
    setReloadKey(key => key + 1);
  }

  function toggleBookmark() {
    if (!currentUrl) return;

    const next = bookmarks.includes(currentUrl)
      ? bookmarks.filter(item => item !== currentUrl)
      : [currentUrl, ...bookmarks];

    setBookmarks(next);

    try {
      localStorage.setItem("glob_browser_bookmarks", JSON.stringify(next));
    } catch {}
  }

  function externalOpen() {
    if (!currentUrl) return;
    navigate(currentUrl);
  }

  const canGoBack = !!current && current.historyIndex > 0;
  const canGoForward = !!current &&
    current.historyIndex < current.history.length - 1;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <span className={styles.logo}>G</span>
          GLOBORA
          <span className={styles.browserLabel}>BROWSER</span>
        </Link>

        <Link href="/apps" className={styles.appsLink}>All Apps</Link>
      </header>

      <section className={styles.browser}>
        <div className={styles.tabs}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`${styles.tab} ${active === tab.id ? styles.activeTab : ""}`}
              onClick={() => selectTab(tab)}
            >
              <Globe size={15} />
              <span>{tab.title}</span>
              <X
                size={14}
                onClick={e => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
              />
            </button>
          ))}

          <button
            className={styles.newTab}
            onClick={newTab}
            aria-label="New tab"
          >
            <Plus size={19} />
          </button>
        </div>

        <div className={styles.toolbar}>
          <button title="Back" onClick={goBack} disabled={!canGoBack}>
            <ArrowLeft />
          </button>

          <button title="Forward" onClick={goForward} disabled={!canGoForward}>
            <ArrowRight />
          </button>

          <button title="Reload" onClick={reloadPage}>
            <RotateCw />
          </button>

          <button title="Home" onClick={goHome}>
            <Home />
          </button>

          <form
            className={styles.address}
            onSubmit={e => {
              e.preventDefault();
              navigate(address);
            }}
          >
            <Lock size={15} />

            <input
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Search or enter website address"
              aria-label="Search or enter website address"
            />

            <button type="submit" aria-label="Search">
              <Search size={19} />
            </button>
          </form>

          <button
            title="Bookmark"
            onClick={toggleBookmark}
            className={bookmarks.includes(currentUrl) ? styles.saved : ""}
          >
            <Star />
          </button>
        </div>

        <div className={styles.menu}>
          <button onClick={() => setPanel(panel === "bookmarks" ? "none" : "bookmarks")}>
            <Star size={15} /> Bookmarks
          </button>

          <button onClick={() => setPanel(panel === "history" ? "none" : "history")}>
            <History size={15} /> History
          </button>

          <span><ShieldCheck size={15} /> Secure browsing</span>

          <button className={styles.external} onClick={externalOpen}>
            <ExternalLink size={15} /> Open in GLOBORA
          </button>
        </div>

        {panel !== "none" && (
          <div className={styles.panel}>
            <div className={styles.panelHeading}>
              <b>{panel === "history" ? "Browsing History" : "Bookmarks"}</b>
              <button onClick={() => setPanel("none")}>
                <X size={17} />
              </button>
            </div>

            {(panel === "history" ? history : bookmarks).map(url => (
              <button
                key={url}
                onClick={() => navigate(url)}
                className={styles.panelItem}
              >
                <Globe size={15} />
                <span>{url}</span>
              </button>
            ))}

            {(panel === "history" ? history : bookmarks).length === 0 && (
              <p>No items yet.</p>
            )}
          </div>
        )}

        <div className={styles.viewer} ref={viewerRef}>
          <iframe
            id="globora-viewer"
            key={`${active}-${currentUrl}-${reloadKey}`}
            src={currentUrl}
            title="GLOBORA Web Viewer"
            referrerPolicy="strict-origin-when-cross-origin"
            style={{ visibility: isNativeBrowser ? "hidden" : "visible" }}
            onLoad={() => setLoading(false)}
          />

          {loading && (
            <div className={styles.loading}>
              <RotateCw size={22} />
              Loading website...
            </div>
          )}
        </div>

        <footer className={styles.footer}>
          <span><Globe size={15} /> GLOBORA Browser</span>
          <span>Browse the world, beyond borders.</span>
        </footer>
      </section>
    </main>
  );
}
