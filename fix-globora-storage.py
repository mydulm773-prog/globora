from pathlib import Path

p = Path("app/ai/page.tsx")
s = p.read_text()

start = s.find("  const STORAGE_KEY =")
end = s.find("  useEffect(() => {", start)

if start < 0 or end < 0:
    raise SystemExit("Storage section not found. No changes made.")

helpers = '''const STORAGE_KEY = "globora-ai-chat-v1";
const DB_NAME = "globora-ai-storage";
const DB_STORE = "conversations";

type SavedChat = {
  messages: ChatMessage[];
  contextMessages: ChatMessage[];
  contextSummary: string;
};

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

async function readSavedChat(): Promise<SavedChat | null> {
  const db = await openChatDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readonly");
    const request = tx.objectStore(DB_STORE).get(STORAGE_KEY);
    request.onsuccess = () => {
      db.close();
      resolve((request.result as SavedChat | undefined) ?? null);
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function saveChat(data: SavedChat): Promise<void> {
  const db = await openChatDatabase();
  return new Promise((resolve, reject) => {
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

'''

s = s[:start] + helpers + s[end:]

marker = "export default function AIPage() {"
if s.count(marker) != 1:
    raise SystemExit("Component declaration mismatch. No changes written.")

s = s.replace(marker, helpers + marker, 1)

if s.count("  }, []);") != 1:
    raise SystemExit("Restore effect location mismatch. No changes written.")

s = s.replace("  }, []);", "  }, [readSavedChat, saveChat]);", 1)

old = "  }, [messages, contextMessages, contextSummary, hydrated]);"
if s.count(old) != 1:
    raise SystemExit("Save effect location mismatch. No changes written.")

s = s.replace(
    old,
    "  }, [messages, contextMessages, contextSummary, hydrated, saveChat]);",
    1
)

if "new Promise<any>" in s:
    raise SystemExit("Explicit any remains. No changes written.")

p.write_text(s)
print("IndexedDB helper and ESLint fixes applied.")
