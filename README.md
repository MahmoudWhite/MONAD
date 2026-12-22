# MONAD website

Hypnotherapy & RTT® with Mona, in Beirut and online. A plain static site
(HTML, CSS, a little JavaScript, no build step) that adapts to phone, iPad and desktop.

## Files (all in the main folder)

| File | What it is |
| --- | --- |
| `index.html` | Home: video opening, intro, messages in a bottle, the 5-minute test, Monad Room, Personal Reset, companies & universities, about Mona |
| `about.html` | About Mona |
| `personal-reset.html` | Personal Reset |
| `companies.html` | MONAD for companies |
| `universities.html` | MONAD for universities |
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
