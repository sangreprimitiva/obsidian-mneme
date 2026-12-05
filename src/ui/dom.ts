import { setIcon,TFile,type Vault } from 'obsidian';
import { messages } from '../i18n/catalog';
import { LOGO_SVG } from './logo';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const node = createEl(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  parent?.append(node); return node;
}
export function iconButton(parent: HTMLElement, icon: string, label: string, onClick: (event: MouseEvent) => unknown, cls = ''): HTMLButtonElement {
  const button = el('button', `mneme-icon-button ${cls}`, undefined, parent);
  button.type = 'button'; button.setAttribute('aria-label', label);
  setIcon(button, icon); button.addEventListener('click', event => { void onClick(event); }); return button;
}
export function appendLogo(parent: HTMLElement, vault: Vault, cls = '', decorative = false, alt = messages.en.logoAlt): HTMLImageElement {
  const file = vault.getAbstractFileByPath('Adjuntos/mneme.svg');
  const logo = el('img', `mneme-brain-logo ${cls}`.trim(), undefined, parent);
  logo.alt = decorative ? '' : alt;
  if (decorative) logo.setAttribute('aria-hidden', 'true');
  const fallback = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(LOGO_SVG)}`;
  logo.src = file instanceof TFile ? vault.getResourcePath(file) : fallback;
  logo.addEventListener('error', () => { logo.src = fallback; }, { once: true });
  logo.decoding = 'async'; return logo;
}
