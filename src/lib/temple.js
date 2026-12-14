import copy from '../data/copy.json';
import calendar from '../data/holy-days.json';
import site from '../data/site.json';
import lunarPractice from '../data/lunar-practice.json';
import {buildLunarPracticeEvents, suppressOverlappingLunarEvents} from './lunar-practice.js';

export { copy, calendar, site, lunarPractice };
export const defaultDharmaTime = '10:00';
const generatedLunarEvents = buildLunarPracticeEvents(lunarPractice, copy);
export const lunarEvents = suppressOverlappingLunarEvents(generatedLunarEvents, calendar.events.filter(e => e.type === 'birth'));
export const calendarEntries = [
  ...calendar.events.map(event => ({...event, route:`calendar/${event.id}`})),
  ...lunarEvents.map(event => ({...event, id:event.slug, type:'assembly', route:`services/${event.slug}`})),
].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
export const languages = ['zh-hans', 'zh-hant', 'en'];
export const languageNames = { 'zh-hans': '简体中文', 'zh-hant': '繁體中文', en: 'English' };
export const locales = { 'zh-hans': 'zh-CN', 'zh-hant': 'zh-TW', en: 'en-US' };
export const langTags = { 'zh-hans': 'zh-Hans', 'zh-hant': 'zh-Hant', en: 'en' };
export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const asset = (path) => `${base}/${path.replace(/^\//, '')}`;
export const link = (lang, page = '') => `${base}/${lang}/${page ? `${page.replace(/^\/|\/$/g, '')}/` : ''}`;
export const dateObject = (date) => new Date(`${date}T12:00:00Z`);
export const dateText = (date, lang, options = {year:'numeric',month:'long',day:'numeric',weekday:'long'}) => new Intl.DateTimeFormat(locales[lang], {...options,timeZone:'UTC'}).format(dateObject(date));
export function dateRangeText(start, end, lang) {
  const options = {year:'numeric', month:'long', day:'numeric'};
  if (lang === 'en') {
    return new Intl.DateTimeFormat(locales[lang], {...options, timeZone:'UTC'}).formatRange(dateObject(start), dateObject(end));
  }
  const endOptions = start.slice(0, 7) === end.slice(0, 7) ? {day:'numeric'}
    : start.slice(0, 4) === end.slice(0, 4) ? {month:'long', day:'numeric'}
    : options;
  return `${dateText(start, lang, options)}至${dateText(end, lang, endOptions)}`;
}
export function assemblyTimeText(entry, lang) {
  const t = copy[lang];
  if (!entry.time) return t.activityCalendar.pendingTime;
  return entry.endDate && entry.endDate > entry.date
    ? t.updates.dailyStart.replace('{time}', entry.time)
    : entry.time;
}
export const monthText = (date, lang) => dateText(date, lang, {month:lang === 'en' ? 'short':'numeric'});
export const dayText = (date) => date.slice(8, 10);
export const todayInPhilly = () => new Intl.DateTimeFormat('en-CA', {timeZone:site.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const getUpcoming = (limit = 3) => calendar.events.filter(e => e.date >= todayInPhilly()).slice(0, limit);
export function resolveLanguage(preferences = []) {
  for (const language of preferences) {
    const l = language.toLowerCase();
    if (l.startsWith('zh')) return /hant|tw|hk|mo/.test(l) ? 'zh-hant' : 'zh-hans';
    if (l.startsWith('en')) return 'en';
  }
  return site.defaultLanguage;
}
