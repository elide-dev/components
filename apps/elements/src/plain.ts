import '@elide-dev/tokens/tokens.css';
import '@elide-dev/brand/brand.css';
import '@elide-dev/brand/define/logo';

document.querySelector('#app')!.innerHTML = `
  <eld-logo variant="blend" height="40"></eld-logo>
  <eld-logo form="square" variant="mono" height="40"></eld-logo>
  <eld-logo variant="blend" format="webp" height="40"></eld-logo>
  <div data-theme="light"><eld-logo variant="blend" format="webp" height="40"></eld-logo></div>`;
