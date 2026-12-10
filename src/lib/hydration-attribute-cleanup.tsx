const hydrationOnlyAttributes = [
  'data-new-gr-c-s-check-loaded',
  'data-gr-ext-installed',
]

const cleanupSource = `(() => {
  const attributes = ${JSON.stringify(hydrationOnlyAttributes)};
  const clean = () => {
    if (!document.body) return;
    for (const attribute of attributes) document.body.removeAttribute(attribute);
  };
  clean();
  const observer = new MutationObserver(clean);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: attributes,
    subtree: true,
  });
  window.addEventListener('load', () => {
    requestAnimationFrame(() => {
      clean();
      observer.disconnect();
    });
  }, { once: true });
})();`

export function HydrationAttributeCleanup() {
  return <script dangerouslySetInnerHTML={{ __html: cleanupSource }} />
}
