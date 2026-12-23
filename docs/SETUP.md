# Set up your own Wayletter

This guide is for the earlier version: one trip for two with a shared password. Get [that version of the code](https://github.com/gabiygk/wayletter/tree/208dc67) first. The app in this folder doesn't use these steps.

## Put it online

You need a free [Netlify](https://www.netlify.com) account. Dragging the folder onto Netlify won't work, because the app has a server part. Run these in this folder instead:

1. Sign in: `npx netlify-cli login`
2. Create the site: `npx netlify-cli init`, then choose to create a project and deploy manually.
3. Choose your shared trip password: `npx netlify-cli env:set TRIP_PASSWORD "your password"`. Keep the word `TRIP_PASSWORD` exactly as it is and change only the part in quotes.
4. Put it online: `npx netlify-cli deploy --build --prod`

Open the address it prints. If a Netlify bar at the bottom says **Private**, click **Make public**. Until then the other traveler and the booking emails can't get in. The trip password still protects your trip.

Type the password, and fill in your names and dates. Send the address and password to the other traveler.

Run step 4 again whenever the code or a setting changes.

## Hook up email

1. Check the site is public (see above). While it's private, emails can't reach it.
2. Make a free [CloudMailin](https://www.cloudmailin.com) account. Under **Receive Email**, click **Create Address**.
3. For the target, enter `https://YOUR-SITE.netlify.app/api/inbound`. For the format, choose **JSON Normalized**. Save, and CloudMailin gives you an email address.
4. Make up a long secret: `openssl rand -hex 16`
5. Open the address in CloudMailin, then **Authorization Settings**. Use the tool there to build the header from username `trip` and your secret as the password, and save it.
6. Tell the app both values, then deploy again. Change only the parts in quotes:

   - `npx netlify-cli env:set INBOUND_SECRET "your secret"`
   - `npx netlify-cli env:set TRIP_EMAIL "the address CloudMailin gave you"`
   - `npx netlify-cli deploy --build --prod`

The Mail page now shows an address for each of you. Forward one booking to yours by hand to check that it arrives.

## Find bookings in Gmail automatically

A small script looks through your own Gmail, old emails included, and sends booking emails to the trip. Each of you sets it up once, on a computer, in your own Google account. The Mail page has the script ready to copy, with each person's address already filled in, and the same steps.

1. Open [script.google.com](https://script.google.com), signed in to the Gmail your bookings go to, and click **New project**.
2. Delete what's in the editor and paste in your script from the Mail page.
3. Save. (Pasting `gmail/trip-mail.gs` by hand instead? Put your own address from the Mail page at the top. It has `+a` or `+b` in it.)
4. Next to **Run**, choose **preview** and click **Run**. Google asks for permission the first time. It warns that the app isn't verified, because it's your own script: click **Advanced**, then **Go to ...**.
5. The log lists what would be sent. Nothing has been sent yet.
6. If the list looks right, choose **start** and click **Run**. It sends those and checks again every hour.

The permission Google asks for covers your whole mailbox. The script only searches and sends copies. Run **stop** to turn it off, and remove its access at [myaccount.google.com/connections](https://myaccount.google.com/connections).

Booked with a company it doesn't know, or going somewhere else? Add it to `SENDERS` or `PLACES` near the top.

## Gates and terminals on the day you fly

Optional. Without it everything else still works, earthquake and tsunami news included.

1. Make a [RapidAPI](https://rapidapi.com) account and subscribe to **AeroDataBox**. The free plan covers personal use.
2. Tell the app your key, then deploy again: `npx netlify-cli env:set FLIGHT_API_KEY "your key"`
3. Each flight needs its number in the name, like `United UA837`.

Gates show up from two days before a flight. The app looks more often as the flight gets closer and only while someone has it open, to stay inside the free allowance.

## Good to know

- **Who can see it:** anyone with the address and password. Change `TRIP_PASSWORD` and deploy again to sign everyone out.
- **Cost:** reading an email and "More ideas" use Claude through Netlify's AI credits. New Netlify accounts on the free plan include some each month. To use your own Anthropic key instead, set `ANTHROPIC_API_KEY`.
- **What's stored:** the trip, plus the text of each forwarded email until you answer it. The bookings found stay in the log on the Mail page, so you can put them in or take them out later. Emails with no booking in them are deleted right after reading.
- **Other services:** map pictures come from OpenFreeMap, place search from OpenStreetMap, earthquake and tsunami news from the Japan Meteorological Agency, gates from AeroDataBox, and exchange rates from Frankfurter.

## On your own computer

Copy `.env.example` to `.env`, change the values, then `npm install` and `npm run dev`. Run `npm test` for the tests. Locally, reading emails and "More ideas" need an `ANTHROPIC_API_KEY`.
