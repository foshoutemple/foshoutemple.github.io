import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import './check-activity-calendar.mjs';
import './check-announcements.mjs';
import './check-lunar-practice.mjs';
const root=path.resolve(import.meta.dirname,'..');
const read=async(p)=>JSON.parse(await fs.readFile(path.join(root,p),'utf8'));
const copy=await read('src/data/copy.json'),days=await read('src/data/holy-days.json'),site=await read('src/data/site.json');
const birthdayDates=new Set(days.events.filter(event=>event.type==='birth').map(event=>event.date));
const leaves=(v,p='')=>typeof v==='string'?[p]:Object.entries(v).flatMap(([k,x])=>leaves(x,`${p}.${k}`));
const languages=['zh-hans','zh-hant','en'];
for(const lang of languages){assert.deepEqual(leaves(copy[lang]),leaves(copy.en));for(const field of leaves(copy[lang])){let v=copy[lang];for(const part of field.slice(1).split('.'))v=v[part];assert.ok(v.trim(),`${lang}${field} empty`);}}
const resourceSections = await read('src/data/resources.json');
assert(resourceSections && typeof resourceSections === 'object' && !Array.isArray(resourceSections), 'Resources must be grouped by section.');
for (const [section, entries] of Object.entries(resourceSections)) {
  assert(Object.hasOwn(copy.en.resources.sections, section), `Missing localized label for Resources section ${section}.`);
  assert(Array.isArray(entries), `Resources in ${section} must be an ordered list.`);
  for (const resource of entries) {
    const grouped = 'editions' in resource;
    assert(grouped !== ('url' in resource), `Provide either a URL or editions in ${section}.`);
    const links = grouped ? resource.editions : [resource];
    assert(Array.isArray(links) && links.length, `Missing resource links in ${section}.`);
    for (const {url, label} of links) {
      if (url.startsWith('/')) {
        assert(!url.startsWith('//'), `Use a site-root path for ${url}.`);
      } else {
        assert.match(new URL(url).protocol, /^https?:$/, 'External resource links must use HTTP or HTTPS.');
      }
      if (grouped) {
        for (const lang of languages) assert(label?.[lang]?.trim(), `Missing ${lang} edition label for ${url}`);
      }
    }
    for (const lang of languages) {
      assert(resource.title?.[lang]?.trim(), `Missing ${lang} resource title for ${links[0].url}`);
      assert(resource.details?.[lang]?.trim(), `Missing ${lang} resource details for ${links[0].url}`);
    }
  }
}
assert.equal(site.email,'foshoutemple@gmail.com');
assert.equal(site.timezone,'America/New_York');
const ids=new Set();let previous='';
for(const event of days.events){assert.match(event.date,/^\d{4}-\d{2}-\d{2}$/);assert.equal(new Date(`${event.date}T12:00Z`).toISOString().slice(0,10),event.date);assert(!ids.has(event.id));ids.add(event.id);assert(event.date>=previous,'events must be chronological');previous=event.date;for(const lang of languages){assert(event.title[lang]);assert(event.lunar[lang]);}}
const out=path.join(root,'dist');
async function files(dir){return(await Promise.all((await fs.readdir(dir,{withFileTypes:true})).map(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]))).flat();}
const pages=(await files(out)).filter(f=>f.endsWith('.html'));let checked=0;
for (const lang of languages) for (const route of ['', 'news/', 'services/']) {
 const html = await fs.readFile(path.join(out, lang, route, 'index.html'), 'utf8');
 const assembliesOnly = route === 'services/';
 const sectionId = assembliesOnly ? 'latest-assemblies' : 'latest-news';
 const otherId = assembliesOnly ? 'latest-news' : 'latest-assemblies';
 assert.equal(html.split(`id="${sectionId}"`).length - 1, 1, `Expected one ${sectionId} section on ${lang}/${route}`);
 assert(!html.includes(`id="${otherId}"`), `Unexpected extra announcements section on ${lang}/${route}`);
 if (assembliesOnly) {
  const section = html.match(/<section\b[^>]*id="latest-assemblies"[\s\S]*?<\/section>/)?.[0];
  assert(section?.includes(copy[lang].updates.assembliesTitle), 'Assemblies page must show the translated latest Dharma Assemblies title.');
  assert(!section.includes(`href="/${lang}/news/`), 'General news must not appear in the assemblies feed.');
  assert(html.includes('href="#activity-calendar"'), 'Services needs a shortcut to the calendar.');
  assert(section.includes(copy[lang].updates.pastAssemblies), 'The archive must be translated.');
  assert(!section.includes('<img'), 'Services should link directly to the full poster pages.');
 }
 const announcementSection = html.match(new RegExp(`<section\\b[^>]*id="${sectionId}"[\\s\\S]*?<\\/section>`))?.[0];
 assert(announcementSection && !announcementSection.includes(`/services/lunar-`), 'Recurring dates belong in the calendars, not the announcement feeds.');
}
const lunarData=await read('src/data/lunar-practice.json');
for(const lang of languages){
 const servicesHtml=await fs.readFile(path.join(out,lang,'services/index.html'),'utf8');
 const calendarHtml=await fs.readFile(path.join(out,lang,'calendar/index.html'),'utf8');
 const renderedYear=calendarHtml.match(/<h2\b[^>]*id="calendar-heading"[^>]*>(\d{4})<\/h2>/)?.[1];
 assert(lunarData.years.includes(Number(renderedYear)));
 const payload=servicesHtml.match(/data-events="([^"]+)"/)?.[1];
 assert(payload,'Activity calendar must include its event data.');
 const calendarEvents=JSON.parse(payload.replaceAll('&#34;','"').replaceAll('&quot;','"').replaceAll('&amp;','&'));
 for(const record of lunarData.dates.filter(record=>!lunarData.excludedDates.includes(record.date))){
  const slug=`lunar-${record.date}`;
  const replacedByBirthday=birthdayDates.has(record.date);
  const replacedByAnnouncement=calendarEvents.some(event=>!event.lunarDay && event.date<=record.date && record.date<=(event.endDate??event.date));
  const expectedVisible=!replacedByBirthday&&!replacedByAnnouncement;
  const items=calendarEvents.filter(event=>event.slug===slug);
  assert.equal(items.length,expectedVisible?1:0,`${lang}: overlapping birthday assemblies must replace recurring lunar entries`);
  if(expectedVisible){
   assert.equal(items[0].date,record.date);
   const html=await fs.readFile(path.join(out,lang,'services',slug,'index.html'),'utf8');
   assert(html.includes(`datetime="${record.date}"`) && html.includes(items[0].lunar[lang]),'Details must show both civil and lunar dates.');
   assert(html.includes(`activity-date=${record.date}`),'Details must return to their selected calendar date.');
   if(record.date.startsWith(`${renderedYear}-`))assert(calendarHtml.includes(`/services/${slug}/`),'Full calendar must include lunar assemblies in its rendered list.');
  } else {
   assert(!calendarHtml.includes(`/services/${slug}/`),'Full calendar must omit superseded recurring dates.');
  }
 }
}
for(const file of pages){const html=await fs.readFile(file,'utf8');assert(!html.includes('undefined'),'undefined rendered');for(const m of html.matchAll(/(?:href|src)="([^"#]+)(?:#[^"]*)?"/g)){const raw=m[1];if(/^(https?:|mailto:|data:|tel:)/.test(raw))continue;const relative=decodeURIComponent(raw.split('?')[0]);let target=relative.startsWith('/')?path.join(out,relative):path.resolve(path.dirname(file),relative);try{if((await fs.stat(target)).isDirectory())target=path.join(target,'index.html');await fs.access(target);checked++;}catch{throw new Error(`Broken internal URL ${raw} in ${path.relative(out,file)}`)}}}
const entry=await fs.readFile(path.join(out,'index.html'),'utf8');
const languageScript=[...entry.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('navigator.languages'));
assert(languageScript,'Language redirect script must exist');
for(const [preferences,saved,expected] of [
 [['zh-CN'],null,'zh-hans'],[['zh-TW'],null,'zh-hant'],[['zh-HK'],null,'zh-hant'],
 [['zh-Hant'],null,'zh-hant'],[['en-US'],null,'en'],[['fr-FR','en'],null,'en'],
 [['ja-JP'],null,'zh-hant'],[['en-US'],'zh-hans','zh-hans'],[['en-US'],'invalid','en'],
]){
 let destination;
 vm.runInNewContext(languageScript,{navigator:{languages:preferences,language:preferences[0]},localStorage:{getItem:()=>saved},location:{search:'?year=2027',hash:'#main',replace:url=>destination=url}});
 assert.equal(destination,`/${expected}/?year=2027#main`);
}
const origin=new URL(process.env.SITE_URL || 'https://foshoutemple.github.io');
const sitemapIndex=await fs.readFile(path.join(out,'sitemap-index.xml'),'utf8');
const sitemapFiles=[...sitemapIndex.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
assert(sitemapFiles.length,'Sitemap index must reference a sitemap');
const sitemapUrls=[];
for(const url of sitemapFiles){
 assert.equal(url.origin,origin.origin,'Sitemap must use the deployed domain');
 const xml=await fs.readFile(path.join(out,url.pathname),'utf8');
 for(const entry of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)){
  const location=entry[1].match(/<loc>([^<]+)<\/loc>/)?.[1];
  assert(location,'Each sitemap entry must have a URL');
  sitemapUrls.push(location);
  for(const tag of ['zh-Hans','zh-Hant','en'])assert(entry[1].includes(`hreflang="${tag}"`),`Missing ${tag} sitemap alternate for ${location}`);
 }
}
const contentPages=pages.filter(file=>/^(zh-hans|zh-hant|en)\//.test(path.relative(out,file).replaceAll('\\','/')));
const expectedUrls=[];
for(const file of contentPages){
 const pathname=`/${path.relative(out,file).replaceAll('\\','/').replace(/index\.html$/,'')}`;
 const expected=new URL(pathname,origin).href;
 expectedUrls.push(expected);
 const html=await fs.readFile(file,'utf8');
 assert(html.includes(`rel="canonical" href="${expected}"`),`Incorrect canonical URL for ${pathname}`);
 assert(!/<meta\b(?=[^>]*name="(?:robots|googlebot)")(?=[^>]*content="[^"]*(?:noindex|none))[^>]*>/i.test(html),`Indexing is blocked for ${pathname}`);
}
assert.deepEqual(sitemapUrls.slice().sort(),expectedUrls.slice().sort(),'Sitemap must include every content page exactly once');
const robots=await fs.readFile(path.join(out,'robots.txt'),'utf8');
assert.match(robots,/User-agent: \*/);
assert(!/^Disallow:\s*\/\s*$/m.test(robots),'robots.txt must not block the website');
assert(robots.includes(`Sitemap: ${new URL('/sitemap-index.xml',origin).href}`));
console.log(`PASS: ${languages.length} complete languages; ${days.events.length} dated observances; ${pages.length} pages; ${checked} internal links/assets; 9 browser-language cases; ${sitemapUrls.length} sitemap URLs with language alternates and valid canonicals.`);
