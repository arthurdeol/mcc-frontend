// Opening shared lists in the installed app, without the link: on iPhone a link always opens
// in the browser, never in the installed app, and the two don't share what they save.

import { listDateLabel } from "./listDate";

const LAST_LIST = "lastSharedList";

/** The id of the shared list in a text (a link, or a whole WhatsApp message), or null. */
export function sharedListIdFrom(text) {
  return /\/shared-praises-list\/([A-Za-z0-9-]+)/.exec(text || "")?.[1] || null;
}

/** Remembers the last shared list opened, so the app can open it again without the link. */
export function rememberSharedList(id, list) {
  const date = listDateLabel(list?.listDate);
  const name = [list?.church, date].filter(Boolean).join(" - ");
  localStorage.setItem(LAST_LIST, JSON.stringify({ id, name }));
}

/** { id, name } of the last shared list opened, or null. */
export function lastSharedList() {
  try {
    const last = JSON.parse(localStorage.getItem(LAST_LIST));
    return last?.id ? last : null;
  } catch {
    return null;
  }
}
