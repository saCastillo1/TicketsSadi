// =========================================================
// Tickets Sadi - sesión del usuario y roles (Saray)
//
// Se carga en todas las páginas, después de Firebase y antes del script de la página.
// Si el <body> tiene el atributo data-roles, la página es privada:
//   <body data-roles="admin,promotor">   -> solo esos roles pueden entrar
//   <body data-roles="todos">            -> cualquier usuario con sesión iniciada
// Sin data-roles, la página es pública.
//
// Roles: admin (Administrador), promotor (Promotor), cliente (Cliente)
// =========================================================
var auth = firebase.apps[0].auth();
var db = firebase.apps[0].firestore();

var usuario_Actual = null;   // perfil del usuario que inició sesión

const roles_Pagina = document.body.dataset.roles;

auth.onAuthStateChanged(function (user) {
	if (!user) {
		usuario_Actual = null;
		dibujar_Menu(null);
		if (roles_Pagina) ir_Al_Login();
		return;
	}

	db.collection('usuarios').doc(user.uid).get()
		.then(function (doc) {
			if (!doc.exists) {
				// en login y registro el perfil se está creando en este momento: no es un error
				if (es_Pagina_Acceso()) return;
				// pasa si se creó la cuenta pero no se guardó el perfil
				alert('Su cuenta no tiene un perfil registrado. Vuelva a registrarse.');
				cerrar_Sesion();
				return;
			}
			usuario_Actual = Object.assign({ uid: user.uid }, doc.data());
			dibujar_Menu(usuario_Actual);
			validar_Rol();
		})
		.catch(function (error) {
			alert('Error al cargar el perfil: ' + error.message);
		});
});

// revisa si el rol del usuario puede ver la página actual
function validar_Rol() {
	if (!roles_Pagina || roles_Pagina === 'todos') return;
	const permitidos = roles_Pagina.split(',');
	if (permitidos.indexOf(usuario_Actual.rol) === -1) {
		alert('No tiene permiso para ver esta página.');
		document.location.href = 'index.html';
	}
}

function es_Pagina_Acceso() {
	const pagina = location.pathname.split('/').pop();
	return pagina === 'usuario_Login.html' || pagina === 'usuario_Registro.html';
}

// manda al login y recuerda a qué página quería entrar
function ir_Al_Login() {
	const pagina = location.pathname.split('/').pop();
	document.location.href = 'usuario_Login.html?volver=' + encodeURIComponent(pagina);
}

function cerrar_Sesion() {
	auth.signOut().then(function () {
		document.location.href = 'index.html';
	});
}

// crea el perfil en la colección "usuarios" si todavía no existe.
// Toda cuenta nueva empieza con rol "cliente" y 0 puntos.
function asegurar_Perfil(user, nombre) {
	const ref = db.collection('usuarios').doc(user.uid);
	return ref.get().then(function (doc) {
		if (doc.exists) return;
		return ref.set({
			nombre: nombre || user.displayName || user.email,
			email: user.email,
			rol: 'cliente',
			puntos: 0,
			fecha_Creacion: firebase.firestore.FieldValue.serverTimestamp()
		});
	});
}

// después de iniciar sesión, vuelve a la página que se quería ver
function volver_Despues_Login() {
	const volver = new URLSearchParams(location.search).get('volver');
	// solo se aceptan páginas del mismo sitio (ej.: mantenimiento_Eventos.html)
	const es_Valida = volver && /^[A-Za-z0-9_]+\.html$/.test(volver);
	document.location.href = es_Valida ? volver : 'index.html';
}
