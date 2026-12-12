/* Pure geometric Clover Logo mark + wordmark renderer (zero photos/external images) */
(function initCloverLogo(global) {
  function escapeText(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Renders a crisp typographic & geometric Clover logo.
   * @param {{ variant?: 'light' | 'brand', size?: 'sm' | 'md' | 'lg', layout?: 'horizontal' | 'stacked', subtitle?: string }} opts
   */
  function renderCloverLogo(opts) {
    const variant = opts?.variant || 'brand';
    const size = opts?.size || 'md';
    const layout = opts?.layout || 'horizontal';
    const subtitle = opts?.subtitle || '';

    const boxSize = size === 'lg' ? 72 : size === 'sm' ? 32 : 42;
    const svgSize = size === 'lg' ? 40 : size === 'sm' ? 18 : 24;

    return `
      <div class="clover-logo clover-logo--${variant} clover-logo--${size} clover-logo--${layout}" role="banner">
        <div class="clover-logo__emblem" style="width:${boxSize}px;height:${boxSize}px;" aria-hidden="true">
          <svg width="${svgSize}" height="${svgSize}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M14.5 14.5H9.2C6.33 14.5 4 12.17 4 9.3C4 6.43 6.33 4.1 9.2 4.1C12.07 4.1 14.5 6.43 14.5 9.3V14.5Z" fill="currentColor"/>
            <path d="M17.5 14.5V9.3C17.5 6.43 19.93 4.1 22.8 4.1C25.67 4.1 28 6.43 28 9.3C28 12.17 25.67 14.5 22.8 14.5H17.5Z" fill="currentColor"/>
            <path d="M14.5 17.5V22.7C14.5 25.57 12.07 27.9 9.2 27.9C6.33 27.9 4 25.57 4 22.7C4 19.83 6.33 17.5 9.2 17.5H14.5Z" fill="currentColor"/>
            <path d="M17.5 17.5H22.8C25.67 17.5 28 19.83 28 22.7C28 25.57 25.67 27.9 22.8 27.9C19.93 27.9 17.5 25.57 17.5 22.7V17.5Z" fill="currentColor"/>
          </svg>
        </div>
        <div class="clover-logo__text">
          <div class="clover-logo__wordmark">Clover<span class="clover-logo__dot">.</span></div>
          ${subtitle ? `<p class="clover-logo__subtitle">${escapeText(subtitle)}</p>` : ''}
        </div>
      </div>
    `;
  }

  global.CloverLogo = { render: renderCloverLogo };
})(window);
