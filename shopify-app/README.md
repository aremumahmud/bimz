# Bimz Checkout (Shopify app)

Adds a **"Back to Bimz Hair"** button to Shopify's **Thank you** and **Order status** pages.

How it works:
- When the site starts a checkout (`/api/checkout` → `lib/shopify/cart.ts`), it saves its own address on the cart as the hidden attribute `_bimz_return`.
- The button links back to that address with `?checkout=done`. On staging that's the staging site; after launch it's bimzhair.com.
- On arrival, the site empties the bag that was just bought (`context/CartContext.tsx`).
- Only Bimz addresses are allowed: bimzhair.com, www, and `*.aremumahmud2003.workers.dev`. Anything else falls back to the "Website address" setting, then to bimzhair.com.

This is a **separate app** from the one the site uses for the Admin API, so deploying it can't change that app's access or settings. It needs no API access, no network access and no customer data.

## One-time setup

From this folder (`shopify-app/`):

1. `npm install`
2. `npm run link`
   - Sign in to Shopify in the browser when asked. Use the account that owns Bimz Hair, **not** another business's account. The app is created in whichever developer organisation you sign in to. If the wrong one is signed in, run `npx shopify auth logout` first.
   - Choose **"Yes, create it as a new app"** and name it **Bimz Checkout**.
   - This fills in `client_id` in `shopify.app.toml`.
3. `npm run deploy`
   - Uploads the extension and releases a version. Confirm when asked.
4. Install the app on the store.
   - In the Shopify Dev Dashboard, open **Bimz Checkout** → **Distribution / Install app**.
   - Choose **bimzhair.myshopify.com** and install.
5. Add the button to the pages.
   - In Shopify Admin, go to **Settings → Checkout → Customize**.
   - Open the **Thank you** page in the page menu (top), then **Add app block → Back to Bimz**. Save.
   - Do the same on the **Order status** page.
   - In the block settings, optionally set **Website address** to `https://bimzhair.com`, which is used if the tag is missing, and change the button text.

## Testing on staging

1. Turn on Shopify Payments test mode (**Settings → Payments → Shopify Payments → Test mode**).
2. On staging, add a piece to the bag and check out with card `4242 4242 4242 4242`.
3. On the Thank you page, **Back to Bimz Hair** should open the staging site, and the bag should be empty.
4. Turn test mode off.

## Changing it later

Edit `extensions/back-to-bimz/src/*` and run `npm run deploy` again. `npx shopify app build` checks that it compiles without deploying.
