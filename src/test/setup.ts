// ============================================================
// src/test/setup.ts
// Global test setup for Vitest + Testing Library
// ============================================================
import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.setAttribute('lang', 'en');
  document.documentElement.setAttribute('dir', 'ltr');
  document.documentElement.classList.remove('font-arabic');
});
