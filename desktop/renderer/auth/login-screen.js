/* Clover Desktop Editorial Login Screen (#FAF9F6 warm ivory, centered card, zero photos) */
(function initCloverLoginScreen(global) {
  function mountLoginScreen(container, callbacks) {
    if (!container) return null;

    container.innerHTML = `
      <div class="clover-login__drag" aria-hidden="true"></div>
      <main class="clover-login__main">
        <section class="clover-login__card" aria-label="Sign in to Clover">
          <div class="clover-login__brand">
            ${global.CloverLogo.render({
              variant: 'brand',
              size: 'md',
              layout: 'horizontal',
            })}
          </div>
          <div id="clover-login-form-host"></div>
        </section>
        <footer class="clover-login__legal">
          <span>Clover Studio CRM</span>
          <span aria-hidden="true">·</span>
          <button type="button" id="login-open-settings" class="clover-login__settings-link">Workspace Settings</button>
        </footer>
      </main>
    `;

    const formHost = container.querySelector('#clover-login-form-host');
    const authForm = global.CloverAuthForm.mount(formHost, callbacks);

    const settingsBtn = container.querySelector('#login-open-settings');
    if (settingsBtn && callbacks.onOpenSettings) {
      settingsBtn.addEventListener('click', () => callbacks.onOpenSettings());
    }

    return {
      show(prefillEmail) {
        container.classList.remove('is-hidden');
        if (prefillEmail) authForm?.setPrefillEmail(prefillEmail);
        window.requestAnimationFrame(() => {
          container.classList.add('is-visible');
          authForm?.focusPrimary();
        });
      },
      hide() {
        container.classList.remove('is-visible');
        container.classList.add('is-hidden');
      },
      reset() {
        authForm?.resetToLogin();
      },
    };
  }

  global.CloverLoginScreen = { mount: mountLoginScreen };
})(window);
