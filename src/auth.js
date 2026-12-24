// Autenticación de Agenda Asistente con Supabase Auth.
(function () {
  'use strict';
  const SUPABASE_URL = 'https://sikswzaizfxynenodepu.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_8IiYqqZ9PuzXDli61JTghA_wvIMHQjH';
  const REDIRECT_URL = 'https://leira878.github.io/agenda-asistente-pwa/';
  let client;
  let mode = 'login';

  function el(tag, attrs, content) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === 'className') node.className = v;
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    });
    if (content) node.innerHTML = content;
    return node;
  }

  function buildUI() {
    const style = el('style', {}, `
      #aa-auth-screen{position:fixed;inset:0;z-index:99999;background:#EAE4FF;display:flex;align-items:center;justify-content:center;padding:22px;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
      #aa-auth-card{width:100%;max-width:390px;background:#FDF6E3;border:3px solid #000;border-radius:24px;padding:24px;box-shadow:5px 5px 0 #000}
      #aa-auth-card h2{font-size:23px;font-weight:900;text-transform:uppercase;margin:0 0 8px}
      #aa-auth-card p{font-size:13px;margin:0 0 18px}
      #aa-auth-card label{display:block;font-size:11px;font-weight:900;text-transform:uppercase;margin:12px 0 5px}
      #aa-auth-card input{width:100%;background:#fff;border:2px solid #000;border-radius:12px;padding:12px;font-size:14px;outline:none}
      #aa-auth-card button{width:100%;background:#B6F56B;border:2px solid #000;border-radius:12px;padding:12px;font-size:13px;font-weight:900;text-transform:uppercase;box-shadow:3px 3px 0 #000;margin-top:16px}
      #aa-auth-card button:disabled{opacity:.6}
      #aa-auth-message{min-height:18px;margin-top:12px!important;font-weight:700;color:#9b1c1c}
      #aa-auth-link{display:block;text-align:center;margin-top:15px;font-size:12px;font-weight:800;text-decoration:underline;cursor:pointer}

    `);
    document.head.appendChild(style);
    const screen = el('div', {id:'aa-auth-screen'});
    screen.innerHTML = `<div id="aa-auth-card">
      <div style="font-size:11px;font-weight:900;letter-spacing:1px;margin-bottom:8px">AGENDA ASISTENTE</div>
      <h2 id="aa-auth-title">Iniciar sesión</h2>
      <p id="aa-auth-description">Ingresa con tu correo y contraseña para acceder a tu agenda.</p>
      <form id="aa-auth-form">
        <label for="aa-auth-email">Correo electrónico</label>
        <input id="aa-auth-email" type="email" autocomplete="email" required placeholder="tu@correo.com">
        <div id="aa-auth-password-wrap"><label for="aa-auth-password">Contraseña</label>
        <input id="aa-auth-password" type="password" autocomplete="current-password" minlength="8" placeholder="Tu contraseña"></div>
        <div id="aa-auth-new-password-wrap" style="display:none"><label for="aa-auth-new-password">Nueva contraseña</label>
        <input id="aa-auth-new-password" type="password" autocomplete="new-password" minlength="8" placeholder="Mínimo 8 caracteres"></div>
        <button id="aa-auth-submit" type="submit">Entrar</button>
      </form>
      <a id="aa-auth-link">¿Olvidaste tu contraseña?</a>
      <p id="aa-auth-message" role="status"></p>
    </div>`;
    document.body.appendChild(screen);
    return screen;
  }

  function setMode(next) {
    mode = next;
    const title = document.getElementById('aa-auth-title');
    const desc = document.getElementById('aa-auth-description');
    const pw = document.getElementById('aa-auth-password-wrap');
    const newPw = document.getElementById('aa-auth-new-password-wrap');
    const link = document.getElementById('aa-auth-link');
    const submit = document.getElementById('aa-auth-submit');
    const email = document.getElementById('aa-auth-email');
    const isRecovery = next === 'recovery';
    title.textContent = isRecovery ? 'Crear contraseña' : next === 'forgot' ? 'Recuperar acceso' : 'Iniciar sesión';
    desc.textContent = isRecovery ? 'Elige una contraseña nueva para tu cuenta.' : next === 'forgot' ? 'Te enviaremos un enlace para restablecer tu contraseña.' : 'Ingresa con tu correo y contraseña para acceder a tu agenda.';
    pw.style.display = next === 'forgot' || isRecovery ? 'none' : 'block';
    newPw.style.display = isRecovery ? 'block' : 'none';
    email.style.display = isRecovery ? 'none' : 'block';
    email.previousElementSibling.style.display = isRecovery ? 'none' : 'block';
    email.required = !isRecovery;
    document.getElementById('aa-auth-password').required = next === 'login';
    document.getElementById('aa-auth-new-password').required = isRecovery;
    submit.textContent = isRecovery ? 'Guardar contraseña' : next === 'forgot' ? 'Enviar enlace' : 'Entrar';
    link.style.display = isRecovery ? 'none' : 'block';
    link.textContent = next === 'forgot' ? 'Volver a iniciar sesión' : '¿Olvidaste tu contraseña?';
    document.getElementById('aa-auth-message').textContent = '';
  }

  function syncSignoutButton(isSignedIn) {
    let button = document.getElementById('aa-auth-signout');
    if (!isSignedIn) {
      if (button) button.remove();
      return;
    }
    if (button) return;
    button = el('button', {id:'aa-auth-signout',type:'button',text:'Cerrar sesión',class:'w-full bg-[#FFE875] border-2 border-black rounded-xl py-2.5 text-xs font-extrabold uppercase shadow-[3px_3px_0_#000]'});
    button.setAttribute('aria-label', 'Cerrar sesión de Agenda Asistente');
    button.addEventListener('click', async () => {
      button.disabled = true;
      button.textContent = 'Cerrando...';
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) {
        button.disabled = false;
        button.textContent = 'Cerrar sesión';
        alert('No se pudo cerrar la sesión: ' + error.message);
        return;
      }
      location.reload();
    });
    const accountActions = document.getElementById('aa-account-actions');
    (accountActions || document.body).appendChild(button);
  }

  async function init() {
    if (!window.supabase || !window.supabase.createClient) {
      console.error('No se pudo cargar Supabase JS.');
      return;
    }
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    window.AgendaSupabaseClient = client;
    const screen = buildUI();
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.get('type') === 'recovery') setMode('recovery');
    else setMode('login');

    const { data: { session } } = await client.auth.getSession();
    const hasRecovery = params.get('type') === 'recovery';
    if (session && !hasRecovery) screen.remove();
    window.dispatchEvent(new CustomEvent('agenda-auth-state', { detail: { session } }));

    client.auth.onAuthStateChange((event, sessionNow) => {
      window.dispatchEvent(new CustomEvent('agenda-auth-state', { detail: { session: sessionNow } }));
      syncSignoutButton(!!sessionNow && mode !== 'recovery');
      if (event === 'PASSWORD_RECOVERY') setMode('recovery');
      else if (sessionNow && mode !== 'recovery') screen.remove();
      else if (!sessionNow && !screen.isConnected) document.body.appendChild(screen);
    });

    document.getElementById('aa-auth-link').addEventListener('click', () => setMode(mode === 'forgot' ? 'login' : 'forgot'));
    document.getElementById('aa-auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = document.getElementById('aa-auth-submit');
      const message = document.getElementById('aa-auth-message');
      button.disabled = true;
      message.style.color = '#9b1c1c';
      message.textContent = 'Procesando...';
      try {
        const email = document.getElementById('aa-auth-email').value.trim();
        if (mode === 'login') {
          const password = document.getElementById('aa-auth-password').value;
          const { error } = await client.auth.signInWithPassword({ email, password });
          if (error) throw error;
          screen.remove();
        } else if (mode === 'forgot') {
          const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: REDIRECT_URL });
          if (error) throw error;
          message.style.color = '#176b2c';
          message.textContent = 'Si el correo está registrado, recibirás un enlace para restablecer la contraseña.';
        } else {
          const password = document.getElementById('aa-auth-new-password').value;
          if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
          const { error } = await client.auth.updateUser({ password });
          if (error) throw error;
          history.replaceState(null, '', location.pathname + location.search);
          message.style.color = '#176b2c';
          message.textContent = 'Contraseña actualizada. Ya puedes iniciar sesión.';
          setMode('login');
          message.style.color = '#176b2c';
          message.textContent = 'Contraseña actualizada. Inicia sesión con tu nueva contraseña.';
        }
      } catch (err) {
        message.textContent = err.message || 'No se pudo completar la operación.';
      } finally {
        button.disabled = false;
      }
    });

    syncSignoutButton(!!session && !hasRecovery);
  }

  document.addEventListener('DOMContentLoaded', init);
})();