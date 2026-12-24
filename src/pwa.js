// Registro PWA. El envío de avisos con la página cerrada requiere conectar un servidor push.
(async function () {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    try { await navigator.serviceWorker.register('./sw.js'); }
    catch (error) { console.warn('No se pudo registrar el service worker:', error); }
  }
})();

window.AgendaPush = {
  // Punto de integración para el backend push. No envía ni programa avisos por sí solo.
  async syncTasks(tasks) {
    // Las tareas permanecen en localStorage en este primer paquete.
    // Se conectará este método al endpoint seguro del servidor en la siguiente etapa.
    return { configured: false, count: Array.isArray(tasks) ? tasks.length : 0 };
  }
};
