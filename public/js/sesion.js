// =========================================================
// Tickets Sadi - Sesión del usuario y roles (Saray)
//
// Se carga en todas las páginas, después de Firebase y antes del script de la página.
// Si el <body> tiene el atributo data-roles, la página es privada:
//   <body data-roles="Administrador,Organizador">  -> solo esos roles
//   <body data-roles="todos">                      -> cualquier usuario con sesión
// Sin data-roles, la página es pública.
//
// Roles: Administrador, Organizador, Cliente  (campo usuarios/{uid}.rol)
// Cuando todo está validado, se dispara el evento "sesion_Lista" con el perfil.
// =========================================================

var perfil_Actual = null;   // { uid, nombre, correo, rol, puntos, foto_Url, ... }

const roles_Pagina = document.body.dataset.roles || '';

firebase.auth().onAuthStateChanged(function (usuario) {
	if (!usuario) {
		perfil_Actual = null;
		dibujar_Menu(null);
		if (roles_Pagina) ir_Al_Login();
		document.dispatchEvent(new CustomEvent('sesion_Lista', { detail: null }));
		return;
	}

	// si el perfil no existe (por ejemplo, primera vez con Google) se crea como Cliente
	asegurar_Perfil(usuario, usuario.displayName)
		.then(function () {
			return firebase.firestore().collection('usuarios').doc(usuario.uid).get();
		})
		.then(function (doc) {
			perfil_Actual = Object.assign({ uid: usuario.uid }, doc.data());
			// cuenta deshabilitada por el Administrador: se cierra la sesión
			if (perfil_Actual.deshabilitado) {
				alert('Tu cuenta está deshabilitada. Si crees que es un error, escribe a Tickets Sadi.');
				firebase.auth().signOut().then(function () { document.location.href = 'modulo_Usuarios.html'; });
				return;
			}
			// si cambió el correo (confirmado desde el enlace), el perfil se pone al día
			if (usuario.email && perfil_Actual.correo !== usuario.email) {
				perfil_Actual.correo = usuario.email;
				firebase.firestore().collection('usuarios').doc(usuario.uid).update({ correo: usuario.email }).catch(function () {});
			}
			dibujar_Menu(perfil_Actual);
			if (!rol_Permitido()) {
				// un Organizador que entra a una página solo del Administrador vuelve a su panel;
				// un cliente ve la página de error 403 (sin permiso)
				document.location.href = es_Gestor_Actual() ? 'admin_Catalogo.html' : 'error.html?tipo=403';
				return;
			}
			// Administrador y Organizador trabajan en el área administrativa: no compran entradas
			// ni usan las páginas que son solo de clientes (data-solo-clientes)
			if (es_Gestor_Actual() && document.body.hasAttribute('data-solo-clientes')) {
				document.location.href = 'admin_Catalogo.html';
				return;
			}
			document.dispatchEvent(new CustomEvent('sesion_Lista', { detail: perfil_Actual }));
		})
		.catch(function (error) {
			alert('Error al cargar el perfil: ' + error.message);
		});
});

// revisa si el rol del usuario puede ver la página actual
function rol_Permitido() {
	if (!roles_Pagina || roles_Pagina === 'todos') return true;
	return roles_Pagina.split(',').indexOf(perfil_Actual.rol) !== -1;
}

function es_Gestor_Actual() {
	return !!perfil_Actual && (perfil_Actual.rol === 'Administrador' || perfil_Actual.rol === 'Organizador');
}

// crea el perfil en "usuarios/{uid}" si todavía no existe (siempre como Cliente y con 0 puntos)
// Se usa una transacción: si dos partes de la página lo intentan a la vez (al registrarse),
// solo una crea el perfil y la otra ve que ya existe (antes la segunda chocaba con las reglas).
function asegurar_Perfil(usuario, nombre) {
	const db = firebase.firestore();
	const ref = db.collection('usuarios').doc(usuario.uid);
	return db.runTransaction(function (transaccion) {
		return transaccion.get(ref).then(function (doc) {
			if (doc.exists) return;
			transaccion.set(ref, {
			nombre: (nombre || usuario.displayName || usuario.email || 'Usuario').trim(),
			correo: usuario.email || '',
			rol: 'Cliente',
			puntos: 0,
			foto_Url: '',
			banner_Url: '',
			biografia: '',
			fecha_Creacion: firebase.firestore.FieldValue.serverTimestamp()
			});
		});
	});
}

// manda al inicio de sesión y recuerda a qué página se quería entrar
function ir_Al_Login() {
	const pagina = location.pathname.split('/').pop();
	document.location.href = 'modulo_Usuarios.html?volver=' + encodeURIComponent(pagina);
}

// después de iniciar sesión vuelve a la página que se quería ver (solo páginas del sitio)
function volver_Despues_Login() {
	const volver = new URLSearchParams(location.search).get('volver');
	if (volver && /^[A-Za-z0-9_]+\.html$/.test(volver)) {
		document.location.href = volver;
		return true;
	}
	return false;
}

function cerrar_Sesion() {
	firebase.auth().signOut().then(function () {
		sessionStorage.clear();
		document.location.href = 'modulo_Usuarios.html';
	});
}
