const VIDEON_DB = (() => {
  let progressTableAvailable = true;

  const getClient = () => {
    if (!window.VIDEON_SUPABASE || !window.VIDEON_SUPABASE.client) {
      return null;
    }

    return window.VIDEON_SUPABASE.client;
  };

  const isMissingProgressTableError = (error) => error?.code === 'PGRST205';

  const createProfileError = (code, message, cause) => {
    const error = new Error(message);
    error.name = 'ProfileError';
    error.code = code;
    if (cause) {
      error.cause = cause;
    }
    return error;
  };

  const isExpectedSession = (userId, generation) => {
    const current = window.VIDEON_AUTH?.getSessionIdentity?.();
    return current?.userId === userId && Number(current?.generation) === Number(generation);
  };

  const getOwnProfile = async (expectedUserId, expectedGeneration) => {
    const client = getClient();
    const auth = window.VIDEON_AUTH;

    if (!client || !auth || !auth.isSetupReady()) {
      throw createProfileError('PROFILE_SETUP_ERROR', 'Supabase no está disponible para cargar el perfil.');
    }

    if (!expectedUserId || !Number.isFinite(Number(expectedGeneration))) {
      throw createProfileError('PROFILE_IDENTITY_REQUIRED', 'Se requiere una identidad de sesión para cargar el perfil.');
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('PROFILE_SESSION_CHANGED', 'La sesión cambió antes de cargar el perfil.');
    }

    const user = await auth.getCurrentUser();
    if (!user || user.id !== expectedUserId || !isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('PROFILE_SESSION_CHANGED', 'La sesión actual no corresponde al perfil solicitado.');
    }

    const { data, error } = await client
      .from('profiles')
      .select('id, username, created_at, updated_at')
      .eq('id', expectedUserId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('PROFILE_SESSION_CHANGED', 'La sesión cambió mientras se cargaba el perfil.');
    }

    return data || null;
  };

  const ensureProfile = async (expectedUserId, expectedGeneration) => {
    return getOwnProfile(expectedUserId, expectedGeneration);
  };

  const getFavorites = async (expectedUserId, expectedGeneration) => {
    const client = getClient();
    const auth = window.VIDEON_AUTH;

    if (!client || !auth || !auth.isSetupReady()) {
      throw createProfileError('FAVORITES_SETUP_ERROR', 'Supabase no está disponible para cargar los favoritos.');
    }

    if (!expectedUserId || !Number.isFinite(Number(expectedGeneration))) {
      throw createProfileError('FAVORITES_IDENTITY_REQUIRED', 'Se requiere una identidad de sesión para cargar favoritos.');
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('FAVORITES_SESSION_CHANGED', 'La sesión cambió antes de cargar los favoritos.');
    }

    const user = await auth.getCurrentUser();
    if (!user || user.id !== expectedUserId || !isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('FAVORITES_SESSION_CHANGED', 'La sesión actual no corresponde a los favoritos solicitados.');
    }

    const { data, error } = await client
      .from('favorites')
      .select('anime_id, created_at')
      .eq('user_id', expectedUserId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('FAVORITES_SESSION_CHANGED', 'La sesión cambió mientras se cargaban los favoritos.');
    }

    return data || [];
  };

  const addFavorite = async (animeId, expectedUserId, expectedGeneration) => {
    const normalizedAnimeId = String(animeId || '').trim();

    if (!/^[a-z0-9_-]{1,80}$/.test(normalizedAnimeId)) {
      throw createProfileError('FAVORITE_INVALID', 'El identificador del anime no es válido.');
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('FAVORITES_SESSION_CHANGED', 'La sesión cambió antes de guardar el favorito.');
    }

    const auth = window.VIDEON_AUTH;
    const user = await auth?.getCurrentUser();
    if (!user || user.id !== expectedUserId || !isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('FAVORITES_SESSION_CHANGED', 'La sesión actual no corresponde al favorito solicitado.');
    }

    const client = getClient();
    const { data, error } = await client
      .from('favorites')
      .insert({ user_id: expectedUserId, anime_id: normalizedAnimeId })
      .select('anime_id, created_at')
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('FAVORITES_SESSION_CHANGED', 'La sesión cambió mientras se guardaba el favorito.');
    }

    return data;
  };

  const removeFavorite = async (animeId, expectedUserId, expectedGeneration) => {
    const normalizedAnimeId = String(animeId || '').trim();

    if (!/^[a-z0-9_-]{1,80}$/.test(normalizedAnimeId)) {
      throw createProfileError('FAVORITE_INVALID', 'El identificador del anime no es válido.');
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('FAVORITES_SESSION_CHANGED', 'La sesión cambió antes de quitar el favorito.');
    }

    const auth = window.VIDEON_AUTH;
    const user = await auth?.getCurrentUser();
    if (!user || user.id !== expectedUserId || !isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('FAVORITES_SESSION_CHANGED', 'La sesión actual no corresponde al favorito solicitado.');
    }

    const client = getClient();
    const { error } = await client
      .from('favorites')
      .delete()
      .eq('user_id', expectedUserId)
      .eq('anime_id', normalizedAnimeId);

    if (error) {
      throw error;
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('FAVORITES_SESSION_CHANGED', 'La sesión cambió mientras se quitaba el favorito.');
    }

    return true;
  };

  const toggleFavorite = async (animeId, expectedUserId, expectedGeneration) => {
    const favorites = await getFavorites(expectedUserId, expectedGeneration);
    const exists = favorites.some((favorite) => favorite.anime_id === animeId);

    if (exists) {
      await removeFavorite(animeId, expectedUserId, expectedGeneration);
      return false;
    }

    await addFavorite(animeId, expectedUserId, expectedGeneration);
    return true;
  };

  const updateUsername = async (username, expectedUserId, expectedGeneration) => {
    const normalizedUsername = String(username || '').trim();

    if (!/^[A-Za-z0-9_]{3,20}$/.test(normalizedUsername)) {
      throw createProfileError('USERNAME_INVALID', 'El nombre debe tener entre 3 y 20 caracteres: letras inglesas, números o guion bajo.');
    }

    const profile = await getOwnProfile(expectedUserId, expectedGeneration);
    if (!profile) {
      throw createProfileError('PROFILE_NOT_FOUND', 'No se encontró el perfil de esta cuenta.');
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('PROFILE_SESSION_CHANGED', 'La sesión cambió antes de guardar el nombre.');
    }

    const client = getClient();
    const { data, error } = await client
      .from('profiles')
      .update({ username: normalizedUsername })
      .eq('id', expectedUserId)
      .select('id, username, created_at, updated_at')
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!isExpectedSession(expectedUserId, expectedGeneration)) {
      throw createProfileError('PROFILE_SESSION_CHANGED', 'La sesión cambió mientras se guardaba el perfil.');
    }

    if (!data) {
      throw createProfileError('PROFILE_UPDATE_REJECTED', 'No se pudo actualizar el perfil de esta cuenta.');
    }

    return data;
  };

  const upsertProgress = async ({
    episodeId,
    positionSeconds,
    durationSeconds,
    completed,
    updatedAt
  }, expectedUserId, expectedGeneration) => {
    const client = getClient();

    if (!progressTableAvailable) {
      console.error('[VIDEON PROGRESS] error: watch_progress no está disponible');
      return null;
    }

    // La identidad debe venir explícitamente de la petición original. Nunca se
    // infiere de la sesión actual como valor por defecto: eso permitiría que una
    // escritura antigua se guardara bajo otra cuenta tras un cambio de sesión.
    if (!expectedUserId) {
      console.error('[VIDEON PROGRESS] error: se requiere expectedUserId para guardar');
      return null;
    }

    let user;

    try {
      user = await window.VIDEON_AUTH.getCurrentUser();
    } catch (error) {
      console.error('[VIDEON PROGRESS] error:', error);
      return null;
    }

    if (!client || !user) {
      console.error('[VIDEON PROGRESS] error: cliente o usuario no disponible');
      return null;
    }

    if (user.id !== expectedUserId) {
      console.error('[VIDEON PROGRESS] error: la sesión actual no coincide con el propietario de la petición');
      return null;
    }

    // La generación distingue dos sesiones del mismo usuario. No se persiste:
    // solo se valida contra auth.js inmediatamente antes de iniciar el upsert.
    if (expectedGeneration) {
      const session = window.VIDEON_AUTH?.getSessionIdentity?.();

      if (session?.generation && session.generation !== expectedGeneration) {
        console.error('[VIDEON PROGRESS] error: la generación de sesión no coincide con la petición');
        return null;
      }
    }

    const payload = {
      user_id: expectedUserId,
      episode_id: episodeId,
      progress_seconds: Number(positionSeconds || 0),
      duration: Number(durationSeconds || 0),
      completed: Boolean(completed),
      updated_at: updatedAt || new Date().toISOString()
    };

    const { data, error } = await client
      .from('watch_progress')
      .upsert(payload, { onConflict: 'user_id,episode_id' })
      .select();

    if (error) {
      if (isMissingProgressTableError(error)) {
        progressTableAvailable = false;
        console.error('[VIDEON PROGRESS] error: watch_progress no existe');
        return null;
      }

      console.error('Error guardando progreso:', error);
      return null;
    }

    console.log('[VIDEON PROGRESS] guardado correctamente');
    const savedProgress = data?.[0] || null;
    const sessionIdentity = window.VIDEON_AUTH?.getSessionIdentity?.();
    const sameOwner = sessionIdentity?.userId === expectedUserId
      && (expectedGeneration === undefined
        || Number(sessionIdentity.generation) === Number(expectedGeneration));
    if (savedProgress && sameOwner) {
      window.dispatchEvent(new Event('videon:progress-updated'));
    }
    return savedProgress;
  };

  const getProgress = async () => {
    const client = getClient();

    if (!progressTableAvailable) {
      return [];
    }

    const user = await window.VIDEON_AUTH.getCurrentUser();

    if (!client || !user) {
      return [];
    }

    const { data, error } = await client
      .from('watch_progress')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (error) {
      if (isMissingProgressTableError(error)) {
        progressTableAvailable = false;
        return [];
      }

      console.error('Error leyendo progreso:', error);
      return [];
    }

    return data || [];
  };

  // Construye errores identificables: null queda reservado exclusivamente para
  // "consulta correcta sin fila".
  const createProgressReadError = (code, message, cause) => {
    const error = new Error(message);
    error.name = 'ProgressReadError';
    error.code = code;
    if (cause) {
      error.cause = cause;
    }
    return error;
  };

  // Contrato de getEpisodeProgress():
  //   fila encontrada     -> la fila
  //   consulta sin fila   -> null
  //   cualquier fallo     -> lanza ProgressReadError con un code reconocible
  // La identidad del propietario es obligatoria: se capturó al iniciar la lectura.
  const getEpisodeProgress = async (episodeId, expectedUserId, expectedGeneration) => {
    const client = getClient();

    if (expectedUserId === undefined || expectedUserId === null || expectedUserId === '') {
      throw createProgressReadError(
        'PROGRESS_IDENTITY_MISMATCH',
        '[VIDEON PROGRESS] se requiere expectedUserId para leer el progreso'
      );
    }

    const expectedGen = Number(expectedGeneration);

    if (expectedGeneration === undefined || expectedGeneration === null || !Number.isFinite(expectedGen)) {
      throw createProgressReadError(
        'PROGRESS_IDENTITY_MISMATCH',
        '[VIDEON PROGRESS] se requiere expectedGeneration para leer el progreso'
      );
    }

    if (!client) {
      throw createProgressReadError(
        'PROGRESS_SESSION_ERROR',
        '[VIDEON PROGRESS] no hay cliente de Supabase para leer el progreso'
      );
    }

    if (!progressTableAvailable) {
      throw createProgressReadError(
        'PROGRESS_TABLE_MISSING',
        '[VIDEON PROGRESS] watch_progress no está disponible'
      );
    }

    if (!episodeId) {
      throw createProgressReadError(
        'PROGRESS_READ_ERROR',
        '[VIDEON PROGRESS] se requiere episodeId para leer el progreso'
      );
    }

    // No usar VIDEON_AUTH.getCurrentUser(): convierte silenciosamente cualquier
    // error de autenticación en "sin sesión". getSession() distingue ambos casos.
    let sessionResult;
    try {
      sessionResult = await client.auth.getSession();
    } catch (cause) {
      throw createProgressReadError(
        'PROGRESS_SESSION_ERROR',
        '[VIDEON PROGRESS] error al resolver la sesión',
        cause
      );
    }

    if (sessionResult?.error) {
      throw createProgressReadError(
        'PROGRESS_SESSION_ERROR',
        '[VIDEON PROGRESS] error al resolver la sesión',
        sessionResult.error
      );
    }

    const user = sessionResult?.data?.session?.user || null;

    if (!user) {
      throw createProgressReadError(
        'PROGRESS_NO_SESSION',
        '[VIDEON PROGRESS] no hay sesión autenticada'
      );
    }

    // Misma protección que en upsertProgress(): una lectura originada por otra
    // sesión no debe observar los datos de la cuenta actual.
    if (user.id !== expectedUserId) {
      throw createProgressReadError(
        'PROGRESS_IDENTITY_MISMATCH',
        '[VIDEON PROGRESS] el usuario de Supabase no coincide con el propietario de la lectura'
      );
    }

    const sessionIdentity = window.VIDEON_AUTH?.getSessionIdentity?.();

    if (!sessionIdentity
      || !sessionIdentity.userId
      || sessionIdentity.generation === undefined
      || sessionIdentity.generation === null
      || !Number.isFinite(Number(sessionIdentity.generation))) {
      throw createProgressReadError(
        'PROGRESS_SESSION_ERROR',
        '[VIDEON PROGRESS] getSessionIdentity() no devolvió una identidad válida'
      );
    }

    if (sessionIdentity.userId !== expectedUserId) {
      throw createProgressReadError(
        'PROGRESS_IDENTITY_MISMATCH',
        '[VIDEON PROGRESS] la identidad actual no coincide con el propietario de la lectura'
      );
    }

    // Comparación explícita: la generación 0 también debe validarse.
    if (Number(sessionIdentity.generation) !== expectedGen) {
      throw createProgressReadError(
        'PROGRESS_IDENTITY_MISMATCH',
        '[VIDEON PROGRESS] la generación de sesión no coincide con la lectura'
      );
    }

    const { data, error } = await client
      .from('watch_progress')
      .select('*')
      .eq('user_id', user.id)
      .eq('episode_id', episodeId)
      .maybeSingle();

    if (error) {
      if (isMissingProgressTableError(error)) {
        progressTableAvailable = false;
      }

      console.error('Error leyendo progreso del episodio:', error);
      throw createProgressReadError(
        isMissingProgressTableError(error) ? 'PROGRESS_TABLE_MISSING' : 'PROGRESS_READ_ERROR',
        '[VIDEON PROGRESS] error en la consulta de progreso',
        error
      );
    }

    // maybeSingle(): null significa exclusivamente "consulta correcta sin fila".
    return data || null;
  };

  const getUserStats = async () => {
    const progress = await getProgress();

    return {
      inProgress: progress.filter((item) => !item.completed).length,
      completed: progress.filter((item) => item.completed).length,
      total: progress.length
    };
  };

  const api = {
    ensureProfile,
    getOwnProfile,
    getFavorites,
    addFavorite,
    removeFavorite,
    toggleFavorite,
    updateUsername,
    upsertProgress,
    getProgress,
    getEpisodeProgress,
    getUserStats
  };

  window.VIDEON_DB = api;
  return api;
})();
