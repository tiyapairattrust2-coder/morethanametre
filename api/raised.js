// Reads the live total from the team's JustGiving page so the website updates itself.
// Cached at Vercel's edge for 5 minutes so JustGiving is asked at most ~12 times an hour.
const PAGE = 'https://www.justgiving.com/page/more-than-a-metre';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');
  try {
    const r = await fetch(PAGE, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; morethanametre.com total checker)', 'Accept-Language': 'en-GB' } });
    if (!r.ok) throw new Error('JustGiving returned ' + r.status);
    const html = await r.text();
    const q = '\\\\?"'; // matches " or \" (the page embeds JSON inside a string)
    const full = new RegExp(`donationSummary${q}:\\{${q}donationCount${q}:(\\d+)[\\s\\S]{0,400}?totalAmount${q}:\\{${q}value${q}:(\\d+)`).exec(html);
    let raised = null, donations = null;
    if (full) { donations = +full[1]; raised = +full[2] / 100; }
    else {
      const simple = new RegExp(`donationSummary${q}:\\{${q}totalAmount${q}:([\\d.]+),${q}aggregatedDonationsCount${q}:(\\d+)`).exec(html);
      if (simple) { raised = +simple[1]; donations = +simple[2]; }
    }
    if (raised == null) throw new Error('Total not found on the page');
    res.status(200).json({ raised, donations, source: PAGE, checked: new Date().toISOString() });
  } catch (e) {
    res.setHeader('Cache-Control', 's-maxage=60');
    res.status(502).json({ error: String(e.message || e) });
  }
};
