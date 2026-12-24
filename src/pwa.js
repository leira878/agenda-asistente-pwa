// Registro PWA con comprobación explícita de actualizaciones.
(async function () {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js', {
        updateViaCache: 'none'
      });

      // Comprueba si hay una versión nueva al abrir la agenda.
      await registration.update();

      // Vuelve a comprobar al regresar a la pestaña después de un tiempo.
      let lastCheck = Date.now();
      document.addEventListener('visibilitychange', async () => {
        if (document.visibilityState === 'visible' && Date.now() - lastCheck > 60_000) {
          lastCheck = Date.now();
          try { await registration.update(); }
          catch (error) { console.warn('No se pudo comprobar la actualización:', error); }
        }
      });
    } catch (error) {
      console.warn('No se pudo registrar o actualizar el service worker:', error);
    }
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
