import { cleanup, configure } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeEach, vi } from 'vitest';
import '../src/i18n/i18n.js'; // main.jsx does this in the real app

// How long findBy... waits for an element. The default, 1 second, is too short on a busy computer.
configure({ asyncUtilTimeout: 5000 });

// jsdom cannot scroll: scrollTo prints an error, and scrollIntoView does not exist.
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};

// jsdom does not have these two functions of <dialog>, so we add simple ones.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event('close')); // the browser does this too
};

// Every test starts in Arabic, even if the one before it changed the language.
beforeEach(async () => {
  await i18next.changeLanguage('ar');
});

afterEach(() => {
  cleanup(); // removes the page that render() added
  vi.unstubAllGlobals(); // removes the fake fetch
});
