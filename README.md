# The Ninth Landing: Stage 2 prototype

Two players, two iPhones, one stepwell. All steps below are done in Safari.

## Step 1: Put the files on GitHub
1. In the Files app, tap the ZIP to unzip it.
2. Go to github.com, make a free account, then create a **public** repository (for example `ninth-landing`) and tick "Add a README".
3. In the repository choose **Add file > Upload files > choose your files**. In Files, select every file from the unzipped folder, then **Commit changes**.
   All files must sit at the top level of the repository, not inside a folder.

## Step 2: Turn on your link
1. Repository **Settings > Pages**.
2. Source: **Deploy from a branch**, branch **main**, folder **/ (root)**, Save.
3. Wait a few minutes. Your link is `https://YOURNAME.github.io/ninth-landing/`.
4. Open it and tap **Look around alone**. If you see the stepwell and can walk, the game files work.

## Step 3: Set up online play (free, no card)
If a page looks cramped, tap **aA > Request Desktop Website** in Safari.
1. Go to console.firebase.google.com and **create a project** (Google Analytics off).
2. **Build > Realtime Database > Create database**. Location: Singapore. Start in **locked mode**.
3. Open the database **Rules** tab. Delete everything, paste the whole of `database-rules.json`, **Publish**.
4. **Build > Authentication > Get started > Sign-in method > Anonymous > Enable**.
5. **Project settings** (gear) **> Your apps > web icon `</>`**, register an app. Copy the `firebaseConfig` lines.
6. Check the copied lines include `databaseURL`. If not, copy it from the top of the Realtime Database page.
7. On GitHub open `config.js`, tap the pencil, replace the lines inside `{ }` with yours, and **Commit changes**.
   Keep the word `export` at the start.
8. **Authentication > Settings > Authorized domains > Add domain**: `YOURNAME.github.io`.

## Step 4: Play
1. Open your link, tap **Create room**, then **Invite** to send it to your friend.
2. Your friend opens the link and taps **Join / rejoin**.
3. Turn the phones sideways. For full screen use **Share > Add to Home Screen**.
   The Home Screen version may count as a new player, so stick to one of Safari or the icon during a game.

**Controls:** left thumb moves, right thumb looks. Jump, hold Lamp/Bell, Ping.
**If you disconnect:** open the same link in the same Safari and tap Join / rejoin.

## Puzzle solution (spoiler)
1. Ira holds the lamp on the first golden circle; Kabir crosses.
2. Kabir holds the first bell; Ira crosses on the rafts.
3. Kabir holds the second bell; Ira crosses.
4. Ira holds the far lamp; Kabir crosses. Both walk to the door.

## Test checklist
- Two different networks (one on Wi-Fi, one on mobile data)
- Each sees the other move, and both see bridges appear
- Lock one phone for 20 seconds, unlock, and check it recovers
- Note frame rate and heat after 10 minutes

If a red box appears, screenshot it and send it to Claude.
