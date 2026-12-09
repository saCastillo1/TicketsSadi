// =========================================================
// Tickets Sadi - barra superior, menú lateral y pie de página (área de clientes)
// Barra: botón para volver atrás · marca · botón de tres barras que abre el menú lateral.
// El menú cambia según el rol (lo vuelve a dibujar sesion.js cuando sabe quién entró).
// roles: null = todos · 'sesion' = cualquiera con sesión · 'cliente' = solo clientes ·
//        'gestor' = Administrador y Organizador
// =========================================================

const opciones_Menu = [
	{ texto: 'Cartelera', icono: 'bi-house', url: 'cartelera.html', roles: null },
	{ texto: 'Mural', icono: 'bi-images', url: 'modulo_Mural.html', roles: 'cliente', aviso: true },
	{ texto: 'Mis entradas', icono: 'bi-ticket-perforated', url: 'mis_Entradas.html', roles: 'cliente' },
	{ texto: 'Buscar personas', icono: 'bi-search', url: 'buscar.html', roles: 'cliente' },
	{ texto: 'Notificaciones', icono: 'bi-bell', url: 'notificaciones.html', roles: 'sesion', aviso_Notificaciones: true },
	{ texto: 'Mi perfil', icono: 'bi-person', url: 'perfil.html', roles: 'cliente' },
	{ texto: 'Mi cuenta', icono: 'bi-gear', url: 'modulo_Usuarios.html', roles: 'sesion' },
	{ texto: 'Administración', icono: 'bi-speedometer2', url: 'admin_Catalogo.html', roles: 'gestor' },
	{ texto: 'Acerca de', icono: 'bi-info-circle', url: 'modulo_Acerca_De.html', roles: null }
];

function opcion_Visible(opcion, rol) {
	const gestor = rol === 'Administrador' || rol === 'Organizador';
	if (!opcion.roles) return true;
	if (opcion.roles === 'sesion') return !!rol;
	if (opcion.roles === 'cliente') return rol === 'Cliente';
	if (opcion.roles === 'gestor') return gestor;
	return false;
}

// volver atrás: si se llegó desde otra página del sitio se regresa a ella; si no, a la cartelera
function volver_Atras() {
	const del_Sitio = document.referrer && document.referrer.indexOf(location.origin) === 0;
	if (del_Sitio && history.length > 1) history.back();
	else document.location.href = 'cartelera.html';
}

// usuario: null si no hay sesión, o el perfil { nombre, rol, foto_Url, puntos, ... }
function dibujar_Menu(usuario) {
	const pagina_Actual = location.pathname.split('/').pop() || 'index.html';
	const rol = usuario ? usuario.rol : null;
	const en_Inicio = pagina_Actual === 'cartelera.html';

	const opciones = opciones_Menu.filter(o => opcion_Visible(o, rol)).map(o =>
		'<a class="menu_Opcion' + (o.url === pagina_Actual ? ' activa' : '') + '" href="' + o.url + '">' +
			'<i class="bi ' + o.icono + '"></i><span>' + o.texto + '</span>' +
			(o.aviso ? '<span class="punto_Aviso d-none" data-aviso-likes></span>' : '') +
			(o.aviso_Notificaciones ? '<span class="contador_Aviso contador d-none" data-aviso-notificaciones></span>' : '') + '</a>').join('');

	let cabeza_Menu;
	if (usuario) {
		const nombre = document.createElement('span');
		nombre.textContent = usuario.nombre || '';
		const avatar = usuario.foto_Url
			? '<img class="avatar_Menu grande" src="' + encodeURI(usuario.foto_Url) + '" alt="">'
			: '<span class="avatar_Menu grande avatar_Inicial">' + nombre.innerHTML.charAt(0).toUpperCase() + '</span>';
		cabeza_Menu = '<div class="menu_Usuario_Caja">' + avatar + '<div><strong>' + nombre.innerHTML + '</strong>' +
			'<small>' + (rol === 'Cliente' ? '<i class="bi bi-star-fill"></i> ' + (usuario.puntos || 0).toLocaleString('es-CR') + ' puntos' : rol) + '</small></div></div>';
	} else {
		cabeza_Menu = '<a class="btn btn-primary w-100 mb-2" href="modulo_Usuarios.html">Iniciar sesión</a>';
	}

	document.querySelector('#menu_Principal').innerHTML =
		'<nav class="barra_Menu barra_Simple">' +
			'<div class="container d-flex align-items-center gap-2">' +
				(en_Inicio ? '' : '<button type="button" class="boton_Barra" onclick="volver_Atras()" aria-label="Volver atrás" title="Volver atrás"><i class="bi bi-arrow-left"></i></button>') +
				'<a class="navbar-brand fw-bold" href="cartelera.html"><img src="img/logo.svg" alt="">Tickets Sadi</a>' +
				'<button type="button" class="boton_Barra ms-auto position-relative" data-bs-toggle="offcanvas" data-bs-target="#menu_Lateral" aria-controls="menu_Lateral" aria-label="Abrir menú">' +
					'<i class="bi bi-list"></i><span class="punto_Aviso d-none" data-aviso-likes></span><span class="punto_Aviso rojo d-none" data-aviso-notificaciones></span></button>' +
			'</div>' +
		'</nav>' +
		'<div class="offcanvas offcanvas-end menu_Lateral" tabindex="-1" id="menu_Lateral" aria-label="Menú">' +
			'<div class="offcanvas-header">' +
				'<a class="menu_Marca" href="cartelera.html"><img src="img/logo.svg" alt="">Tickets Sadi</a>' +
				'<button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Cerrar menú"></button>' +
			'</div>' +
			'<div class="offcanvas-body">' +
				cabeza_Menu +
				'<div class="menu_Opciones">' + opciones + '</div>' +
				(usuario ? '<button class="menu_Opcion salida" type="button" onclick="cerrar_Sesion()"><i class="bi bi-box-arrow-left"></i><span>Salir</span></button>' : '') +
			'</div>' +
		'</div>';

	document.querySelector('#pie_Pagina').innerHTML =
		'<footer><div class="container">Tickets Sadi · ITI-621 Tecnologías y Sistemas Web III · UTN Sede del Pacífico' +
		'<div class="aviso_Academico">Proyecto académico: los artistas se usan solo como ejemplo. Los eventos y las ventas son simulados.</div>' +
		'</div></footer>';

	if (usuario && rol === 'Cliente' && typeof revisar_Likes_Nuevos === 'function') revisar_Likes_Nuevos(usuario);
	// recién registrada: aviso de que se envió el enlace para verificar el correo
	let aviso_Verificacion = null;
	try { aviso_Verificacion = sessionStorage.getItem('aviso_Verificacion'); sessionStorage.removeItem('aviso_Verificacion'); } catch (e) { /* sin almacenamiento */ }
	if (usuario && aviso_Verificacion && typeof mostrar_Notificacion === 'function') {
		mostrar_Notificacion('¡Bienvenida a Tickets Sadi!', 'Te enviamos un enlace a ' + (usuario.correo || 'tu correo') + ' para verificarlo. Puedes usar la app mientras tanto.', 'info');
	}
	// notificaciones (punto rojo) y, para clientes, premios del mural y logros pendientes
	if (usuario && typeof escuchar_Notificaciones === 'function') {
		escuchar_Notificaciones(usuario.uid);
		revisar_Premios_Y_Logros(usuario);
	}
}

// letras de la marca y del texto (Google Fonts), una sola vez para todas las páginas
function cargar_Letras() {
	if (document.querySelector('#letras_Marca')) return;
	const enlace = document.createElement('link');
	enlace.id = 'letras_Marca';
	enlace.rel = 'stylesheet';
	enlace.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Oswald:wght@300;400;500&family=Righteous&display=swap';
	document.head.appendChild(enlace);
	// íconos de línea (en lugar de emojis)
	const iconos = document.createElement('link');
	iconos.rel = 'stylesheet';
	iconos.href = 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css';
	document.head.appendChild(iconos);
	if (!document.querySelector('link[rel="icon"]')) {
		const icono = document.createElement('link');
		icono.rel = 'icon';
		icono.type = 'image/svg+xml';
		icono.href = 'img/logo.svg';
		document.head.appendChild(icono);
	}
}

cargar_Letras();

// primer dibujo sin usuario; sesion.js lo vuelve a dibujar cuando sabe quién entró
dibujar_Menu(null);

// =========================================================
// Saray: pantalla de carga y aviso sin conexión (en todas las páginas, también en el panel)
// - Mientras Firebase revisa la sesión se ve un indicador; así nadie piensa que falta algo.
// - Si tarda mucho, ofrece reintentar. Si se va el internet, aparece un aviso arriba.
// =========================================================
(function () {
	const estilo = document.createElement('style');
	estilo.textContent =
		'#pantalla_Carga{align-items:center;background:rgba(1,0,48,.92);color:#fff;display:flex;flex-direction:column;gap:14px;inset:0;' +
		'justify-content:center;position:fixed;transition:opacity .3s;z-index:3000;font-family:Inter,system-ui,sans-serif}' +
		'#pantalla_Carga.oculta{opacity:0;pointer-events:none}' +
		'.giro_Carga{animation:giro .8s linear infinite;border:4px solid rgba(255,255,255,.2);border-radius:50%;border-top-color:#F042FF;height:46px;width:46px}' +
		'@keyframes giro{to{transform:rotate(360deg)}}' +
		'#pantalla_Carga a,#pantalla_Carga button{background:none;border:1px solid rgba(255,229,241,.4);border-radius:999px;color:#fff;padding:8px 18px;text-decoration:none}' +
		'#aviso_Sin_Conexion{background:#E5484D;color:#fff;font:600 .9rem Inter,system-ui,sans-serif;left:0;padding:8px 14px;position:fixed;right:0;text-align:center;top:0;z-index:3001}';
	document.head.appendChild(estilo);

	const carga = document.createElement('div');
	carga.id = 'pantalla_Carga';
	carga.innerHTML = '<div class="giro_Carga"></div><div id="texto_Carga">Cargando…</div><div id="acciones_Carga"></div>';
	document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(carga); });

	function quitar_Carga() {
		carga.classList.add('oculta');
		setTimeout(function () { carga.remove(); }, 400);
	}
	document.addEventListener('sesion_Lista', quitar_Carga);

	// si tarda demasiado: reintentar o ver qué pasa
	setTimeout(function () {
		if (!document.body.contains(carga) || carga.classList.contains('oculta')) return;
		const pagina = location.pathname.split('/').pop() || 'cartelera.html';
		document.querySelector('#texto_Carga').textContent = 'Está tardando más de lo normal…';
		document.querySelector('#acciones_Carga').innerHTML =
			'<button type="button" onclick="location.reload()">Reintentar</button> ' +
			'<a href="error.html?tipo=' + (navigator.onLine ? 'datos' : 'sin_conexion') + '&volver=' + encodeURIComponent(pagina) + '">¿Qué pasa?</a>';
	}, 12000);

	function aviso_Conexion() {
		let aviso = document.querySelector('#aviso_Sin_Conexion');
		if (navigator.onLine) { if (aviso) aviso.remove(); return; }
		if (!aviso) {
			aviso = document.createElement('div');
			aviso.id = 'aviso_Sin_Conexion';
			aviso.innerHTML = '<i class="bi bi-wifi-off"></i> Sin conexión a internet: algunas cosas no se van a cargar hasta que vuelva.';
			document.body.appendChild(aviso);
		}
	}
	window.addEventListener('offline', aviso_Conexion);
	window.addEventListener('online', aviso_Conexion);
	document.addEventListener('DOMContentLoaded', aviso_Conexion);
})();
