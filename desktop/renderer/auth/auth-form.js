/* Reusable Editorial AuthForm for Clover Desktop (Login, Forgot Password, Sign Up, Google SSO) */
(function initCloverAuthForm(global) {
  const GOOGLE_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  `;

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function mountAuthForm(container, callbacks) {
    if (!container) return null;

    const state = {
      mode: 'login', // 'login' | 'forgot' | 'signup'
      email: '',
      password: '',
      fullName: '',
      studioName: '',
      showPassword: false,
      loading: false,
      googleLoading: false,
      error: '',
      success: '',
    };

    function render() {
      const busy = state.loading || state.googleLoading;

      const heading =
        state.mode === 'forgot'
          ? 'Reset your password'
          : state.mode === 'signup'
            ? 'Create your studio'
            : 'Welcome back';

      const subheading =
        state.mode === 'forgot'
          ? 'Enter your studio email and we will send you a secure reset link.'
          : state.mode === 'signup'
            ? 'Set up your Clover workspace in seconds — customize everything later.'
            : 'Sign in to your Clover studio workspace.';

      const submitLabel =
        state.mode === 'forgot'
          ? state.loading
            ? 'Sending link...'
            : 'Send Reset Link'
          : state.mode === 'signup'
            ? state.loading
              ? 'Creating workspace...'
              : 'Create Studio Account'
            : state.loading
              ? 'Signing in...'
              : 'Sign In';

      container.innerHTML = `
        <div class="auth-form__head">
          <h1 class="auth-form__title">${heading}</h1>
          <p class="auth-form__subtitle">${subheading}</p>
        </div>

        ${
          state.error
            ? `<div class="auth-alert auth-alert--error" role="alert">${escapeHtml(state.error)}</div>`
            : ''
        }
        ${
          state.success
            ? `<div class="auth-alert auth-alert--success" role="status">${escapeHtml(state.success)}</div>`
            : ''
        }

        <form id="clover-auth-form" class="auth-form" novalidate>
          ${
            state.mode === 'signup'
              ? `
                <div class="auth-field">
                  <label class="auth-label" for="auth-fullname">Full Name</label>
                  <input
                    id="auth-fullname"
                    class="auth-input"
                    type="text"
                    autocomplete="name"
                    placeholder="Chrishane Marx"
                    value="${escapeHtml(state.fullName)}"
                    ${busy ? 'disabled' : ''}
                  />
                </div>
                <div class="auth-field">
                  <label class="auth-label" for="auth-studio">Studio Name</label>
                  <input
                    id="auth-studio"
                    class="auth-input"
                    type="text"
                    autocomplete="organization"
                    placeholder="C.R Marx Photography"
                    value="${escapeHtml(state.studioName)}"
                    ${busy ? 'disabled' : ''}
                  />
                </div>
              `
              : ''
          }

          <div class="auth-field">
            <label class="auth-label" for="auth-email">Email Address</label>
            <input
              id="auth-email"
              class="auth-input"
              type="email"
              autocomplete="email"
              autocapitalize="none"
              spellcheck="false"
              placeholder="studio@yourdomain.com"
              value="${escapeHtml(state.email)}"
              required
              ${busy ? 'disabled' : ''}
            />
          </div>

          ${
            state.mode !== 'forgot'
              ? `
                <div class="auth-field">
                  <div class="auth-label-row">
                    <label class="auth-label" for="auth-password">Password</label>
                    ${
                      state.mode === 'login'
                        ? `<button type="button" id="auth-forgot-btn" class="auth-text-link" ${busy ? 'disabled' : ''}>Forgot password?</button>`
                        : ''
                    }
                  </div>
                  <div class="auth-password-wrap">
                    <input
                      id="auth-password"
                      class="auth-input auth-input--password"
                      type="${state.showPassword ? 'text' : 'password'}"
                      autocomplete="${state.mode === 'signup' ? 'new-password' : 'current-password'}"
                      placeholder="${state.mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}"
                      value="${escapeHtml(state.password)}"
                      required
                      ${busy ? 'disabled' : ''}
                    />
                    <button
                      type="button"
                      id="auth-toggle-password"
                      class="auth-password-toggle"
                      aria-label="${state.showPassword ? 'Hide password' : 'Show password'}"
                      ${busy ? 'disabled' : ''}
                    >
                      ${state.showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
              `
              : ''
          }

          <button type="submit" class="auth-primary-btn" ${busy ? 'disabled' : ''}>
            ${state.loading ? '<span class="auth-btn-spinner" aria-hidden="true"></span>' : ''}
            <span>${submitLabel}</span>
          </button>
        </form>

        ${
          state.mode !== 'forgot'
            ? `
              <div class="auth-divider"><span>or continue with</span></div>

              <button type="button" id="auth-google-btn" class="auth-google-btn" ${busy ? 'disabled' : ''}>
                ${GOOGLE_SVG}
                <span>${state.googleLoading ? 'Connecting Google...' : 'Continue with Google'}</span>
              </button>
            `
            : ''
        }

        <div class="auth-footer">
          ${
            state.mode === 'login'
              ? `
                <span>New to Clover?</span>
                <button type="button" id="auth-switch-signup" class="auth-text-link auth-text-link--bold" ${busy ? 'disabled' : ''}>Create studio account</button>
              `
              : `
                <span>${state.mode === 'forgot' ? 'Remembered your password?' : 'Already have an account?'}</span>
                <button type="button" id="auth-switch-login" class="auth-text-link auth-text-link--bold" ${busy ? 'disabled' : ''}>Back to Sign In</button>
              `
          }
        </div>
      `;

      bindEvents();
    }

    function bindEvents() {
      const formEl = container.querySelector('#clover-auth-form');
      const emailEl = container.querySelector('#auth-email');
      const passwordEl = container.querySelector('#auth-password');
      const fullNameEl = container.querySelector('#auth-fullname');
      const studioEl = container.querySelector('#auth-studio');
      const togglePwBtn = container.querySelector('#auth-toggle-password');
      const forgotBtn = container.querySelector('#auth-forgot-btn');
      const googleBtn = container.querySelector('#auth-google-btn');
      const signupSwitch = container.querySelector('#auth-switch-signup');
      const loginSwitch = container.querySelector('#auth-switch-login');

      if (emailEl) {
        emailEl.addEventListener('input', (e) => {
          state.email = e.target.value;
        });
      }
      if (passwordEl) {
        passwordEl.addEventListener('input', (e) => {
          state.password = e.target.value;
        });
      }
      if (fullNameEl) {
        fullNameEl.addEventListener('input', (e) => {
          state.fullName = e.target.value;
        });
      }
      if (studioEl) {
        studioEl.addEventListener('input', (e) => {
          state.studioName = e.target.value;
        });
      }

      if (togglePwBtn) {
        togglePwBtn.addEventListener('click', () => {
          state.showPassword = !state.showPassword;
          render();
          const pwInput = container.querySelector('#auth-password');
          if (pwInput) {
            pwInput.focus();
            pwInput.setSelectionRange(pwInput.value.length, pwInput.value.length);
          }
        });
      }

      if (forgotBtn) {
        forgotBtn.addEventListener('click', () => {
          state.mode = 'forgot';
          state.error = '';
          state.success = '';
          render();
          container.querySelector('#auth-email')?.focus();
        });
      }

      if (signupSwitch) {
        signupSwitch.addEventListener('click', () => {
          state.mode = 'signup';
          state.error = '';
          state.success = '';
          render();
          container.querySelector('#auth-fullname')?.focus();
        });
      }

      if (loginSwitch) {
        loginSwitch.addEventListener('click', () => {
          state.mode = 'login';
          state.error = '';
          state.success = '';
          render();
          container.querySelector('#auth-email')?.focus();
        });
      }

      if (googleBtn) {
        googleBtn.addEventListener('click', async () => {
          state.error = '';
          state.success = '';
          state.googleLoading = true;
          render();
          try {
            const res = await callbacks.onGoogleSignIn();
            if (!res?.ok) {
              state.error = res?.error || 'Google sign-in could not be completed.';
            }
          } catch (err) {
            state.error = err?.message || 'Google sign-in failed.';
          } finally {
            state.googleLoading = false;
            render();
          }
        });
      }

      if (formEl) {
        formEl.addEventListener('submit', async (e) => {
          e.preventDefault();
          const cleanEmail = state.email.trim();
          state.error = '';
          state.success = '';

          if (!cleanEmail) {
            state.error = 'Please enter your email address.';
            render();
            container.querySelector('#auth-email')?.focus();
            return;
          }

          if (state.mode === 'login') {
            if (!state.password) {
              state.error = 'Please enter your password.';
              render();
              container.querySelector('#auth-password')?.focus();
              return;
            }
            state.loading = true;
            render();
            try {
              const res = await callbacks.onSignIn({ email: cleanEmail, password: state.password });
              if (!res?.ok) {
                state.error = res?.error || 'Invalid email or password.';
              }
            } catch (err) {
              state.error = err?.message || 'Unable to sign in.';
            } finally {
              state.loading = false;
              render();
            }
            return;
          }

          if (state.mode === 'forgot') {
            state.loading = true;
            render();
            try {
              const res = await callbacks.onForgotPassword({ email: cleanEmail });
              if (!res?.ok) {
                state.error = res?.error || 'Could not send reset email.';
              } else {
                state.success =
                  res.message || `Password reset instructions sent to ${cleanEmail}.`;
              }
            } catch (err) {
              state.error = err?.message || 'Unable to send password reset email.';
            } finally {
              state.loading = false;
              render();
            }
            return;
          }

          if (state.mode === 'signup') {
            if (!state.fullName.trim() || !state.studioName.trim() || state.password.length < 6) {
              state.error = 'Complete all fields (password must be at least 6 characters).';
              render();
              return;
            }
            state.loading = true;
            render();
            try {
              const res = await callbacks.onSignUp({
                fullName: state.fullName.trim(),
                studioName: state.studioName.trim(),
                email: cleanEmail,
                password: state.password,
              });
              if (!res?.ok) {
                state.error = res?.error || 'Could not create account.';
              } else if (res.requiresEmailConfirmation) {
                state.mode = 'login';
                state.password = '';
                state.success =
                  'Account created! Check your inbox to confirm your email, then sign in.';
              }
            } catch (err) {
              state.error = err?.message || 'Unable to create studio account.';
            } finally {
              state.loading = false;
              render();
            }
          }
        });
      }
    }

    render();

    return {
      focusPrimary() {
        container.querySelector('#auth-email')?.focus();
      },
      setPrefillEmail(email) {
        if (email && !state.email) {
          state.email = email;
          render();
        }
      },
      resetToLogin() {
        state.mode = 'login';
        state.password = '';
        state.error = '';
        state.success = '';
        render();
      },
    };
  }

  global.CloverAuthForm = { mount: mountAuthForm };
})(window);
