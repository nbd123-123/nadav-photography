# NBD Visions

האתר של נדב בן דוד, צלם אירועים, תדמית ורחוב. אתר סטטי בעברית (RTL).

## הרצה
```bash
npm install
npm run build     # בונה ל-dist/ ובודק קישורים ותמונות
npm run serve     # תצוגה מקומית של dist/
```

## להוסיף סדרה לתיק העבודות (כשתי דקות)
1. לשים את התמונות ב-`img/<שם>/` (JPEG, צלע ארוכה 2500px).
2. להוסיף ב-`content/site.json`, תחת הקטגוריה המתאימה, רשומה ב-`series`:
   ```json
   {"id": "my-event", "title": "שם האירוע", "meta": "שורת משנה", "photos": [{"file": "img/my-event/01.jpg", "alt": "תיאור התמונה"}]}
   ```
   גוון הרקע מחושב מהתמונה הראשונה. אפשר לקבוע אותו ידנית עם `"tint": "#RRGGBB"`.
3. `npm run build`.

## להוסיף גלריית לקוח עם הורדות
1. `npm run import -- "<תיקייה עם קובצי JPEG מיוצאים>" <slug>` – מקטין לצלע ארוכה 2400px ושומר ב-`galleries/<slug>/`.
2. להוסיף ב-`content/site.json` תחת `galleries`:
   ```json
   {"slug": "my-event", "short": "my-event", "title": "שם האירוע", "date": "1.1.2027"}
   ```
   `short` הוא הקישור הקצר (`/my-event`). אופציונלי: `tint`, `lead` (שם קובץ לתמונת השיתוף), `note`.
3. `npm run build`. הגלריה בכתובת `/g/<slug>/`, לא רשומה במנועי חיפוש ולא מקושרת מהאתר.

## פריסה
Cloudflare Pages: פקודת בנייה `npm run build`, תיקיית פלט `dist`. הדומיין המתוכנן רשום ב-`siteUrl` בתוך `content/site.json` (משמש לתמונות השיתוף).
