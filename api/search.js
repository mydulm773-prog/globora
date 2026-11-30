export default async function handler(req, res) {
  const q = (req.query.q || '').toString().trim();
  if (!q) return res.status(200).json({ results: [] });

  try {
    const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=7&namespace=0&format=json&origin=*`;
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Globora/1.0' }
    });
    const data = await r.json();

    const titles = data[1] || [];
    const descs = data[2] || [];
    const links = data[3] || [];

    const results = titles.map((t, i) => ({
      title: t,
      snippet: descs[i] || '',
      url: links[i] || ''
    }));

    return res.status(200).json({ results });
  } catch (e) {
    return res.status(200).json({ results: [] });
  }
}
