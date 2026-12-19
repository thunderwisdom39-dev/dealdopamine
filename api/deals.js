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
    const deals = (data.offers || []).map((offer, i) => {
      const title = offer.title || 'Flash Deal';

      // Extract real price from title if present (e.g. "Rs. 999" or "Rs. 4447")
      const priceMatch = title.match(/(?:Rs\.?|₹)\s*([\d,]+)/i);
      const parsedPrice = priceMatch ? parseInt(priceMatch[1].replace(/,/g, ''), 10) : 2999;

      // Ignore broken relative CueLinks placeholder images
      const rawImg = offer.image_url || '';
      const imageUrl = rawImg.startsWith('http') ? rawImg : '';

      // Extract a clean store name from the URL domain if merchant name is missing
      let storeName = offer.merchant?.name || '';
      if (!storeName && offer.url) {
        try {
          storeName = new URL(offer.url).hostname.replace(/^www\./, '').split('.')[0];
          storeName = storeName.charAt(0).toUpperCase() + storeName.slice(1);
        } catch (e) {
          storeName = 'Partner Store';
        }
      }

      // Auto-tag category based on keywords in title
      const t = title.toLowerCase();
      let category = 'Tech';
      if (/suit|dress|footwear|shoe|sweater|jacket|satchel|bag|ring|western|boyshort|wear|fashion/.test(t)) category = 'Fashion';
      else if (/health|skin|serum|checkup|medibuddy|perfume|beauty/.test(t)) category = 'Self-Care';
      else if (/christmas|gift|flower|home|food|bogo|flight|paris|bengaluru|lamp|coffee/.test(t)) category = 'Home';

      return {
        id: 'cl_' + (offer.id || i),
        name: title.trim(),
        category,
        retailPrice: parsedPrice || 2999,
        discountPct: 75, // Default dummy discount badge
        storeName: storeName || 'Partner Store',
        affiliateUrl: offer.url || '',
        imageUrl,
      };
    });

    return res.status(200).json({ deals });
  } catch (err) {
    console.error('CueLinks fetch error:', err);
    return res.status(500).json({
      error: 'Failed to fetch CueLinks offers',
      deals: []
    });
  }
}
