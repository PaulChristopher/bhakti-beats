// Menu entries "How to use…", "About…", "Report a problem…" and "Donate": each opens a
// Bootstrap dialog (native <dialog>). See CONCEPT.md, section 5b.
//
// All external addresses live here. DONATE_URL is a placeholder until the
// PayPal donation page exists.
import { Dialog, Menu } from '../vendor/bootstrap/js/bootstrap.bundle.min.js';
import { APP_VERSION } from './version.js';
import { isStandalone } from './compat.js';

const REPO_URL = 'https://github.com/PaulChristopher/bhakti-beats';
const AUTHOR_URL = 'https://github.com/PaulChristopher';
const EMAIL = 'granularity@web.de';
const BHAKTI_URL = 'https://bhaktistuttgart.de/';
const DONATE_URL = 'https://bhaktistuttgart.de/';

/** Details that help to reproduce a problem (no personal data). */
function reportDetails() {
  return [
    `App version: ${APP_VERSION}`,
    `Installed: ${isStandalone() ? 'yes' : 'no'}`,
    `Browser: ${navigator.userAgent}`,
  ].join('\n');
}

function issueUrl() {
  const body = `**What happened?**\n\n\n**What did you expect?**\n\n\n---\n${reportDetails()}\n`;
  return `${REPO_URL}/issues/new?body=${encodeURIComponent(body)}`;
}

function mailUrl(subject, body = '') {
  const query = `subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
  return `mailto:${EMAIL}?${query}`;
}

/**
 * Sets .has-more on a scrolling dialog body while text is hidden below,
 * which shows a fade at its bottom edge (app.css). Checked on scroll and
 * whenever the size changes, which includes opening the dialog.
 */
export function watchOverflow(body) {
  if (!body) return;
  const update = () => {
    body.classList.toggle('has-more', body.scrollHeight - body.scrollTop - body.clientHeight > 2);
  };
  body.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(body);
}

/**
 * @param {object} elements
 * @param {HTMLElement} elements.menuButton – the menu toggle (gets focus back)
 * @param {HTMLElement} elements.menuList   – the menu with .menu-item[data-action]
 * @param {Record<string, HTMLDialogElement>} elements.dialogs – by data-action
 */
export function setupMenu({ menuButton, menuList, dialogs }) {
  const links = {
    author: () => AUTHOR_URL,
    email: () => mailUrl('Bhakti Beats'),
    bhakti: () => BHAKTI_URL,
    license: () => `${REPO_URL}/blob/main/LICENSE`,
    source: () => REPO_URL,
    // Built when the dialog opens, so that "Installed" is current.
    'report-github': issueUrl,
    'report-email': () => mailUrl('Bhakti Beats: problem report',
      `What happened?\n\n\nWhat did you expect?\n\n\n---\n${reportDetails()}\n`),
    donate: () => DONATE_URL,
  };

  for (const element of document.querySelectorAll('[data-app-version]')) {
    element.textContent = APP_VERSION;
  }

  for (const dialog of Object.values(dialogs)) {
    // Links that leave the app also close their dialog (the click still opens the page).
    for (const link of dialog.querySelectorAll('a[data-close]')) {
      link.addEventListener('click', () => Dialog.getOrCreateInstance(dialog).hide());
    }
    watchOverflow(dialog.querySelector('.dialog-body'));
  }

  menuList.addEventListener('click', (event) => {
    const item = event.target.closest('.menu-item[data-action]');
    const dialog = item && dialogs[item.dataset.action];
    if (!dialog) return;
    for (const link of dialog.querySelectorAll('a[data-link]')) {
      link.href = links[link.dataset.link]();
    }
    // Close the menu first; focus returns to the menu button afterwards.
    Menu.getInstance(menuButton)?.hide();
    Dialog.getOrCreateInstance(dialog).show(menuButton);
    // Always start at the top, also when the dialog was scrolled last time.
    const body = dialog.querySelector('.dialog-body');
    if (body) body.scrollTop = 0;
  });
}
