import assert from 'node:assert/strict';
import {
  chapterActionPath,
  chapterPath,
  isChapterPath,
  resolveSiteRoute,
} from '../routes.js';

const cases = [
  ['/', 'home'],
  ['/chapters', 'chapters'],
  ['/chapters', 'chapters'],
  ['/info/about', 'info/about'],
  ['/info/contact', 'info/contact'],
  ['/info/report', 'info/report'],
  ['/info/privacy', 'info/privacy'],
  ['/info/terms', 'info/terms'],
  ['/profile', 'profile'],
  ['/profile/edit', 'profile/edit'],
  ['/profile/history', 'profile/history'],
  ['/profile/favourites', 'profile/favourites'],
  ['/profile/ratings', 'profile/ratings'],
  ['/profile/comments', 'profile/comments'],
  ['/reader/user-123', 'public-profile/user-123'],
  ['/read/chapter-123', 'read-chapter/chapter-123'],
  ['/more', 'more'],
  ['/settings', 'more'],
  ['/settings/notifications', 'more'],
  ['/settings/security', 'security'],
  ['/settings/privacy', 'privacy-center'],
  ['/community', 'community'],
  ['/community/chat', 'group-chat'],
  ['/group-chat', 'group-chat'],
  ['/membership', 'membership'],
  ['/login', 'login'],
  ['/signup', 'signup'],
  ['/admin/chapters', 'admin'],
  ['/bookmarks', 'profile/favourites'],
  ['/account', 'profile'],
  ['/account/profile', 'profile'],
  ['/account/security', 'security'],
  ['/account/notifications', 'more'],
  ['/notifications', 'more'],
  ['/security', 'security'],
  ['/chapter/1', 'chapter/1'],
  ['/chapter/1/comments', 'chapter/1?panel=comments'],
  ['/chapter/1/rate', 'chapter/1?panel=rate'],
  ['/chapter/special/intro-abc123/comments', 'chapter/special/intro-abc123?panel=comments'],
  ['/pal-do-pal-ke-lamhe', 'pal-do-pal-ke-lamhe'],
  ['/pal-do-pal-ke-lamhe/read/chapter-123', 'pal-do-pal-ke-lamhe/read/chapter-123'],
  ['/pal-do-pal-ke-lamhe/rate/chapter-123', 'pal-do-pal-ke-lamhe/rate/chapter-123'],
  ['/unknown-route', 'not-found'],
];

for (const [pathname, expected] of cases) {
  assert.equal(resolveSiteRoute(pathname), expected, 'Route mismatch: ' + pathname);
}
assert.equal(resolveSiteRoute('/chapters', '?lang=en'), 'chapters?lang=en');
assert.equal(resolveSiteRoute('/chapter/1/comments', '?lang=en'), 'chapter/1?lang=en&panel=comments');
assert.equal(isChapterPath('/chapter/1'), true);
assert.equal(isChapterPath('/chapter/special/intro-abc123'), true);
assert.equal(isChapterPath('/chapter/1/comments'), false);

const chapter = { id: 'chapter-123', chapterNumber: 1, language: 'en' };
assert.equal(chapterPath(chapter), '/chapter/1?lang=en');
assert.equal(chapterActionPath(chapter, 'comments'), '/chapter/1/comments?lang=en&panel=comments');
assert.equal(chapterActionPath(chapter, 'rate'), '/chapter/1/rate?lang=en&panel=rate');

console.log('Clean route mapping tests passed: ' + cases.length + ' route cases.');
