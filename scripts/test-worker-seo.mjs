import assert from "node:assert/strict";
import worker from "../worker.js";

const previousFetch = globalThis.fetch;
const previousCaches = globalThis.caches;
const chapterLookupRequests = [];
const storyLookupRequests = [];
const storyRows = [{ id: 'story-1', title: 'The Last Monsoon', slug: 'the-last-monsoon', synopsis: 'A quiet town hides a strange secret.', author_name: 'Arkesh Kaalvantik', genre: ['Mystery'], cover_url: 'https://www.atmarekha.in/story-cover.webp', status: 'published', seo_title: 'The Last Monsoon | Atma Rekha', seo_description: 'A mystery begins in a quiet town.', published_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' }];
const storyChapterRows = [{ id: 'story-chapter-1', story_id: 'story-1', chapter_number: 1, title: 'The Rain Arrives', slug: 'the-rain-arrives', status: 'published', seo_title: 'The Rain Arrives | The Last Monsoon', seo_description: 'The first chapter begins.', published_at: '2026-12-02T00:00:00Z', updated_at: '2026-12-02T00:00:00Z' }];
const cacheStore = new Map();
const pdlplRows = [
  { id: "11111111-1111-4111-8111-111111111111", chapter_number: 1, title: "The First Day", description: "A school-life story begins.", cover_path: "covers/chapters/first-day.webp", language: "hi", status: "Published", release_date: "2026-12-01T00:00:00Z" },
  { id: "22222222-2222-4222-8222-222222222222", chapter_number: 2, title: "Unreleased PDPKL chapter", language: "hi", status: "draft" },
];
const chapterRows = [
  { id: "chapter-hi-1", chapter_number: 1, title: "The Forgotten Dream", language: "hi", status: "Published", cover_url: "https://www.atmarekha.in/ishani.png", release_date: "2026-09-14T00:00:00Z" },
  { id: "chapter-en-1", chapter_number: 1, title: "The Forgotten Dream", language: "en", status: "Published", cover_url: "https://tiny-pond-c959.rohitbaswaraj.workers.dev/storage/v1/object/public/covers/chapters/private-cover.png", release_date: "2026-09-14T00:00:00Z" },
  { id: "chapter-hi-2", chapter_number: 2, title: "But what", language: "hi", status: "Published", release_date: "2026-10-14T04:45:00Z" },
  { id: "282d54fd-c4c1-4bb6-976c-156921e16071", chapter_number: null, title: "Intro", language: "hi", status: "Published", release_date: "2026-09-07T00:00:00Z" },
  { id: "deadbeef-c4c1-4bb6-976c-156921e16071", chapter_number: null, title: "Intro", language: "en", status: "Published", release_date: "2026-09-07T00:00:00Z" },
  { id: "deleted-3", chapter_number: 3, title: "Removed chapter", language: "hi", status: "Published", deleted_at: "2026-10-20T00:00:00Z", release_date: "2026-10-01T00:00:00Z" },
  { id: "draft-2", chapter_number: 2, title: "Unreleased", language: "hi", status: "draft", release_date: "2026-10-01T00:00:00Z" },
];
globalThis.caches = {
  default: {
    async match(request) {
      const hit = cacheStore.get(request.url);
      return hit ? hit.clone() : undefined;
    },
    async put(request, response) {
      cacheStore.set(request.url, response.clone());
    },
  },
};
globalThis.fetch = async request => {
  const endpoint = new URL(request.url || request);
  const table = endpoint.pathname.split('/').pop();
  if (table === 'stories' || table === 'story_chapters') storyLookupRequests.push(endpoint);
  else chapterLookupRequests.push(endpoint);
  const rows = table === 'stories' ? (endpoint.searchParams.get('slug') === 'eq.missing-story' ? [] : storyRows) : table === 'story_chapters' ? storyChapterRows : table === 'pal_do_pal_ke_lamhe_chapters' ? pdlplRows : chapterRows;
  return new Response(JSON.stringify(rows), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const shell = `<!doctype html><html lang="en"><head>
  <title>Atma Rekha</title>
  <meta name="description" content="Old description" />
  <meta property="og:title" content="Old title" />
  <link rel="canonical" href="https://www.atmarekha.in/" />
  <link rel="alternate" hreflang="en-IN" href="https://www.atmarekha.in/" />
  <script type="application/ld+json" id="atma-rekha-site-schema">{"@context":"https://schema.org","@type":"WebSite","name":"Atma Rekha"}</script>
</head><body><div id="root"></div></body></html>`;
const staticSitemapFallback = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://www.atmarekha.in/</loc></url>
  <url><loc>https://www.atmarekha.in/chapters</loc></url>
  <url><loc>https://www.atmarekha.in/chapter/special/intro-282d54fd</loc></url>
  <url><loc>https://www.atmarekha.in/chapter/1</loc></url>
  <url><loc>https://www.atmarekha.in/chapter/2</loc></url>
</urlset>`;
const env = {
  ASSETS: {
    async fetch(request) {
      if (new URL(request.url).pathname === "/sitemap.xml") {
        return new Response(staticSitemapFallback, {
          status: 200,
          headers: { "Content-Type": "application/xml; charset=utf-8" },
        });
      }
      return new Response(shell, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
    },
  },
};

try {
  const sitemapResponse = await worker.fetch(new Request("https://www.atmarekha.in/sitemap.xml"), env);
  const sitemapXml = await sitemapResponse.text();
  assert.equal(sitemapResponse.status, 200);
  assert.ok((sitemapResponse.headers.get("content-type") || "").includes("application/xml"));
  for (const path of ["/", "/chapters", "/chapters?lang=en", "/chapter/1", "/chapter/1?lang=en", "/chapter/2", "/chapter/special/intro-282d54fd", "/chapter/special/intro-deadbeef?lang=en", "/pal-do-pal-ke-lamhe", "/stories", "/info/about", "/info/terms", "/info/privacy", "/info/contact", "/info/report"]) {
    assert.ok(sitemapXml.includes("<loc>https://www.atmarekha.in" + path + "</loc>"), "Sitemap is missing public URL: " + path);
  }
  assert.ok(sitemapXml.includes('hreflang="en-IN"') && sitemapXml.includes('hreflang="hi-Latn-IN"'), "Published chapter language alternates are missing.");
  assert.ok(!sitemapXml.includes("Unreleased") && !sitemapXml.includes("draft-2"), "Unpublished chapters must not appear in the sitemap.");
  assert.ok(!sitemapXml.includes("/chapter/3"), "Soft-deleted published chapters must not appear in the sitemap.");
  assert.ok(chapterLookupRequests[0].searchParams.get("deleted_at") === "is.null", "Sitemap query must exclude soft-deleted chapters.");
  const introUrl = "https://www.atmarekha.in/chapter/special/intro-282d54fd";
  const introPosition = sitemapXml.indexOf("<loc>" + introUrl + "</loc>");
  const introStart = sitemapXml.lastIndexOf("<url>", introPosition);
  const introEnd = sitemapXml.indexOf("</url>", introPosition);
  const introEntry = introPosition >= 0 && introStart >= 0 && introEnd >= 0 ? sitemapXml.slice(introStart, introEnd + 6) : "";
  assert.ok(introEntry.includes('hreflang="hi-Latn-IN"') && !introEntry.includes('hreflang="en-IN"'), "Unrelated special chapters with the same title must not be treated as translations.");
  const sitemapLocs = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  assert.equal(new Set(sitemapLocs).size, sitemapLocs.length, "Sitemap URLs must be unique.");
  assert.ok(sitemapLocs.every(loc => loc.startsWith("https://www.atmarekha.in/")), "Every sitemap URL must use the canonical HTTPS origin.");
  assert.ok(!sitemapXml.includes("storage/") && !sitemapXml.includes("<image:image>"), "Sitemap must not expose storage or image URLs.");
  assert.ok(!sitemapXml.includes("\\\\n"), "Sitemap XML must use real line breaks rather than escaped backslash sequences.");
  assert.match(sitemapResponse.headers.get("cache-control") || "", /max-age=300/);
  assert.ok(chapterLookupRequests.length > 0, "Sitemap lookup should fetch chapter records.");
  assert.ok(storyLookupRequests.some(request => request.pathname.endsWith("/stories")), "Sitemap lookup should fetch published stories.");
  assert.ok(storyLookupRequests.some(request => request.pathname.endsWith("/story_chapters")), "Sitemap lookup should fetch published story chapters.");
  assert.ok(sitemapXml.includes("<loc>https://www.atmarekha.in/stories/the-last-monsoon</loc>"), "Sitemap must include published story URLs.");
  assert.ok(sitemapXml.includes("<loc>https://www.atmarekha.in/stories/the-last-monsoon/the-rain-arrives</loc>"), "Sitemap must include published story chapter URLs.");
  assert.ok(storyLookupRequests.every(request => request.searchParams.get("status") === "eq.published"), "Story sitemap lookups must only request published records.");
  assert.equal(chapterLookupRequests[0].searchParams.get("status"), "ilike.published", "Published chapter lookup must be case-insensitive for the stored Published status.");
  assert.equal(chapterLookupRequests[0].searchParams.get("deleted_at"), "is.null", "Soft-deleted records must be excluded at the database query.");

  const home = await worker.fetch(new Request("https://www.atmarekha.in/"), env);
  const homeHtml = await home.text();
  assert.equal(home.status, 200);
  assert.ok(homeHtml.includes('<title>Atma Rekha | Fantasy Adventure Comic</title>'), "Homepage HTML title is outdated.");
  assert.ok(homeHtml.includes('name="description" content="Read Atma Rekha, a fantasy adventure comic about missing memories and mysterious powers. All published chapters are free to read."'), "Homepage description is outdated.");
  assert.ok(homeHtml.includes('property="og:title" content="Atma Rekha | Fantasy Adventure Comic"'), "Homepage Open Graph title is outdated.");
  assert.ok(homeHtml.includes('property="og:description" content="Read Atma Rekha, a fantasy adventure comic about missing memories and mysterious powers. All published chapters are free to read."'), "Homepage Open Graph description is outdated.");
  assert.ok(homeHtml.includes('name="twitter:title" content="Atma Rekha | Fantasy Adventure Comic"'), "Homepage Twitter title is outdated.");
  assert.ok(homeHtml.includes('property="og:image" content="https://www.atmarekha.in/og-atmarekha.jpg?v=20261124-share4"'), "Homepage share image URL is missing the optimized cache-busted JPEG.");
  assert.ok(homeHtml.includes('name="author" content="Arkesh Kaalvantik"'), "Homepage creator metadata is inconsistent.");

  assert.match(homeHtml, /<noscript><main class="seo-no-script-content">/);
  assert.ok(homeHtml.includes("Arnav") && homeHtml.includes("Ishani"), "No-script homepage content should include the confirmed story characters.");
  assert.ok(homeHtml.includes("href=\"/chapter/1\""), "No-script homepage should expose a crawlable published chapter link.");
  assert.match(homeHtml, /<meta property="og:url" content="https:\/\/www\.atmarekha\.in\/" \/>/);

  const chapterList = await worker.fetch(new Request("https://www.atmarekha.in/chapters"), env);
  const chapterListHtml = await chapterList.text();
  assert.match(chapterListHtml, /<title>Atma Rekha \| Chapter List<\/title>/);
  assert.ok(chapterListHtml.includes("href=\"/chapter/1\"") && chapterListHtml.includes("href=\"/chapter/2\"") && chapterListHtml.includes("href=\"/chapter/special/intro-282d54fd\""), "No-script chapter list should expose published chapter links.");
  assert.ok(!chapterListHtml.includes("Unreleased"), "No-script chapter list must not expose unpublished chapter titles.");

  const chapterTwo = await worker.fetch(new Request("https://www.atmarekha.in/chapter/2"), env);
  const chapterTwoHtml = await chapterTwo.text();
  assert.equal(chapterTwo.status, 200);
  assert.match(chapterTwoHtml, /<title>Atma Rekha \| But what<\/title>/);

  const intro = await worker.fetch(new Request("https://www.atmarekha.in/chapter/special/intro-282d54fd"), env);
  const introHtml = await intro.text();
  assert.equal(intro.status, 200);
  assert.match(introHtml, /"@type":"ComicIssue"/);
  assert.match(introHtml, /inLanguage":"hi-Latn-IN"/);
  assert.match(introHtml, /rel="canonical" href="https:\/\/www\.atmarekha\.in\/chapter\/special\/intro-282d54fd"/);

  const about = await worker.fetch(new Request("https://www.atmarekha.in/info/about"), env);
  const aboutHtml = await about.text();
  assert.equal(about.status, 200);
  assert.match(aboutHtml, /<title>Atma Rekha \| About the Creator<\/title>/);
  assert.ok(aboutHtml.includes("Meet Arkesh Kaalvantik, the creator of Atma Rekha, a fantasy adventure comic published in Roman Hindi and English."), "About description is missing or incorrect.");
  assert.match(aboutHtml, /rel="canonical" href="https:\/\/www\.atmarekha\.in\/info\/about"/);
  assert.ok(aboutHtml.includes('property="og:image" content="https://www.atmarekha.in/og-atmarekha.jpg?v=20261124-share4"'), "About page does not use the optimized JPEG share image.");
  assert.ok(aboutHtml.includes('property="og:image:secure_url" content="https://www.atmarekha.in/og-atmarekha.jpg?v=20261124-share4"'), "About page secure share image URL is incorrect.");
  assert.match(aboutHtml, /property="og:image:type" content="image\/jpeg"/);
  assert.match(aboutHtml, /property="og:image:width" content="1200"/);
  assert.match(aboutHtml, /property="og:image:height" content="630"/);
  assert.match(aboutHtml, /name="twitter:card" content="summary_large_image"/);
  assert.match(aboutHtml, /property="og:title" content="Atma Rekha \\| About the Creator"/);
  assert.equal(about.headers.get("x-content-type-options"), "nosniff");
  assert.equal(about.headers.get("strict-transport-security"), "max-age=15552000");

  const chaptersEnglish = await worker.fetch(new Request("https://www.atmarekha.in/chapters?lang=en"), env);
  const chaptersEnglishHtml = await chaptersEnglish.text();
  assert.match(chaptersEnglishHtml, /rel="canonical" href="https:\/\/www\.atmarekha\.in\/chapters\?lang=en"/);
  assert.match(chaptersEnglishHtml, /hreflang="hi-Latn-IN"/);
  assert.match(chaptersEnglishHtml, /hreflang="en-IN"/);

  const privatePage = await worker.fetch(new Request("https://www.atmarekha.in/membership"), env);
  const privateHtml = await privatePage.text();
  assert.match(privateHtml, /name="robots" content="noindex,nofollow,noarchive"/);
  assert.equal(privatePage.headers.get("cache-control"), "private, no-store, max-age=0");
  assert.equal(privatePage.headers.get("cdn-cache-control"), null);

  for (const path of ["/admin", "/login", "/signup", "/profile", "/bookmarks", "/membership", "/community", "/group-chat", "/privacy-center"]) {
    const response = await worker.fetch(new Request("https://www.atmarekha.in" + path), env);
    assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow, noarchive", "Private route must be noindex: " + path);
    assert.equal(response.headers.get("cache-control"), "private, no-store, max-age=0", "Private route must not be publicly cached: " + path);
  }

  const unknown = await worker.fetch(new Request("https://www.atmarekha.in/not-a-real-route"), env);
  const unknownHtml = await unknown.text();
  assert.equal(unknown.status, 404);
  assert.equal(unknown.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
  assert.match(unknownHtml, /name="robots" content="noindex,nofollow,noarchive"/);

  const storiesPage = await worker.fetch(new Request("https://www.atmarekha.in/stories"), env);
  const storiesHtml = await storiesPage.text();
  assert.equal(storiesPage.status, 200);
  assert.match(storiesHtml, /<title>Stories \| Atma Rekha<\/title>/);
  assert.match(storiesHtml, /"@type":"CollectionPage"/);
  assert.ok(storiesHtml.includes("/stories/the-last-monsoon"), "Story index should include crawlable published story links.");

  const storyPage = await worker.fetch(new Request("https://www.atmarekha.in/stories/the-last-monsoon"), env);
  const storyHtml = await storyPage.text();
  assert.equal(storyPage.status, 200);
  assert.match(storyHtml, /<title>The Last Monsoon \| Atma Rekha<\/title>/);
  assert.match(storyHtml, /"@type":"Book"/);
  assert.match(storyHtml, /rel="canonical" href="https:\/\/www\.atmarekha\.in\/stories\/the-last-monsoon"/);
  assert.ok(storyHtml.includes("/stories/the-last-monsoon/the-rain-arrives"), "Story detail fallback should link to published chapters.");

  const storyChapter = await worker.fetch(new Request("https://www.atmarekha.in/stories/the-last-monsoon/the-rain-arrives"), env);
  const storyChapterHtml = await storyChapter.text();
  assert.equal(storyChapter.status, 200);
  assert.match(storyChapterHtml, /<title>The Rain Arrives \| The Last Monsoon<\/title>/);
  assert.match(storyChapterHtml, /"@type":"Chapter"/);

  const missingStory = await worker.fetch(new Request("https://www.atmarekha.in/stories/missing-story"), env);
  assert.equal(missingStory.status, 404, "Unknown story URLs must return a real 404.");
  assert.equal(missingStory.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");

  const chapterHindi = await worker.fetch(new Request("https://www.atmarekha.in/chapter/1"), env);
  const chapterHindiHtml = await chapterHindi.text();
  assert.match(chapterHindiHtml, /<title>Atma Rekha \| The Forgotten Dream<\/title>/);
  assert.match(chapterHindiHtml, /property="og:title" content="Atma Rekha \| The Forgotten Dream"/);
  assert.match(chapterHindiHtml, /property="og:image" content="https:\/\/www\.atmarekha\.in\/ishani\.png"/);
  assert.match(chapterHindiHtml, /property="og:image:secure_url" content="https:\/\/www\.atmarekha\.in\/ishani\.png"/);
  assert.doesNotMatch(chapterHindiHtml, /property="og:image:type"/);
  assert.match(chapterHindiHtml, /name="twitter:image" content="https:\/\/www\.atmarekha\.in\/ishani\.png"/);
  assert.match(chapterHindiHtml, /rel="canonical" href="https:\/\/www\.atmarekha\.in\/chapter\/1"/);
  assert.match(chapterHindiHtml, /"@type":"ComicIssue"/);
  assert.match(chapterHindiHtml, /"@type":"BreadcrumbList"/);
  assert.match(chapterHindiHtml, /hreflang="en-IN"/);
  assert.ok(chapterLookupRequests.every(request => request.searchParams.get("status") === "ilike.published"), "Every chapter lookup must use the case-insensitive published status filter.");

  const chapterEnglish = await worker.fetch(new Request("https://www.atmarekha.in/chapter/1?lang=en"), env);
  const chapterEnglishHtml = await chapterEnglish.text();
  assert.match(chapterEnglishHtml, /rel="canonical" href="https:\/\/www\.atmarekha\.in\/chapter\/1\?lang=en"/);

  const pdlplPath = '/pal-do-pal-ke-lamhe/chapter/the-first-day-11111111-1111-4111-8111-111111111111';
  const pdlplResponse = await worker.fetch(new Request('https://www.atmarekha.in' + pdlplPath), env);
  const pdlplHtml = await pdlplResponse.text();
  assert.equal(pdlplResponse.status, 200);
  assert.ok(pdlplHtml.includes('<title>Pal Do Pal Ke Lamhe | The First Day</title>'));
  assert.ok(pdlplHtml.includes('rel="canonical" href="https://www.atmarekha.in' + pdlplPath + '"'));
  assert.ok(pdlplHtml.includes('content="A school-life story begins."'));
  assert.ok(pdlplHtml.includes('"@type":"ComicIssue"'));
  assert.ok(pdlplHtml.includes('"isAccessibleForFree":true'));
  assert.ok(sitemapXml.includes('<loc>https://www.atmarekha.in' + pdlplPath + '</loc>'), 'Sitemap must include published PDPKL chapter URLs.');
  assert.ok(!sitemapXml.includes('Unreleased PDPKL chapter'), 'Draft PDPKL chapters must not be included in the sitemap.');
  const missingPdlpl = await worker.fetch(new Request('https://www.atmarekha.in/pal-do-pal-ke-lamhe/chapter/missing-33333333-3333-4333-8333-333333333333'), env);
  assert.equal(missingPdlpl.status, 404, 'Unknown PDPKL chapter URLs must return a real 404.');
  assert.equal(missingPdlpl.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');


  const largeChapterRows = Array.from({ length: 501 }, (_, index) => ({
    id: "pagination-" + (index + 1),
    chapter_number: index + 1,
    title: "Paginated chapter " + (index + 1),
    language: "hi",
    status: "published",
    release_date: "2026-09-14T00:00:00Z",
  }));
  const paginationOffsets = [];
  cacheStore.clear();
  globalThis.fetch = async request => {
    const endpoint = new URL(request.url || request);
    if (endpoint.pathname.endsWith('/pal_do_pal_ke_lamhe_chapters') ||
        endpoint.pathname.endsWith('/stories') ||
        endpoint.pathname.endsWith('/story_chapters')) {
      return new Response('[]', { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (!endpoint.pathname.endsWith('/chapters')) {
      return new Response('[]', { status: 200, headers: { "Content-Type": "application/json" } });
    }
    const offset = Number(endpoint.searchParams.get("offset") || 0);
    const limit = Number(endpoint.searchParams.get("limit") || 500);
    paginationOffsets.push(offset);
    return new Response(JSON.stringify(largeChapterRows.slice(offset, offset + limit)), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const paginatedSitemapResponse = await worker.fetch(new Request("https://www.atmarekha.in/sitemap.xml"), env);
  const paginatedSitemapXml = await paginatedSitemapResponse.text();
  assert.equal(paginatedSitemapResponse.status, 200);
  assert.ok(paginatedSitemapXml.includes("<loc>https://www.atmarekha.in/chapter/501</loc>"), "Sitemap must include chapters after the first 500 records.");
  assert.deepEqual(paginationOffsets, [0, 500], "Worker must fetch published chapters in 500-record pages.");

  // An empty but successful Supabase response is not a valid chapter sitemap.
  // The Worker must fall back to the chapter-aware static sitemap instead.
  cacheStore.clear();
  globalThis.fetch = async () => new Response("[]", {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
  const fallbackSitemapResponse = await worker.fetch(new Request("https://www.atmarekha.in/sitemap.xml"), env);
  const fallbackSitemapXml = await fallbackSitemapResponse.text();
  assert.equal(fallbackSitemapResponse.status, 200);
  for (const path of ["/chapter/special/intro-282d54fd", "/chapter/1", "/chapter/2"]) {
    assert.ok(fallbackSitemapXml.includes("<loc>https://www.atmarekha.in" + path + "</loc>"), "Empty live chapter data must not remove the fallback chapter URL: " + path);
  }

  const redirect = await worker.fetch(new Request("http://atmarekha.in/chapters?lang=en"), env);
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get("location"), "https://www.atmarekha.in/chapters?lang=en");

  const trailingSlashRedirect = await worker.fetch(new Request("https://www.atmarekha.in/chapters/?lang=en"), env);
  assert.equal(trailingSlashRedirect.status, 301);
  assert.equal(trailingSlashRedirect.headers.get("location"), "https://www.atmarekha.in/chapters?lang=en");

  const combinedAliasRedirect = await worker.fetch(new Request("http://atmarekha.in/chapters/?lang=en"), env);
  assert.equal(combinedAliasRedirect.status, 301);
  assert.equal(combinedAliasRedirect.headers.get("location"), "https://www.atmarekha.in/chapters?lang=en");

  console.log("Worker SEO/security route tests passed.");
} finally {
  globalThis.fetch = previousFetch;
  if (previousCaches === undefined) delete globalThis.caches;
  else globalThis.caches = previousCaches;
}
