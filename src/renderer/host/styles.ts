/**
 * Os cards são documentos `about:blank` abertos pelo host. Os estilos do host (CSS dos
 * widgets e do vidro) são copiados como texto para cada card, e recopiados quando o
 * host muda de estilos (recarga a quente do Vite em desenvolvimento).
 */

const targets = new Set<Document>();
let observer: MutationObserver | undefined;
let pending: ReturnType<typeof setTimeout> | undefined;

function collectCss(): string {
  const parts: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) parts.push(rule.cssText);
    } catch {
      // Folha de outra origem: não há nenhuma no app.
    }
  }
  return parts.join('\n');
}

function apply(target: Document, css: string): void {
  let style = target.getElementById('dg-styles') as HTMLStyleElement | null;
  if (!style) {
    style = target.createElement('style');
    style.id = 'dg-styles';
    target.head.appendChild(style);
  }
  if (style.textContent !== css) style.textContent = css;
}

function refreshAll(): void {
  const css = collectCss();
  for (const target of targets) apply(target, css);
}

export function installStyles(target: Document): () => void {
  targets.add(target);
  apply(target, collectCss());
  observer ??= new MutationObserver(() => {
    clearTimeout(pending);
    pending = setTimeout(refreshAll, 50);
  });
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  return () => targets.delete(target);
}
