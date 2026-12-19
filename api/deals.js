// api/deals.js — Vercel Serverless Function
// Securely fetches live offers from CueLinks so your API key stays hidden.

module.exports = async function handler(req, res) {
  const apiKey = process.env.CUELINKS_API_KEY;

  // Return a clear error if the environment variable is not yet set in Vercel
  if (!apiKey) {
    return res.status(500).json({
      error: 'CUELINKS_API_KEY is not configured in Vercel Environment Variables.',
      deals: []
    });
  }

  try {
    const response = await fetch(
      'https://www.cuelinks.com/api/v2/offers.json?per_page=20',
      {
        headers: {
          Authorization: `Token token="${apiKey}"`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`CueLinks API responded with status ${response.status}`);
    }

    const data = await response.json();

    // Map CueLinks offers into the product format DealDopamine expects
    const deals = (data.offers || []).map((offer, i) => ({
      id: 'cl_' + (offer.id || i),
      name: offer.title || 'Flash Deal',
      category: offer.categories?.[0]?.name || 'Tech',
      retailPrice: 2999, // Default display price for offer cards
      discountPct: 75,   // Default dummy discount badge
      storeName: offer.merchant?.name || 'Partner Store',
      affiliateUrl: offer.url || '',
      imageUrl: offer.image_url || '',
    }));

    return res.status(200).json({ deals });
  } catch (err) {
    console.error('CueLinks fetch error:', err);
    return res.status(500).json({
      error: 'Failed to fetch CueLinks offers',
      deals: []
    });
  }
}
