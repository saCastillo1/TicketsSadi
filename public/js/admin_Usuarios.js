// =========================================================
// Tickets Sadi - Usuarios del área administrativa (Saray, solo Administrador)
// Lista de usuarios con su rol, actividad real y contacto por correo.
// Validaciones: nadie se cambia su propio rol; si a un Organizador con eventos
// próximos se le quita el rol, se avisa antes (sus eventos quedan sin quien los gestione).
// =========================================================

var db = firebase.apps[0].firestore();

const txt_Buscar = document.querySelector('#txt_Buscar');
const cbo_Filtro_Rol = document.querySelector('#cbo_Filtro_Rol');
const tabla_Usuarios = document.querySelector('#tabla_Usuarios');

var perfil_Admin = null;
var lista_Usuarios = [];
var lista_Eventos = [];
var lista_Compras = [];
var usuarios_Mostrados = [];

esperar_Usuario().then(function (perfil) {
	if (!perfil) return;
	perfil_Admin = perfil;
	db.collection('usuarios').orderBy('nombre').onSnapshot(function (consulta) {
		lista_Usuarios = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Usuarios();
	}, function (error) {
		tabla_Usuarios.innerHTML = '<tr><td colspan="6" class="admin_Vacio text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
	});
	db.collection('eventos').onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Usuarios();
	});
	db.collection('compras').onSnapshot(function (consulta) {
		lista_Compras = consulta.docs.map(doc => doc.data());
		mostrar_Usuarios();
	});
});

txt_Buscar.addEventListener('input', mostrar_Usuarios);
cbo_Filtro_Rol.addEventListener('change', mostrar_Usuarios);

function eventos_De(uid) {
	return lista_Eventos.filter(ev => ev.creador_Uid === uid);
}

function proximos_De(uid) {
	const ahora = new Date();
	return eventos_De(uid).filter(ev => ev.fecha_Evento && ev.fecha_Evento.toDate() >= ahora && ev.estado !== 'Cancelado' && aprobacion_De(ev) !== 'Rechazado');
}

function compras_De(uid) {
	return lista_Compras.filter(c => c.cliente_Uid === uid);
}

function actividad_De(u) {
	if (u.rol === 'Organizador' || u.rol === 'Administrador') {
		const total = eventos_De(u.id).length;
		const proximos = proximos_De(u.id).length;
		const pendientes = eventos_De(u.id).filter(ev => aprobacion_De(ev) === 'Pendiente').length;
		return total + ' evento(s) · ' + proximos + ' próximo(s)' + (pendientes ? ' · ' + pendientes + ' por aprobar' : '');
	}
	const compras = compras_De(u.id);
	const entradas = compras.reduce((s, c) => s + (c.cantidad || 0), 0);
	return compras.length ? entradas + ' entrada(s) en ' + compras.length + ' compra(s)' : 'Sin compras';
}

function mostrar_Usuarios() {
	if (!perfil_Admin) return;
	mostrar_Indicadores();
	const texto = normalizar_Texto(txt_Buscar.value);
	const rol = cbo_Filtro_Rol.value;
	usuarios_Mostrados = lista_Usuarios.filter(u =>
		(!rol || u.rol === rol) && (!texto || normalizar_Texto(u.nombre + ' ' + u.correo).indexOf(texto) !== -1));

	if (!usuarios_Mostrados.length) {
		tabla_Usuarios.innerHTML = '<tr><td colspan="6" class="admin_Vacio">Ningún usuario coincide con la búsqueda.</td></tr>';
		return;
	}

	tabla_Usuarios.innerHTML = usuarios_Mostrados.map(function (u) {
		const es_Propio = u.id === perfil_Admin.uid;
		const avatar = u.foto_Url
			? '<img class="admin_Avatar" src="' + encodeURI(u.foto_Url) + '" alt="">'
			: '<span class="admin_Avatar">' + escapar_Texto((u.nombre || '?').charAt(0).toUpperCase()) + '</span>';
		const opciones = ['Cliente', 'Organizador', 'Administrador'].map(r =>
			'<option' + (r === u.rol ? ' selected' : '') + '>' + r + '</option>').join('');
		const correo = u.correo || '';
		const contacto = correo
			? '<a class="boton_Admin ' + (u.rol === 'Organizador' ? '' : 'secundario') + '" href="mailto:' + encodeURIComponent(correo) +
				'?subject=' + encodeURIComponent('Tickets Sadi') + '" title="Escribir a ' + escapar_Texto(correo) + '"><i class="bi bi-envelope"></i>Contactar</a>'
			: '';
		return '<tr>' +
			'<td><div class="admin_Evento">' + avatar + '<div><strong>' + escapar_Texto(u.nombre) + (es_Propio ? ' <small>(tú)</small>' : '') + '</strong>' +
				'<small>' + escapar_Texto(correo) + '</small></div></div></td>' +
			'<td><select class="form-select form-select-sm admin_Rol_Combo" onchange="cambiar_Rol(\'' + u.id + '\', this)"' +
				(es_Propio ? ' disabled title="No puedes cambiar tu propio rol"' : '') + '>' + opciones + '</select></td>' +
			'<td class="small">' + escapar_Texto(actividad_De(u)) + '</td>' +
			'<td>' + (u.puntos || 0).toLocaleString('es-CR') + '</td>' +
			'<td class="small text-nowrap">' + (u.fecha_Creacion ? u.fecha_Creacion.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }) : '-') + '</td>' +
			'<td class="admin_Acciones">' + contacto + '</td>' +
		'</tr>';
	}).join('');
}

function mostrar_Indicadores() {
	const por_Rol = r => lista_Usuarios.filter(u => u.rol === r);
	const hace_Semana = new Date(Date.now() - 7 * 86400000);
	const organizadores = por_Rol('Organizador');
	const clientes = por_Rol('Cliente');
	document.querySelector('#ind_Total').textContent = lista_Usuarios.length;
	document.querySelector('#ind_Nuevos').textContent =
		lista_Usuarios.filter(u => u.fecha_Creacion && u.fecha_Creacion.toDate() >= hace_Semana).length + ' nuevos esta semana';
	document.querySelector('#ind_Clientes').textContent = clientes.length;
	document.querySelector('#ind_Compradores').textContent = clientes.filter(u => compras_De(u.id).length).length + ' han comprado';
	document.querySelector('#ind_Organizadores').textContent = organizadores.length;
	document.querySelector('#ind_Activos').textContent = organizadores.filter(u => proximos_De(u.id).length).length + ' con eventos próximos';
	document.querySelector('#ind_Administradores').textContent = por_Rol('Administrador').length;
}

function cambiar_Rol(uid, combo) {
	const u = lista_Usuarios.find(x => x.id === uid);
	if (!u) return;
	const nuevo = combo.value;
	// quitarle el rol a un organizador con eventos próximos deja esos eventos sin quien los gestione
	const proximos = proximos_De(uid).length;
	if (u.rol === 'Organizador' && nuevo === 'Cliente' && proximos &&
		!confirm(u.nombre + ' tiene ' + proximos + ' evento(s) próximos. Si deja de ser Organizador, solo un Administrador podrá gestionarlos. ¿Continuar?')) {
		combo.value = u.rol;
		return;
	}
	if (nuevo === 'Administrador' && !confirm('¿Dar acceso total de Administrador a ' + u.nombre + '?')) {
		combo.value = u.rol;
		return;
	}
	combo.disabled = true;
	db.collection('usuarios').doc(uid).update({ rol: nuevo })
		.then(() => mostrar_Notificacion('Rol actualizado', u.nombre + ' ahora es ' + nuevo + '.', 'success'))
		.catch(function (error) { combo.value = u.rol; alert('No se pudo cambiar el rol: ' + error.message); })
		.finally(function () { combo.disabled = false; });
}

document.querySelector('#btn_Reporte_PDF').addEventListener('click', function () {
	const filtros = [];
	if (txt_Buscar.value.trim()) filtros.push('Búsqueda: ' + txt_Buscar.value.trim());
	if (cbo_Filtro_Rol.value) filtros.push('Rol: ' + cbo_Filtro_Rol.value);
	exportar_PDF('Reporte de usuarios',
		['Nombre', 'Correo', 'Rol', 'Actividad', 'Puntos'],
		usuarios_Mostrados.map(u => [u.nombre, u.correo, u.rol, actividad_De(u), (u.puntos || 0).toLocaleString('es-CR')]),
		'reporte_usuarios.pdf',
		(filtros.join(' · ') || 'Todos los usuarios') + ' · Total: ' + usuarios_Mostrados.length);
});
