# Test site (MCC DEV)

`https://dev--mccsongbook.netlify.app` is published by Netlify from the `dev` branch, to try
changes, also on a phone, before they go to `master` (the official site).

- It installs as another app, "MCC DEV" with a blue icon, next to the official one. The two
  don't share anything saved on the device.
- It uses the **real API and database**: a list sent or a song changed in its admin is real.
  To use another API, set `REACT_APP_API_URL` under `[context.branch-deploy.environment]`.
- A list sent from it has a link to the official site. To see it in the test site, change the
  start of the link.

## How to use

1. Make the change on its own branch, made from `master`, and open its pull request to `master`.
2. Merge that branch into `dev` and push: the test site updates in about 2 minutes.
3. Approved? Merge the pull request to `master`. Never merge `dev` into `master`: it may hold
   other changes still being tried.

## How it works

`netlify.toml`, `[context.branch-deploy]`: builds the same site, then `dev-site/brand.js` changes
the name and the icons, and `REACT_APP_DEV_SITE` shows the "DEV - real data" badge. Netlify
publishes the branch only while it is allowed in Project configuration > Developer settings >
Branches and deploy contexts.
