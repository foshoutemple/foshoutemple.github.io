export function normalizeEventDate(value, source) {
  const invalid = () => new Error(`Invalid event date in ${source}: expected a valid YYYY-MM-DD date.`);
  let date;
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) throw invalid();
    date = value.toISOString().slice(0, 10);
  } else if (typeof value === 'string') {
    date = value.trim();
  } else {
    throw invalid();
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw invalid();
  const parsed = new Date(`${date}T12:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw invalid();
  return date;
}

function localizedText(value, field, source) {
  for (const lang of ['zh-hans', 'zh-hant', 'en']) {
    if (typeof value?.[lang] !== 'string' || !value[lang].trim()) {
      throw new Error(`Missing ${field}.${lang} in ${source}: published entries need all three languages.`);
    }
  }
}

function announcementImage(image, source) {
  if (image == null) return null;
  const validateSource = (value, field) => {
    if (typeof value !== 'string' ||
        !/^\/images\/[^?#\\%]+\.(?:png|jpe?g|webp|avif)$/i.test(value) ||
        value.split('/').some(part => part === '.' || part === '..')) {
      throw new Error(`Invalid ${field} in ${source}: use a local image under /images/.`);
    }
  };
  if (typeof image !== 'object' || Array.isArray(image)) {
    throw new Error(`Invalid image in ${source}: use image metadata or null.`);
  }
  if (typeof image.src === 'string') {
    validateSource(image.src, 'image.src');
  } else {
    for (const lang of ['zh-hans', 'zh-hant', 'en']) {
      validateSource(image.src?.[lang], `image.src.${lang}`);
    }
  }
  for (const dimension of ['width', 'height']) {
    if (!Number.isInteger(image[dimension]) || image[dimension] <= 0) {
      throw new Error(`Invalid image.${dimension} in ${source}: use the original image dimensions.`);
    }
  }
  localizedText(image.alt, 'image.alt', source);
  return image;
}

export function announcementImageSource(image, lang) {
  if (image == null) return null;
  return typeof image.src === 'string' ? image.src : image.src[lang];
}

function publishedEntries(modules, reservedSlugs = []) {
  const slugs = new Set(reservedSlugs);
  return Object.entries(modules)
    .filter(([, module]) => module.frontmatter?.draft === false)
    .map(([source, module]) => {
      const entry = module.frontmatter;
      if (typeof entry.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug) || slugs.has(entry.slug)) {
        throw new Error(`Invalid or duplicate slug in ${source}: use a unique lowercase name with hyphens.`);
      }
      slugs.add(entry.slug);
      for (const field of ['title', 'description']) localizedText(entry[field], field, source);
      for (const field of ['dedication', 'registration']) {
        if (entry[field] != null) localizedText(entry[field], field, source);
      }
      const date = normalizeEventDate(entry.date, source);
      const endDate = entry.endDate == null ? undefined : normalizeEventDate(entry.endDate, `${source} endDate`);
      if (endDate && endDate < date) throw new Error(`Invalid endDate in ${source}: it cannot precede date.`);
      const publishedDate = entry.publishedDate == null ? date : normalizeEventDate(entry.publishedDate, source);
      if (entry.replacesLunarPractice != null && typeof entry.replacesLunarPractice !== 'boolean') {
        throw new Error(`Invalid replacesLunarPractice in ${source}: use true or false.`);
      }
      // Fo Shou Temple's default Dharma Assembly start is 10:00 Philadelphia time.
      // An explicitly supplied time (including a future exception) remains unchanged.
      const time = entry.time == null ? '10:00' : entry.time;
      return {...entry, date, endDate, publishedDate, time, image: announcementImage(entry.image, source)};
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export function publishedEvents(modules, reservedSlugs = []) {
  return publishedEntries(modules, ['sunday', ...reservedSlugs]);
}

// The notice spans a season, but only its scheduled dates replace regular practice.
export function calendarServices(notices) {
  return notices.flatMap(notice => {
    if (!notice.schedule) return [notice];
    if (!Array.isArray(notice.schedule) || !notice.schedule.length) throw new Error(`Empty schedule: ${notice.slug}`);
    return notice.schedule.flatMap((item,index) => {
      const source = `${notice.slug} schedule item ${index+1}`;
      for (const key of ['title','lunar','description']) localizedText(item[key],key,source);
      const start = normalizeEventDate(item.date,source);
      const end = normalizeEventDate(item.endDate ?? item.date,source);
      if (start < notice.date || end < start || end > (notice.endDate ?? notice.date)) {
        throw new Error(`Date outside announcement: ${source}`);
      }
      const days = [];
      for (let d = Date.parse(start); d <= Date.parse(end); d += 86400000) {
        const date = new Date(d).toISOString().slice(0,10);
        days.push({slug:notice.slug, date, title:item.title, time:item.time ?? '',
          lunar:start===end ? item.lunar : undefined, holyDayId:item.holyDayId,
          sessionId:`${notice.slug}-${index}-${date}`});
      }
      return days;
    });
  });
}

export function publishedNews(modules) {
  return publishedEntries(modules);
}

export function latestUpdates(news, events) {
  return [
    ...news.map(entry => ({...entry, route: 'news'})),
    ...events.map(entry => ({...entry, route: 'services'})),
  ].sort((a, b) => (b.publishedDate || b.date).localeCompare(a.publishedDate || a.date)
    || b.date.localeCompare(a.date) || a.route.localeCompare(b.route) || a.slug.localeCompare(b.slug));
}
