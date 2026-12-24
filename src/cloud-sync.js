// Sincronización de tareas de Agenda Asistente con Supabase.
(function () {
  'use strict';
  const TABLE = 'tasks';
  const TASKS_KEY = 'agenda_asistente_tasks_v2';
  let client = null;
  let userId = null;
  let currentRole = null;
  let channel = null;
  let timer = null;
  let pollTimer = null;
  let pendingTasks = null;
  let pendingDeletes = new Set();
  let loading = false;
  let lastLocalChange = 0;

  function toCloud(task) {
    return {
      id: String(task.id),
      task_date: task.date,
      start_time: task.start || '09:00',
      end_time: task.end || '10:00',
      title: task.title || 'Actividad',
      subtitle: task.subtitle || '',
      tag: task.tag || 'General',
      completed: !!task.completed,
      updated_at: new Date().toISOString()
    };
  }

  function fromCloud(row) {
    return {
      id: String(row.id),
      date: row.task_date,
      start: row.start_time || '09:00',
      end: row.end_time || '10:00',
      title: row.title || 'Actividad',
      subtitle: row.subtitle || '',
      tag: row.tag || 'General',
      completed: !!row.completed
    };
  }

  function notify(message) {
    console.error('[AgendaCloud]', message);
    window.dispatchEvent(new CustomEvent('agenda-cloud-error', { detail: message }));
  }

  function status(message) {
    console.info('[AgendaCloud]', message);
    window.dispatchEvent(new CustomEvent('agenda-cloud-sync-status', { detail: message }));
  }

  async function fetchTasks() {
    const { data, error } = await client.from(TABLE).select('*').is('deleted_at', null).order('task_date', { ascending: true });
    if (error) throw error;
    return (data || []).map(fromCloud);
  }

  async function fetchTrash() {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await client.from(TABLE).select('*').not('deleted_at', 'is', null).gte('deleted_at', cutoff).order('deleted_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(row => Object.assign(fromCloud(row), { deletedAt: row.deleted_at }));
  }

  async function loadTrash() {
    if (!client || !userId) return [];
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { error: purgeError } = await client.from(TABLE).delete().lt('deleted_at', cutoff);
    if (purgeError) throw purgeError;
    const items = await fetchTrash();
    window.dispatchEvent(new CustomEvent('agenda-cloud-trash-loaded', { detail: items }));
    return items;
  }

  async function restoreTask(id) {
    if (!client || !userId) throw new Error('Inicia sesión para recuperar actividades.');
    const { error } = await client.from(TABLE).update({ deleted_at: null, updated_at: new Date().toISOString() }).eq('id', String(id));
    if (error) throw error;
    status('Actividad recuperada.');
    await refreshFromCloud();
    await loadTrash();
  }

  async function refreshFromCloud() {
    if (!client || !userId || loading || pendingTasks || Date.now() - lastLocalChange < 2500) return;
    loading = true;
    try {
      const rows = await fetchTasks();
      let localRows = [];
      try {
        const parsed = JSON.parse(localStorage.getItem(TASKS_KEY) || '[]');
        if (Array.isArray(parsed)) localRows = parsed;
      } catch (_) {}
      const normalize = list => list.map(task => ({
        id: String(task.id), date: task.date, start: task.start || '09:00',
        end: task.end || '10:00', title: task.title || 'Actividad',
        subtitle: task.subtitle || '', tag: task.tag || 'General', completed: !!task.completed
      })).sort((a, b) => a.id.localeCompare(b.id));
      if (JSON.stringify(normalize(rows)) !== JSON.stringify(normalize(localRows))) {
        window.dispatchEvent(new CustomEvent('agenda-cloud-tasks-loaded', { detail: rows }));
        status('Agenda actualizada desde otro dispositivo.');
      }
      await loadTrash();
    } catch (error) {
      notify(error.message || 'No se pudieron cargar las tareas desde la nube.');
    } finally {
      loading = false;
    }
  }

  async function flush() {
    if (!client || !userId || !pendingTasks) return;
    const tasks = pendingTasks;
    const deleted = Array.from(pendingDeletes);
    pendingTasks = null;
    pendingDeletes.clear();
    try {
      if (tasks.length) {
        const { error } = await client.from(TABLE).upsert(tasks.map(toCloud), { onConflict: 'id' });
        if (error) throw error;
      }
      if (deleted.length) {
        const { error } = await client.from(TABLE).update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).in('id', deleted);
        if (error) throw error;
      }
      status('Guardado en Supabase correcto: ' + tasks.length + ' tareas.');
    } catch (error) {
      notify(error.message || 'No se pudieron guardar las tareas en la nube.');
      // Conserva el intento para que el siguiente cambio pueda reintentarlo.
      pendingTasks = tasks;
      deleted.forEach(id => pendingDeletes.add(id));
    }
  }

  function syncTasks(tasks, deletedIds) {
    if (!client || !userId || !Array.isArray(tasks)) return;
    if (!client || !userId) {
      notify('La sesión está iniciada, pero el módulo de nube todavía no reconoce al usuario.');
      return;
    }
    pendingTasks = tasks.slice();
    lastLocalChange = Date.now();
    console.info('[AgendaCloud] Solicitud de guardado:', tasks.length, 'tareas');
    (deletedIds || []).forEach(id => pendingDeletes.add(String(id)));
    clearTimeout(timer);
    timer = setTimeout(flush, 500);
  }

  async function start(session) {
    stop();
    if (!session || !session.user) return;
    client = window.AgendaSupabaseClient;
    userId = session.user.id;
    if (!client) {
      notify('No se encontró el cliente de Supabase en la aplicación.');
      return;
    }
    status('Conectando con Supabase…');
    currentRole = null;
    try {
      const { data: membership, error: membershipError } = await client
        .from('household_members')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();
      if (membershipError) throw membershipError;
      currentRole = membership && membership.role === 'admin' ? 'admin' : 'member';
    } catch (roleError) {
      console.warn('[AgendaCloud] No se pudo verificar el rol:', roleError);
    }
    window.dispatchEvent(new CustomEvent('agenda-user-role', { detail: { role: currentRole } }));
    try {
      const cloudTasks = await fetchTasks();
      const trashTasks = await loadTrash();
      let localTasks = [];
      try {
        const parsed = JSON.parse(localStorage.getItem(TASKS_KEY) || '[]');
        if (Array.isArray(parsed)) localTasks = parsed;
      } catch (_) {}
      if (cloudTasks.length) {
        // Conserva tareas locales que aún no estén en la nube; en IDs repetidos prevalece la nube.
        const cloudIds = new Set(cloudTasks.concat(trashTasks).map(task => String(task.id)));
        const localOnly = localTasks.filter(task => !cloudIds.has(String(task.id)));
        const merged = cloudTasks.concat(localOnly);
        window.dispatchEvent(new CustomEvent('agenda-cloud-tasks-loaded', { detail: merged }));
        if (localOnly.length) syncTasks(localOnly, []);
      } else if (localTasks.length) {
        // Primera sincronización: migra las tareas locales existentes sin reemplazarlas.
        status('Conexión establecida. Enviando ' + localTasks.length + ' tareas a la nube…');
        syncTasks(localTasks, []);
      } else {
        status('Conexión establecida, pero no se encontraron tareas locales ni en la nube.');
      }
      if (cloudTasks.length) status('Conexión establecida. Supabase devolvió ' + cloudTasks.length + ' tareas.');
      // La suscripción Realtime se desactiva temporalmente: el guardado
      // y la carga inicial funcionan mediante consultas normales a Supabase.
      status('Conexión lista. Guardado y actualización automática habilitados.');
      clearInterval(pollTimer);
      pollTimer = setInterval(refreshFromCloud, 8000);
    } catch (error) {
      notify(error.message || 'No se pudo conectar con la agenda en la nube.');
    }
  }

  function stop() {
    clearTimeout(timer);
    clearInterval(pollTimer);
    timer = null;
    pollTimer = null;
    pendingTasks = null;
    pendingDeletes.clear();
    if (channel && client) client.removeChannel(channel);
    channel = null;
    userId = null;
    currentRole = null;
    window.dispatchEvent(new CustomEvent('agenda-user-role', { detail: { role: null } }));
  }

  window.AgendaCloud = { syncTasks, refresh: refreshFromCloud, restoreTask, loadTrash, isAdmin: () => currentRole === 'admin' };
  window.addEventListener('agenda-auth-state', event => {
    const session = event.detail && event.detail.session;
    if (session && session.user) start(session);
    else stop();
  });
})();