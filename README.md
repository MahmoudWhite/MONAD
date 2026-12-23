# MONAD website

Hypnotherapy & RTT® with Mona, in Beirut and online. A plain static site
(HTML, CSS, a little JavaScript, no build step) that adapts to phone, iPad and desktop.

## Files (all in the main folder)

| File | What it is |
| --- | --- |
| `index.html` | Home: video opening, messages in a bottle, Personal Reset, Monad Room, MONAD Business, about Mona, test invite (hidden once the test is done) |
| `test.html` | The 5-minute test |
| `about.html` | About Mona |
| `personal-reset.html` | Personal Reset |
| `companies.html` | MONAD for companies |
| `style.css` | All the styling |
| `main.js` | Menu, video fallback, bottle-message slider, the test, FAQs |
| `render.yaml` | Settings for Render |

## Editing text

Text in `[square brackets]` is a placeholder. On GitHub open the file, click the
pencil, replace the text and click **Commit changes**. Render updates the site by itself.

- Test questions: in `index.html`, search for `[Question` and `[Answer`.
- Monad Room dates: in `index.html`, search for `[DD]` and `[Month]`.
- Your portrait: replace the `[Your portrait here]` box with `<img src="mona.jpg" alt="Mona">`
  and upload `mona.jpg` to the repository.

## Photos and video

Free stock media, linked from their sites:
- Opening video: Mixkit ("Beautiful aerial shot of beach shore", free Mixkit licence).
- Photos: Unsplash (free Unsplash licence). Nature and sea scenes only, no people.

To use your own, upload a file to the repository and replace the link in the HTML
(for example `src="hero.mp4"`). Keeping files in the repository is also more reliable
than linking to other sites.

## Deploying on Render

New → Static Site → choose this repository. Build Command: leave empty.
Publish Directory: `.` — then add monadtherapy.com under Settings → Custom Domains.

## Beach videos
Further down the pages, the photos are now looping beach videos from Mixkit (free Mixkit licence), loaded only when they scroll into view: 4119, 38948, 4999, 44496, 1086, 44498. Each one keeps the old photo as its still image while it loads.

## Theme videos (Pexels, free Pexels licence)
- Personal Reset, homepage: mirror on the beach at sunset (pexels.com/video/34076518)
- Personal Reset page: mirror on the sand reflecting the waves (pexels.com/video/34076517)
- Monad Room: beach gathering, white tables and umbrellas at sunset (pexels.com/video/38591835)
- MONAD Business, homepage: meeting room with sea view (pexels.com/video/11385038)
- Companies page: empty glass meeting room (pexels.com/video/5716999)
- Homepage opening: drone shot of a sunset over wet sand (pexels.com/video/13512568)
- Footer: silhouettes walking along the shore at sunset (pexels.com/video/31472062)
- Monad Room: bonfire by the shore (pexels.com/video/7147510)
