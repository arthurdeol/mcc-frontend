// Taking a shared list from a link to the app installed on an iPhone. There a link always
// opens in Safari, never in the installed app, and the two don't share what they save.
// So the person copies the link and the app opens the list from it.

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

const TAKEN_LINK = "takenListLink";

/**
 * The id of the list in the copied text, only the first time: the text stays copied, and
 * without this the same list would open every time instead of the recent ones.
 */
export function takeNewListId(copiedText) {
  const id = sharedListIdFrom(copiedText);
  if (!id || id === localStorage.getItem(TAKEN_LINK)) return null;
  localStorage.setItem(TAKEN_LINK, id);
  return id;
}
