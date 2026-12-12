/* Clover Desktop Brand Mint-Green Splash Screen (#35885B) — Zero photos */
(function initCloverSplash(global) {
  function mountSplashScreen(container, options) {
    if (!container) return null;
    const version = options?.version || '1.0.0';
    const subtitle = options?.subtitle || 'The CRM for Destination & Portrait Photographers';

    container.innerHTML = `
      <div class="clover-splash__drag" aria-hidden="true"></div>
      <div class="clover-splash__center">
        ${global.CloverLogo.render({
          variant: 'light',
          size: 'lg',
          layout: 'stacked',
          subtitle,
        })}
      </div>
      <div class="clover-splash__footer">
        <div class="clover-splash__spinner" aria-label="Loading Clover Studio"></div>
        <span class="clover-splash__version">Clover Studio · v${String(version)}</span>
      </div>
    `;

    return {
      setVersion(nextVersion) {
        const el = container.querySelector('.clover-splash__version');
        if (el && nextVersion) {
          el.textContent = `Clover Studio · v${String(nextVersion)}`;
        }
      },
      show() {
        container.classList.remove('is-hidden', 'is-fading');
      },
      hideSmooth() {
        if (container.classList.contains('is-hidden')) return;
        container.classList.add('is-fading');
        window.setTimeout(() => {
          container.classList.add('is-hidden');
          container.classList.remove('is-fading');
        }, 280);
      },
    };
  }

  global.CloverSplashScreen = { mount: mountSplashScreen };
})(window);
