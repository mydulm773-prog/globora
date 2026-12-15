"use client";

const stories = [
  { name: "Your story", image: "https://i.pravatar.cc/100?img=68" },
  { name: "Emma Wilson", image: "https://i.pravatar.cc/100?img=48" },
  { name: "Daniel Kim", image: "https://i.pravatar.cc/100?img=11" },
  { name: "Isabella", image: "https://i.pravatar.cc/100?img=46" },
  { name: "Lucas Reed", image: "https://i.pravatar.cc/100?img=14" },
  { name: "Zoe Parker", image: "https://i.pravatar.cc/100?img=43" },
  { name: "Arjun Patel", image: "https://i.pravatar.cc/100?img=60" },
];

const posts = [
  {
    name: "Olivia Bennett", handle: "@oliviab", location: "Santorini, Greece",
    avatar: "https://i.pravatar.cc/100?img=47",
    text: "Some places remind us to slow down, breathe, and enjoy the little things. Sending a little sunshine to everyone, wherever you are. ☀️",
    image: "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1200&q=85",
    alt: "Coastal view of Santorini, Greece",
  },
  {
    name: "Noah Williams", handle: "@noahw", location: "New York, USA",
    avatar: "https://i.pravatar.cc/100?img=12",
    text: "Big ideas start with small steps. Keep learning, keep building, and keep showing up. What are you working on this week? 🚀",
  },
  {
    name: "Maya Chen", handle: "@mayacreates", location: "Tokyo, Japan",
    avatar: "https://i.pravatar.cc/100?img=44",
    text: "A quiet afternoon, a good book, and a fresh perspective. Finding inspiration in the everyday. ✨",
    image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=85",
    alt: "Traditional street scene in Kyoto, Japan",
  },
];

const people = [
  { name: "Sophia Martinez", image: "https://i.pravatar.cc/100?img=49", detail: "12 mutual followers" },
  { name: "Ethan Brooks", image: "https://i.pravatar.cc/100?img=13", detail: "8 mutual followers" },
  { name: "Ava Johnson", image: "https://i.pravatar.cc/100?img=45", detail: "5 mutual followers" },
];

export default function OriginalHomeVisuals() {
  return (
    <section className="w-full bg-slate-50 border-y border-slate-200 py-12">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-blue-600">GLOBORA COMMUNITY</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">Stories from around the world</h2>
          </div>
          <span className="text-xs text-slate-500">Public sample preview</span>
        </div>

        <div className="mb-8 flex gap-4 overflow-x-auto pb-3">
          {stories.map((story) => (
            <a key={story.name} href={story.image} target="_blank" rel="noreferrer" className="flex w-[76px] shrink-0 flex-col items-center gap-2">
              <span className="rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-violet-600 p-[3px]">
                <img src={story.image} alt={story.name} loading="eager" referrerPolicy="no-referrer" className="h-16 w-16 rounded-full border-2 border-white object-cover" />
              </span>
              <span className="w-full truncate text-center text-xs text-slate-700">{story.name}</span>
            </a>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="grid gap-6 md:grid-cols-2">
            {posts.map((post) => (
              <article key={post.handle} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center gap-3 p-4">
                  <img src={post.avatar} alt={post.name} loading="eager" referrerPolicy="no-referrer" className="h-11 w-11 rounded-full object-cover" />
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900">{post.name}</h3>
                    <p className="text-xs text-slate-500">{post.handle} · {post.location}</p>
                  </div>
                  <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600">Sample</span>
                </div>
                <p className="px-4 pb-4 text-sm leading-6 text-slate-700">{post.text}</p>
                {post.image && (
                  <a href={post.image} target="_blank" rel="noreferrer" aria-label={`Open image: ${post.alt}`}>
                    <img src={post.image} alt={post.alt} loading="eager" referrerPolicy="no-referrer" className="h-64 w-full object-cover transition duration-300 hover:scale-[1.02]" />
                  </a>
                )}
              </article>
            ))}
          </div>

          <aside className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold text-slate-900">People to follow</h3>
            <p className="mt-1 text-xs text-slate-500">Community profile samples</p>
            <div className="mt-4 space-y-4">
              {people.map((person) => (
                <div key={person.name} className="flex items-center gap-3">
                  <a href={person.image} target="_blank" rel="noreferrer">
                    <img src={person.image} alt={person.name} loading="eager" referrerPolicy="no-referrer" className="h-11 w-11 rounded-full object-cover" />
                  </a>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-800">{person.name}</span>
                    <span className="block text-xs text-slate-500">{person.detail}</span>
                  </span>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
