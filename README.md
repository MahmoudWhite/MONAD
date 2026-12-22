# MONAD website

The MONAD website: Hypnotherapy & RTT® with Mona, in Beirut and online.
It is a plain static site (HTML, CSS and a little JavaScript) with no build step,
and it adapts to phones, iPads and desktops.

## Files

All files sit together in the main folder (no sub-folders needed).

| File | What it is |
| --- | --- |
| `index.html` | Home page: beach hero, messages in a bottle, the 5-minute test, Monad Room, Personal Reset, companies & universities, contact |
| `about.html` | About Mona |
| `personal-reset.html` | Personal Reset page |
| `companies.html` | MONAD for companies |
| `universities.html` | MONAD for universities |
| `style.css` | Shared styles: menu, phone and iPad adjustments |
| `main.js` | Menu, beach movement, bottle messages, the test, FAQs |
| `render.yaml` | Settings for Render |

## Editing text

All text in `[square brackets]` is a placeholder. Open the `.html` file in GitHub
(pencil icon), replace the text, then click **Commit changes**. Render updates the
live site by itself a minute later.

- **Testimonials (bottles):** edit the `MESSAGES` list at the top of `main.js`.
- **Test questions:** in `index.html`, search for `[Question` and `[Answer`.
- **Monad Room dates:** in `index.html`, search for `[MONTH]` and `[DD]`.

## Deploying on Render

1. On [render.com](https://render.com), click **New → Static Site** and connect this repository.
2. Leave **Build Command** empty and set **Publish Directory** to `.`
3. Click **Create Static Site**. The site goes live at a `….onrender.com` address.
4. To use monadtherapy.com, open the site's **Settings → Custom Domains**, add the
   domain, then update the DNS records at your domain provider as Render shows.

## Still to connect

- The **contact form** and **"Save my spot"** buttons need a form service (for
  example Formspree or Tally) or a booking link, because a static site has no server.
- The **[Book button]** links should point to the real booking page.
