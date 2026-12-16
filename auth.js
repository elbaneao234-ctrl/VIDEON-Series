const VIDEON_AUTH = (() => {
  const isSetupReady = () => {
    const config = window.VIDEON_CONFIG || {};
    return Boolean(
      config.supabaseUrl &&
      config.supabaseUrl !== 'https://TU_PROYECTO.supabase.co' &&
      config.supabaseAnonKey &&
      config.supabaseAnonKey !== 'TU_PUBLIC_ANON_KEY'
    );
  };

  const getClient = () => {
    if (!window.VIDEON_SUPABASE || !window.VIDEON_SUPABASE.client) {
      return null;
    }

    return window.VIDEON_SUPABASE.client;
  };

  let sessionGeneration = 0;
  let sessionUserId = null;
  let authStateBound = false;
  let accountRenderVersion = 0;
  let profileSetupUserId = null;
  let profileSetupPreviousFocus = null;
  let authModalPreviousFocus = null;
  let authSubmitting = false;
  const sessionListeners = new Set();

  const getSessionIdentity = () => ({
    userId: sessionUserId,
    generation: sessionGeneration
  });

  const notifySessionChange = (userId, reason) => {
    const nextUserId = userId || null;

    // INITIAL_SESSION sin usuario no representa un cambio real de sesión.
    if (!nextUserId && sessionGeneration === 0) {
      return;
    }

    // SIGNED_IN/TOKEN_REFRESHED duplicados del mismo usuario no invalidan
    // las colas: solo un cambio real de cuenta o de generación debe hacerlo.
    if (nextUserId === sessionUserId && sessionGeneration > 0) {
      return;
    }

    sessionGeneration += 1;
    sessionUserId = nextUserId;
    const detail = { userId: nextUserId, generation: sessionGeneration, reason };

    sessionListeners.forEach((listener) => {
      try {
        listener(detail);
      } catch (error) {
        console.error('[VIDEON AUTH] error en listener de sesión:', error);
      }
    });

    document.dispatchEvent(new CustomEvent('videon:session-change', { detail }));
  };

  const onSessionChange = (listener) => {
    if (typeof listener !== 'function') {
      return () => {};
    }

    sessionListeners.add(listener);

    // Notificación inmediata: progress.js no debe depender del orden de carga
    // ni perder la sesión inicial que ya existía antes de suscribirse.
    try {
      listener(getSessionIdentity());
    } catch (error) {
      console.error('[VIDEON AUTH] error en listener de sesión:', error);
    }

    return () => sessionListeners.delete(listener);
  };

  const handleAuthStateEvent = (event, session) => {
    const userId = session?.user?.id || null;

    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
      notifySessionChange(userId, event);
      window.setTimeout(() => {
        renderAccountState().catch((error) => {
          console.error('[VIDEON AUTH] error al actualizar el estado de cuenta:', error);
        });
      }, 0);
      return;
    }

    // Un refresh de token del mismo usuario no cambia la generación.
    if ((event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') && userId !== sessionUserId) {
      notifySessionChange(userId, event);
    }
  };

  const bindAuthStateChanges = () => {
    if (authStateBound) {
      return;
    }

    const client = getClient();
    if (!client?.auth?.onAuthStateChange) {
      return;
    }

    authStateBound = true;
    client.auth.onAuthStateChange(handleAuthStateEvent);
  };

  bindAuthStateChanges();

  const getCurrentUser = async () => {
    const client = getClient();

    if (!client) {
      throw Object.assign(new Error('Supabase no está disponible.'), { code: 'AUTH_CLIENT_UNAVAILABLE' });
    }

    const { data, error } = await client.auth.getUser();

    if (error) {
      const code = String(error.code || '').toLowerCase();
      const message = String(error.message || '').toLowerCase();
      const sessionMissing = code === 'auth-session-missing'
        || message.includes('auth session missing')
        || message.includes('no hay sesión activa');

      if (sessionMissing) {
        return null;
      }

      throw Object.assign(new Error(error.message || 'No se pudo verificar la sesión.'), {
        code: error.code || 'AUTH_SESSION_ERROR',
        cause: error
      });
    }

    return data?.user || null;
  };

  const isSessionIdentityCurrent = (identity) => {
    const current = getSessionIdentity();
    return current.userId === identity?.userId
      && Number(current.generation) === Number(identity?.generation);
  };

  const ensureProfileSetupModal = () => {
    let modal = document.querySelector('#profile-setup-modal');
    if (modal) {
      return modal;
    }

    modal = document.createElement('div');
    modal.id = 'profile-setup-modal';
    modal.className = 'auth-modal profile-setup-modal';
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
      <section class="auth-modal-content profile-setup-content" role="dialog" aria-modal="true" aria-labelledby="profile-setup-title" aria-describedby="profile-setup-description">
        <p class="hero-subtitle">VIDEON · PERFIL</p>
        <h3 id="profile-setup-title">Elige tu nombre de usuario</h3>
        <p id="profile-setup-description" class="profile-setup-description">Este nombre aparecerá en tu perfil. Tu correo seguirá siendo privado.</p>
        <form class="profile-username-form" id="profile-username-form" novalidate>
          <label for="profile-username-input">Nombre de usuario</label>
          <input id="profile-username-input" name="username" type="text" minlength="3" maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" aria-invalid="false" aria-describedby="profile-username-hint profile-username-message" required>
          <small id="profile-username-hint">3–20 caracteres: letras inglesas, números y guion bajo.</small>
          <p id="profile-username-message" class="auth-feedback profile-username-message" role="status" aria-live="polite">Elige un nombre para continuar.</p>
          <button class="auth-button primary" id="profile-username-submit" type="submit" disabled>Guardar nombre</button>
        </form>
        <button class="auth-toggle profile-setup-signout" type="button" data-profile-signout>Cerrar sesión</button>
      </section>
    `;
    document.body.appendChild(modal);
    return modal;
  };

  const closeProfileSetupModal = () => {
    const modal = document.querySelector('#profile-setup-modal');
    if (!modal) {
      return;
    }

    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    modal.removeAttribute('aria-busy');
    profileSetupUserId = null;

    if (profileSetupPreviousFocus
      && typeof profileSetupPreviousFocus.focus === 'function'
      && document.contains(profileSetupPreviousFocus)) {
      profileSetupPreviousFocus.focus();
    }
    profileSetupPreviousFocus = null;
  };

  const openProfileSetupModal = async (userId) => {
    let user;
    try {
      user = await getCurrentUser();
    } catch (error) {
      console.error('[VIDEON AUTH] no se pudo abrir el formulario de perfil:', error);
      return false;
    }

    if (!user || user.id !== userId) {
      return false;
    }

    const identity = getSessionIdentity();
    if (identity.userId !== userId) {
      return false;
    }

    const modal = ensureProfileSetupModal();
    const form = modal.querySelector('#profile-username-form');
    const input = modal.querySelector('#profile-username-input');
    const submit = modal.querySelector('#profile-username-submit');
    const message = modal.querySelector('#profile-username-message');

    if (!modal.classList.contains('is-open')) {
      profileSetupPreviousFocus = document.activeElement;
    }

    if (profileSetupUserId !== userId) {
      form.reset();
      submit.disabled = true;
      input.setAttribute('aria-invalid', 'false');
      message.textContent = 'Elige un nombre para continuar.';
      message.classList.remove('auth-feedback--error');
    }

    profileSetupUserId = userId;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    window.requestAnimationFrame(() => input.focus());
    return true;
  };

  const renderUserPill = (container, label) => {
    const pill = document.createElement('div');
    pill.className = 'user-pill';
    const dot = document.createElement('span');
    dot.className = 'user-dot';
    dot.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'user-pill-name';
    name.textContent = label;
    pill.append(dot, name);
    container.replaceChildren(pill);
  };

  const renderAccountState = async () => {
    const renderVersion = ++accountRenderVersion;
    const authStatus = document.querySelector('#auth-status');
    const accountCard = document.querySelector('#account-card');
    const authMessage = document.querySelector('#auth-message');
    const profileUsername = document.querySelector('#user-email');
    const profileMeta = document.querySelector('#profile-meta');
    const userButton = document.querySelector('#user-button');
    const logoutButton = document.querySelector('#logout-button');

    if (!authStatus && !accountCard) {
      return;
    }

    const client = getClient();

    if (!client || !isSetupReady()) {
      closeProfileSetupModal();
      if (authMessage) {
        authMessage.textContent = 'Configura Supabase en supabase-config.js para activar cuentas.';
      }

      if (authStatus) {
        authStatus.innerHTML = `
          <button class="auth-button secondary" type="button" data-auth-action="login">Iniciar sesión</button>
          <button class="auth-button primary" type="button" data-auth-action="register">Registrarse</button>
        `;
      }

      return;
    }

    let user;
    try {
      user = await getCurrentUser();
    } catch (error) {
      if (renderVersion !== accountRenderVersion) {
        return;
      }

      console.error('[VIDEON AUTH] no se pudo verificar la sesión:', error);
      closeProfileSetupModal();
      if (authStatus) {
        renderUserPill(authStatus, 'Sesión no verificable');
      }
      if (profileUsername) {
        profileUsername.textContent = 'Sesión no verificable';
      }
      if (profileMeta) {
        profileMeta.textContent = 'No se pudo verificar tu sesión. Comprueba tu conexión e inténtalo de nuevo.';
      }
      if (authMessage) {
        authMessage.textContent = 'No se pudo verificar la sesión.';
      }
      if (logoutButton) {
        logoutButton.hidden = !sessionUserId;
      }
      return;
    }

    if (renderVersion !== accountRenderVersion) {
      return;
    }

    if (!user) {
      closeProfileSetupModal();
      if (authStatus) {
        authStatus.innerHTML = `
          <button class="auth-button secondary" type="button" data-auth-action="login">Iniciar sesión</button>
          <button class="auth-button primary" type="button" data-auth-action="register">Registrarse</button>
        `;
      }

      if (accountCard) {
        accountCard.classList.add('account-card--guest');
      }

      if (profileUsername) {
        profileUsername.textContent = 'No has iniciado sesión';
      }

      if (profileMeta) {
        profileMeta.textContent = 'Accede con tu cuenta para guardar progreso.';
      }

      if (userButton) {
        userButton.hidden = true;
      }

      if (logoutButton) {
        logoutButton.hidden = true;
      }

      if (authMessage) {
        authMessage.textContent = 'Necesitas iniciar sesión para guardar tu avance.';
      }

      return;
    }

    let identity = getSessionIdentity();
    if (identity.userId !== user.id) {
      notifySessionChange(user.id, 'SESSION_RESOLVED');
      identity = getSessionIdentity();
    }

    let profile;
    try {
      if (!window.VIDEON_DB?.ensureProfile) {
        throw new Error('El servicio de perfiles no está disponible.');
      }
      profile = await window.VIDEON_DB.ensureProfile(user.id, identity.generation);
    } catch (error) {
      if (!isSessionIdentityCurrent(identity) || renderVersion !== accountRenderVersion) {
        return;
      }

      console.error('[VIDEON AUTH] no se pudo cargar el perfil:', error);
      closeProfileSetupModal();
      if (authStatus) {
        renderUserPill(authStatus, 'Perfil no disponible');
      }
      if (profileUsername) {
        profileUsername.textContent = 'Perfil no disponible';
      }
      if (profileMeta) {
        profileMeta.textContent = 'No se pudo cargar tu perfil. Vuelve a intentarlo más tarde.';
      }
      if (authMessage) {
        authMessage.textContent = 'No se pudo cargar tu perfil.';
      }
      if (userButton) {
        userButton.hidden = true;
      }
      if (logoutButton) {
        logoutButton.hidden = false;
      }
      return;
    }

    if (!isSessionIdentityCurrent(identity) || renderVersion !== accountRenderVersion) {
      return;
    }

    if (!profile) {
      closeProfileSetupModal();
      if (authStatus) {
        renderUserPill(authStatus, 'Perfil no disponible');
      }
      if (profileUsername) {
        profileUsername.textContent = 'Perfil no disponible';
      }
      if (profileMeta) {
        profileMeta.textContent = 'No se encontró el perfil asociado a esta cuenta.';
      }
      if (authMessage) {
        authMessage.textContent = 'No se encontró el perfil asociado a esta cuenta.';
      }
      if (userButton) {
        userButton.hidden = true;
      }
      if (logoutButton) {
        logoutButton.hidden = false;
      }
      return;
    }

    if (!profile.username) {
      if (authStatus) {
        renderUserPill(authStatus, 'Completa tu perfil');
      }
      if (accountCard) {
        accountCard.classList.remove('account-card--guest');
      }
      if (profileUsername) {
        profileUsername.textContent = 'Completa tu perfil';
      }
      if (profileMeta) {
        profileMeta.textContent = 'Elige un nombre de usuario para continuar.';
      }
      if (userButton) {
        userButton.hidden = true;
      }
      if (logoutButton) {
        logoutButton.hidden = false;
      }
      if (authMessage) {
        authMessage.textContent = 'Completa tu perfil para guardar y mostrar tu identidad.';
      }
      openProfileSetupModal(user.id);
      return;
    }

    closeProfileSetupModal();
    if (authStatus) {
      renderUserPill(authStatus, profile.username);
    }
    if (accountCard) {
      accountCard.classList.remove('account-card--guest');
    }
    if (profileUsername) {
      profileUsername.textContent = profile.username;
    }
    if (profileMeta) {
      profileMeta.textContent = 'Tu progreso se guarda en tu cuenta de VIDEON.';
    }
    if (userButton) {
      userButton.hidden = false;
      userButton.textContent = profile.username;
    }
    if (logoutButton) {
      logoutButton.hidden = false;
    }
    if (authMessage) {
      authMessage.textContent = 'Sesión activa. Tu progreso se sincroniza automáticamente.';
    }
  };

  const openAuthModal = (mode = 'login') => {
    if (authSubmitting) {
      return;
    }

    const modal = document.querySelector('#auth-modal');

    if (!modal) {
      return;
    }

    const title = modal.querySelector('#auth-modal-title');
    const submitButton = modal.querySelector('#auth-submit');
    const toggleText = modal.querySelector('#auth-toggle-text');
    const form = modal.querySelector('#auth-form');
    const modeInput = modal.querySelector('#auth-mode');

    if (title) {
      title.textContent = mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta';
    }

    if (submitButton) {
      submitButton.textContent = mode === 'login' ? 'Entrar' : 'Registrarme';
    }

    if (toggleText) {
      toggleText.textContent = mode === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?';
    }

    if (modeInput) {
      modeInput.value = mode;
    }

    if (form) {
      form.dataset.mode = mode;
    }

    if (!modal.classList.contains('is-open')) {
      authModalPreviousFocus = document.activeElement;
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    window.requestAnimationFrame(() => {
      modal.querySelector('#auth-email')?.focus();
    });
  };

  const closeAuthModal = (force = false) => {
    const modal = document.querySelector('#auth-modal');

    if (!modal) {
      return;
    }

    if (authSubmitting && !force) {
      return;
    }

    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');

    if (authModalPreviousFocus
      && typeof authModalPreviousFocus.focus === 'function'
      && document.contains(authModalPreviousFocus)) {
      authModalPreviousFocus.focus();
    }
    authModalPreviousFocus = null;
  };

  const bindProfileSetupForm = () => {
    const modal = ensureProfileSetupModal();
    const form = modal.querySelector('#profile-username-form');
    const input = modal.querySelector('#profile-username-input');
    const submit = modal.querySelector('#profile-username-submit');
    const message = modal.querySelector('#profile-username-message');
    const usernamePattern = /^[A-Za-z0-9_]{3,20}$/;

    if (form.dataset.bound === 'true') {
      return;
    }
    form.dataset.bound = 'true';

    const validateUsername = () => {
      const username = input.value.trim();
      const valid = usernamePattern.test(username);
      submit.disabled = !valid;
      input.setAttribute('aria-invalid', Boolean(input.value) && !valid ? 'true' : 'false');
      message.classList.toggle('auth-feedback--error', Boolean(input.value) && !valid);
      message.textContent = !input.value
        ? 'Elige un nombre para continuar.'
        : valid
          ? 'Formato válido. Se comprobará la disponibilidad al guardar.'
          : 'Usa entre 3 y 20 caracteres: letras inglesas, números o guion bajo.';
      return { username, valid };
    };

    input.addEventListener('input', validateUsername);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const { username, valid } = validateUsername();
      if (!valid || submit.disabled) {
        return;
      }

      submit.disabled = true;
      submit.textContent = 'Guardando…';
      modal.setAttribute('aria-busy', 'true');
      form.setAttribute('aria-busy', 'true');
      message.classList.remove('auth-feedback--error');
      message.textContent = 'Guardando tu nombre de usuario…';

      try {
        const user = await getCurrentUser();
        if (!user || user.id !== profileSetupUserId) {
          throw Object.assign(new Error('La sesión cambió. Inicia sesión de nuevo.'), { code: 'PROFILE_SESSION_CHANGED' });
        }

        let identity = getSessionIdentity();
        if (identity.userId !== user.id) {
          notifySessionChange(user.id, 'SESSION_RESOLVED');
          identity = getSessionIdentity();
        }

        const updatedProfile = await window.VIDEON_DB.updateUsername(
          username,
          user.id,
          identity.generation
        );

        if (!isSessionIdentityCurrent(identity) || profileSetupUserId !== user.id) {
          throw Object.assign(new Error('La sesión cambió. Vuelve a intentarlo.'), { code: 'PROFILE_SESSION_CHANGED' });
        }

        if (!updatedProfile?.username) {
          throw Object.assign(new Error('El perfil no se actualizó.'), { code: 'PROFILE_UPDATE_REJECTED' });
        }

        closeProfileSetupModal();
        await renderAccountState();
        if (window.VIDEON_PROGRESS?.renderProfile) {
          await window.VIDEON_PROGRESS.renderProfile();
        }
      } catch (error) {
        if (error?.code === '23505') {
          message.textContent = 'Ese nombre de usuario ya está ocupado. Prueba con otro.';
        } else if (error?.code === '23514' || error?.code === 'USERNAME_INVALID') {
          message.textContent = 'El nombre no cumple el formato permitido.';
        } else if (error?.code === 'PROFILE_SESSION_CHANGED') {
          message.textContent = 'La sesión cambió. Inicia sesión de nuevo para continuar.';
        } else if (error?.code === 'PROFILE_NOT_FOUND') {
          message.textContent = 'No se encontró el perfil de esta cuenta. Vuelve a iniciar sesión.';
        } else {
          console.error('[VIDEON AUTH] error al actualizar el nombre de usuario:', error);
          message.textContent = 'No se pudo guardar el nombre. Inténtalo de nuevo.';
        }
        message.classList.add('auth-feedback--error');
      } finally {
        modal.removeAttribute('aria-busy');
        form.removeAttribute('aria-busy');
        submit.textContent = 'Guardar nombre';
        if (modal.classList.contains('is-open')) {
          submit.disabled = !usernamePattern.test(input.value.trim());
        }
      }
    });
  };

  const bindAuthButtons = () => {
    bindProfileSetupForm();

    document.addEventListener('keydown', (event) => {
      const profileModal = document.querySelector('#profile-setup-modal');
      if (profileModal?.classList.contains('is-open')) {
        if (event.key === 'Escape') {
          event.preventDefault();
          return;
        }

        if (event.key === 'Tab') {
          if (!profileModal.contains(document.activeElement)) {
            event.preventDefault();
            profileModal.querySelector('#profile-username-input')?.focus();
            return;
          }
          const focusable = [...profileModal.querySelectorAll('input, button:not([disabled])')]
            .filter((element) => !element.hidden);
          if (!focusable.length) {
            return;
          }
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
        return;
      }

      const authModal = document.querySelector('#auth-modal');
      if (authModal?.classList.contains('is-open')) {
        if (event.key === 'Escape' && !authSubmitting) {
          event.preventDefault();
          closeAuthModal();
          return;
        }

        if (event.key === 'Tab') {
          const focusable = [...authModal.querySelectorAll('input:not([disabled]), button:not([disabled])')]
            .filter((element) => !element.hidden);
          if (!focusable.length) {
            return;
          }
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    });

    document.body.addEventListener('click', async (event) => {
      const target = event.target.closest('[data-auth-action]');

      if (target) {
        const action = target.getAttribute('data-auth-action');
        if (action === 'login') {
          openAuthModal('login');
        }
        if (action === 'register') {
          openAuthModal('register');
        }
        if (action === 'google') {
          await signInWithGoogle(target);
        }
      }

      if (event.target.closest('[data-auth-close]')) {
        closeAuthModal();
      }

      if (event.target.closest('#logout-button')) {
        await signOut();
      }

      if (event.target.closest('[data-profile-signout]')) {
        await signOut();
      }
    });

    const form = document.querySelector('#auth-form');
    if (form) {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (authSubmitting) {
          return;
        }

        authSubmitting = true;
        const submitButton = form.querySelector('#auth-submit');
        const inputs = [...form.querySelectorAll('input')];
        if (submitButton) {
          submitButton.disabled = true;
          submitButton.setAttribute('aria-busy', 'true');
        }
        form.setAttribute('aria-busy', 'true');
        modal.setAttribute('aria-busy', 'true');
        inputs.forEach((input) => { input.disabled = true; });

        const email = form.querySelector('#auth-email').value.trim();
        const password = form.querySelector('#auth-password').value.trim();
        const mode = form.dataset.mode || 'login';

        if (!email || !password) {
          authSubmitting = false;
          if (submitButton) {
            submitButton.disabled = false;
            submitButton.removeAttribute('aria-busy');
          }
          form.removeAttribute('aria-busy');
          modal.removeAttribute('aria-busy');
          inputs.forEach((input) => { input.disabled = false; });
          alert('Debes introducir correo y contraseña.');
          return;
        }

        try {
          if (mode === 'register') {
            await signUp({ email, password });
          } else {
            await signIn({ email, password });
          }
        } finally {
          authSubmitting = false;
          if (submitButton) {
            submitButton.disabled = false;
            submitButton.removeAttribute('aria-busy');
          }
          form.removeAttribute('aria-busy');
          modal.removeAttribute('aria-busy');
          inputs.forEach((input) => { input.disabled = false; });
        }
      });
    }

    const toggle = document.querySelector('#auth-toggle');
    if (toggle) {
      toggle.addEventListener('click', () => {
        const form = document.querySelector('#auth-form');
        const currentMode = form?.dataset.mode === 'register' ? 'login' : 'register';
        openAuthModal(currentMode);
      });
    }

    const modal = document.querySelector('#auth-modal');
    if (modal) {
      modal.addEventListener('click', (event) => {
        if (event.target === modal) {
          closeAuthModal();
        }
      });
    }
  };

  const signUp = async ({ email, password }) => {
    const client = getClient();

    if (!client || !isSetupReady()) {
      alert('Primero configura Supabase en supabase-config.js.');
      return;
    }

    const { data, error } = await client.auth.signUp({ email, password });

    if (error) {
      alert(error.message);
      return;
    }

    if (data?.user) {
      if (data.session) {
        notifySessionChange(data.user.id, 'SIGNED_IN');
      }
      alert('Cuenta creada correctamente. Revisa tu correo si Supabase lo requiere.');
      closeAuthModal(true);
      await renderAccountState();
      if (data.session && window.VIDEON_PROGRESS?.renderProfile) {
        await window.VIDEON_PROGRESS.renderProfile();
      }
    }
  };

  const signIn = async ({ email, password }) => {
    const client = getClient();

    if (!client || !isSetupReady()) {
      alert('Primero configura Supabase en supabase-config.js.');
      return;
    }

    const { data, error } = await client.auth.signInWithPassword({ email, password });

    if (error) {
      alert(error.message);
      return;
    }

    if (data?.user) {
      // La sesión se publica antes de cualquier recarga de UI para que
      // progress.js invalide inmediatamente la generación anterior.
      notifySessionChange(data.user.id, 'SIGNED_IN');
      alert('Sesión iniciada correctamente.');
      closeAuthModal(true);
      await renderAccountState();
      if (window.VIDEON_PROGRESS && typeof window.VIDEON_PROGRESS.loadContinueWatching === 'function') {
        await window.VIDEON_PROGRESS.loadContinueWatching();
      }
      if (window.VIDEON_PROGRESS?.renderProfile) {
        await window.VIDEON_PROGRESS.renderProfile();
      }
    }
  };

  const signInWithGoogle = async (button) => {
    authSubmitting = true;
    const client = getClient();
    const feedback = document.querySelector('[data-auth-feedback]');

    if (!client || !isSetupReady()) {
      authSubmitting = false;
      if (feedback) {
        feedback.textContent = 'El acceso con Google no está disponible ahora.';
        feedback.hidden = false;
      }
      return;
    }

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = 'Conectando con Google…';

    if (feedback) {
      feedback.textContent = '';
      feedback.hidden = true;
    }

    try {
      // Dentro de la app de Android, Google no deja iniciar sesión en la propia app:
      // se abre el navegador y al terminar vuelve a la app con videon://auth
      const enApp = !!(window.VIDEONApp && window.VIDEONApp.openExternal);
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: enApp
          ? { redirectTo: 'videon://auth', skipBrowserRedirect: true }
          : { redirectTo: window.location.href }
      });

      if (error) {
        throw error;
      }
      if (enApp && data && data.url) {
        window.VIDEONApp.openExternal(data.url);
      }
      authSubmitting = false;
      button.disabled = false;
      button.textContent = originalText;
      button.disabled = false;
      button.textContent = originalText;
    } catch {
      authSubmitting = false;
      console.warn('No se pudo iniciar sesión con Google.');
      if (feedback) {
        feedback.textContent = 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.';
        feedback.hidden = false;
      }
      button.disabled = false;
      button.textContent = originalText;
    }
  };

  const signOut = async () => {
    const client = getClient();

    if (!client) {
      return;
    }

    const { error } = await client.auth.signOut();

    if (error) {
      alert(error.message);
      return;
    }

    notifySessionChange(null, 'SIGNED_OUT');
    await renderAccountState();
    if (window.VIDEON_PROGRESS && typeof window.VIDEON_PROGRESS.loadContinueWatching === 'function') {
      await window.VIDEON_PROGRESS.loadContinueWatching();
    }
    if (window.VIDEON_PROGRESS?.renderProfile) {
      await window.VIDEON_PROGRESS.renderProfile();
    }
  };

  document.addEventListener('DOMContentLoaded', async () => {
    bindAuthStateChanges();
    bindAuthButtons();
    await renderAccountState();
  });

  const api = {
    getClient,
    getCurrentUser,
    getSessionIdentity,
    onSessionChange,
    renderAccountState,
    signIn,
    signInWithGoogle,
    signUp,
    signOut,
    openAuthModal,
    openProfileSetupModal,
    closeAuthModal,
    isSetupReady
  };

  window.VIDEON_AUTH = api;
  return api;
})();
