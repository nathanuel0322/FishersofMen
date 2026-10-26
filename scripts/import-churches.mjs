// Imports Christian places of worship from OpenStreetMap (free, ODbL) into the churches table.
//
// Usage:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-churches.mjs <lat> <lng> [radiusKm]
// Example (Manhattan, 10 km):
//   node scripts/import-churches.mjs 40.7306 -73.9352 10
//
// Re-running is safe: rows are upserted on osm_id.

const [lat, lng, radiusKm = "10"] = process.argv.slice(2).map(Number);
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;

if (!Number.isFinite(lat) || !Number.isFinite(lng) || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error("Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-churches.mjs <lat> <lng> [radiusKm]");
    process.exit(1);
}

const query = `
[out:json][timeout:120];
nwr["amenity"="place_of_worship"]["religion"="christian"]["name"](around:${radiusKm * 1000},${lat},${lng});
out center tags;
`;

// Public Overpass servers are often busy; they ask clients to retry with exponential backoff.
const endpoints = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
async function fetchElements() {
    for (let attempt = 0; attempt < 6; attempt++) {
        const endpoint = endpoints[attempt % endpoints.length];
        const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "FishersOfMen-importer/1.0" },
            body: new URLSearchParams({ data: query }),
        });
        if (res.ok) return (await res.json()).elements;
        const wait = 5 * 2 ** attempt;
        console.warn(`${endpoint} answered ${res.status}; retrying in ${wait}s.`);
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    }
    console.error("Overpass is unavailable; try again later.");
    process.exit(1);
}
const elements = await fetchElements();

function address(tags) {
    const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
    const cityLine = [tags["addr:city"], [tags["addr:state"], tags["addr:postcode"]].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(", ");
    return [street, cityLine].filter(Boolean).join(", ") || null;
}

const rows = elements
    .map((el) => ({
        osm_id: `${el.type}/${el.id}`,
        name: el.tags.name,
        formatted_address: address(el.tags),
        lat: el.lat ?? el.center?.lat,
        lng: el.lon ?? el.center?.lon,
        denomination: el.tags.denomination ?? null,
        website: el.tags.website ?? el.tags["contact:website"] ?? null,
        phone: el.tags.phone ?? el.tags["contact:phone"] ?? null,
    }))
    .filter((row) => Number.isFinite(row.lat) && Number.isFinite(row.lng));

console.log(`Found ${rows.length} churches from OpenStreetMap.`);

const headers = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };

// Verified churches maintain their own details, so re-importing must not overwrite them.
const verifiedRes = await fetch(`${SUPABASE_URL}/rest/v1/churches?verified=eq.true&osm_id=not.is.null&select=osm_id`, {
    headers,
});
if (!verifiedRes.ok) {
    console.error("Couldn't read verified churches:", verifiedRes.status, await verifiedRes.text());
    process.exit(1);
}
const verified = new Set((await verifiedRes.json()).map((church) => church.osm_id));
const updatable = rows.filter((row) => !verified.has(row.osm_id));
if (updatable.length < rows.length) console.log(`Skipping ${rows.length - updatable.length} verified churches.`);

for (let i = 0; i < updatable.length; i += 500) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/churches?on_conflict=osm_id`, {
        method: "POST",
        headers: {
            ...headers,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify(updatable.slice(i, i + 500)),
    });
    if (!res.ok) {
        console.error("Upsert failed:", res.status, await res.text());
        process.exit(1);
    }
}
console.log("Import complete.");
