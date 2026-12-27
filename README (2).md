# MONAD private area and booking

Mona's private client files, behind a password and a 2-step code from her phone.
It runs on your own server, together with the public website.

## What it does

- **Private address:** `monadtherapy.com/mona-space/`. It isn't linked anywhere on the site, and search engines are told to skip it.
- **Two-step login:** first the email and password, then a 6-digit code from an authenticator app on Mona's phone.
- **Lockout:** after 5 wrong tries, logins are blocked for 15 minutes.
- **Automatic log out:** after 8 hours.
- **A file for each client, only after they book.** Each time someone books in Acuity, Acuity tells the server, and the client's file is created or updated with their name, email, phone and appointments. Cancellations are marked too.
- **In each file:** Mona can edit the name and phone, write private notes, see every appointment, or delete the file.
- **Bookings made by phone or in person:** use "Add a booking" to add them by hand.
- **Where the data lives:** client files stay in the `data` folder on the server. They are never part of the website files, never on GitHub, and never sent anywhere else.

## Setting it up on the server (needs Node.js 18 or newer)

1. Upload this folder to the server.
2. Make a folder called `site` inside it, and put the website files from the website zip into it.
3. In the server's terminal, inside this folder, run:
   ```
   node setup.js
   ```
   Mona types her email and a password of 12 characters or more. The password is stored only as a scrambled hash, never as plain text.
4. `setup.js` then shows a key. On Mona's phone, open Google Authenticator, Microsoft Authenticator or 1Password, add an account, choose "Enter a setup key", and type the key in.
5. Optional: when `setup.js` asks for the Acuity User ID and API Key, copy them from Acuity under **Integrations > API**.
6. Start the server:
   ```
   node server.js
   ```
   To keep it running after you close the terminal, use the host's "Node.js app" tool or `pm2 start server.js`.
7. In Acuity, under **Integrations > API > Webhooks**, set the webhook URL to:
   ```
   https://monadtherapy.com/hooks/acuity
   ```

## Important

- **HTTPS:** the site must run on https. Most hosts give a free certificate. Login cookies are only sent over https.
- **Backups:** back up the `data` folder regularly. It holds every client file.
- **Changing the password or the phone code:** run `node setup.js` again.
- **Changing the private address:** start the server with `ADMIN_PATH=another-name node server.js`.
- **Never upload the `data` folder** to GitHub or to the public website.


## Booking (replaces Acuity)

The whole booking now lives on the website, inside the same "Enter MONAD" card. No Acuity needed.

**How it works for clients**
1. "Book your reset", "Bring MONAD to your team", "Tell me when it opens" and "Book a session" all open the booking card.
2. They enter MONAD (create an account, or sign in), pick a day and a time for the free 20-minute discovery call, and choose WhatsApp, Google Meet or Zoom.
3. A circle and check mark confirm it. They can add it to Apple, Google or Outlook calendar, edit their info, reschedule or cancel, and see "My appointments".
4. They and Mona both get an email with a calendar invitation.

**After the call**
- 20 minutes after the call starts, Mona gets an email: "Confirm the session". The client also shows under **Bookings → Waiting for you** in her private page.
- Mona shapes the session there (name, length, in person or online, price, a note) and presses **Confirm the session**.
- The client gets an email with a link, opens the same card on the website, and picks their session time.
- Everything shares one calendar: a time taken by a call can never be booked for a session, and Mona's busy times in Google Calendar are hidden.

**Set it up once (in the private page → Settings)**
- **Open hours:** already set like her Acuity (Monday to Thursday, 9:00-10:30 and 16:00-18:00, Beirut time). Change them any time.
- **Google Calendar:** paste her calendar's "Secret address in iCal format" (Google Calendar → Settings → her calendar → Integrate calendar). This hides her busy times. Every booking is also emailed to her as an invitation, so it lands in her Google Calendar and her iPhone calendar.
- **Meeting links:** her Google Meet link and Zoom personal link. WhatsApp uses her number.
- **Emails:** make a free account at resend.com, add the domain monadtherapy.com there (it gives a few DNS records to add in Squarespace → Domains → DNS), then paste the API key. Until a key is set, emails are saved in `data/outbox` instead of being sent.

**Important:** the booking only works when the website runs from this server (`node server.js`, with the website files in the `site` folder). A plain static host shows the card but cannot save bookings.
