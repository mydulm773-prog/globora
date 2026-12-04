from pathlib import Path

p = Path("app/ai/page.tsx")
s = p.read_text()

start = s.find('  const STORAGE_KEY = "globora-ai-chat-v1";')
end_marker = '  }, [messages, contextMessages, contextSummary, hydrated]);'
end = s.find(end_marker, start)

if start < 0 or end < 0:
    raise SystemExit("STOP: storage block not found. No changes made.")

end += len(end_marker)

new = '''  const STORAGE_KEY = "globora-ai-chat-v1";
  const DB_NAME = "globora-ai-storage";
  const DB_STORE = "conversations";

  async function openChatDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(DB_STORE)) {
          request.result.createObjectStore(DB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function readSavedChat() {
    const db = await openChatDatabase();
    return new Promise<any>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const request = tx.objectStore(DB_STORE).get(STORAGE_KEY);
      request.onsuccess = () => {
        db.close();
        resolve(request.result ?? null);
      };
      request.onerror = () => {
        db.close();
        reject(request.error);
      };
    });
  }

  async function saveChat(data: {
    messages: ChatMessage[];
    contextMessages: ChatMessage[];
    contextSummary: string;
  }) {
    const db = await openChatDatabase();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put(data, STORAGE_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  useEffect(() => {
    let active = true;

    async function restoreChat() {
      try {
        let saved = await readSavedChat();

        if (!saved) {
          const legacy = localStorage.getItem(STORAGE_KEY);
          if (legacy) {
            const parsed = JSON.parse(legacy);
            if (parsed && typeof parsed === "object") {
              saved = parsed;
              await saveChat({
                messages: Array.isArray(parsed.messages) ? parsed.messages : [],
                contextMessages: Array.isArray(parsed.contextMessages) ? parsed.contextMessages : [],
                contextSummary: typeof parsed.contextSummary === "string" ? parsed.contextSummary : "",
              });
            }
          }
        }

        if (!active || !saved) return;
        if (Array.isArray(saved.messages)) setMessages(saved.messages);
        if (Array.isArray(saved.contextMessages)) setContextMessages(saved.contextMessages);
        if (typeof saved.contextSummary === "string") setContextSummary(saved.contextSummary);
      } catch (err) {
        console.error("GLOBORA AI: Could not restore saved chat.", err);
        if (active) setError("Saved chat could not be restored. Please check browser storage.");
      } finally {
        if (active) setHydrated(true);
      }
    }

    restoreChat();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveChat({ messages, contextMessages, contextSummary }).catch((err) => {
      console.error("GLOBORA AI: Could not save chat.", err);
      setError("Chat storage is unavailable. Your current conversation is still visible.");
    });
  }, [messages, contextMessages, contextSummary, hydrated]);'''

p.write_text(s[:start] + new + s[end:])
print("IndexedDB storage patch applied.")
