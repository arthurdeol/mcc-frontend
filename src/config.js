/**
 * Address of the API. Production by default; to use another one (a local API, a test
 * environment), set REACT_APP_API_URL when starting or building the site, for example:
 *   REACT_APP_API_URL=http://localhost:5191 yarn start
 */
export const API_URL = (process.env.REACT_APP_API_URL || "https://mccapi.up.railway.app").replace(/\/+$/, "");

/** The test site (netlify.toml sets this for dev--mccsongbook.netlify.app), not the official one. */
export const isDevSite = () => process.env.REACT_APP_DEV_SITE === "true";

/** The official site: links shared with other people always go to it, also from the test site. */
export const SITE_URL = "https://mccsongbook.netlify.app";
