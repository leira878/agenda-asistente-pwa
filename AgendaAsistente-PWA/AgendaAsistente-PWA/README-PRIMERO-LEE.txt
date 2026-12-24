AGENDA ASISTENTE — VERSIÓN WEB INSTALABLE (PWA)
================================================

QUÉ QUEDA PREPARADO
- La agenda HTML original, con sus pantallas y funciones existentes.
- Manifest PWA e iconos para añadirla a la pantalla de inicio del iPhone.
- Service worker con caché básica para abrir la estructura de la agenda sin conexión.
- Recepción de notificaciones push mediante service worker, lista para conectar a un proveedor.
- Se conserva el guardado local de tareas en el navegador.

IMPORTANTE SOBRE LOS RECORDATORIOS
Esta versión todavía NO envía recordatorios una hora antes cuando Safari está cerrado.
En iPhone, una PWA no puede dejar temporizadores JavaScript funcionando en segundo plano.
Para avisos fiables con la web cerrada hace falta un servidor push HTTPS que guarde las
suscripciones y programe/envíe cada aviso en la hora correspondiente. El botón de
notificaciones solo solicita permiso y deja clara esta etapa pendiente; no afirma que
los recordatorios estén programados.

CÓMO PUBLICAR LA WEB (CUANDO ESTÉ LISTA)
1. Descomprime este ZIP en Windows.
2. Sube TODO el contenido de esta carpeta a un repositorio privado de GitHub.
3. Publica la carpeta mediante GitHub Pages, Cloudflare Pages, Netlify o similar.
   Debe quedar disponible por HTTPS. Para un uso real recomiendo un dominio HTTPS estable.
4. En el iPhone, abre la URL con Safari > Compartir > Añadir a pantalla de inicio.
5. Abre el icono nuevo y concede permisos de notificación cuando se soliciten.

PARA USAR EN IPHONE
- Se requiere iOS 16.4 o posterior para notificaciones web push en aplicaciones web añadidas
  a Inicio. La compatibilidad exacta depende de iOS y del navegador.
- Añadir a pantalla de inicio es importante: no basta con dejar la pestaña abierta en Safari.
- La agenda usa localStorage: las tareas quedan guardadas en ese navegador/dispositivo.
  Borrar los datos del sitio puede borrar las tareas. No hay sincronización entre dispositivos.
- Algunas fuentes externas del diseño (fuentes y Tailwind CDN) requieren Internet; el shell
  principal se cachea, pero no se garantiza funcionamiento offline completo todavía.

SIGUIENTE ETAPA NECESARIA PARA LOS AVISOS
Configurar un backend push (por ejemplo Cloudflare Worker + almacenamiento seguro y claves
VAPID), conectar la suscripción del iPhone y sincronizar las tareas. El backend debe calcular
la hora de inicio menos 60 minutos, cancelar/reemplazar avisos al editar o completar tareas,
y respetar la zona horaria local. No publiques claves privadas en GitHub ni las pegues aquí.

ESTADO DE VALIDACIÓN
- Archivos PWA y estructura generados.
- No se ha publicado en Internet.
- No se ha conectado el servidor push.
- No se ha probado en un iPhone real.
