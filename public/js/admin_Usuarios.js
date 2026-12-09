// =========================================================
// Tickets Sadi - Usuarios del área administrativa (Saray, solo Administrador)
// Dos listas separadas: Clientes y Organizadores, con su actividad real y contacto.
// Validaciones: nadie se cambia su propio rol; se confirma antes de dar el rol de
// Administrador; si a un Organizador con eventos próximos se le quita el rol, se avisa.
// =========================================================

var db = firebase.apps[0].firestore();

const txt_Buscar = document.querySelector('#txt_Buscar');
const tabla_Usuarios = document.querySelector('#tabla_Usuarios');

var perfil_Admin = null;
var rol_Elegido = 'Cliente';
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
		completar_Colecciones();
	}, function (error) {
		tabla_Usuarios.innerHTML = '<tr><td colspan="7" class="admin_Vacio text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
	});
	db.collection('eventos').onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Usuarios();
	});
	db.collection('compras').onSnapshot(function (consulta) {
		lista_Compras = consulta.docs.map(doc => doc.data());
		mostrar_Usuarios();
		completar_Colecciones();
	});
});

// pestañas Clientes / Organizadores
document.querySelectorAll('[data-rol]').forEach(function (boton) {
	boton.addEventListener('click', function () {
		rol_Elegido = boton.dataset.rol;
		document.querySelectorAll('[data-rol]').forEach(b => b.classList.toggle('activa', b === boton));
		document.querySelector('#titulo_Lista').textContent = rol_Elegido === 'Cliente' ? 'Clientes' : 'Organizadores';
		mostrar_Usuarios();
	});
});
txt_Buscar.addEventListener('input', mostrar_Usuarios);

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

// dinero que generaron las ventas de los eventos de un organizador
function ventas_De_Organizador(uid) {
	const ids = {};
	eventos_De(uid).forEach(ev => { ids[ev.id] = true; });
	return lista_Compras.filter(c => ids[c.evento_Id]).reduce((s, c) => s + (c.total || 0), 0);
}

function datos_Fila(u) {
	if (rol_Elegido === 'Organizador') {
		const pendientes = eventos_De(u.id).filter(ev => aprobacion_De(ev) === 'Pendiente').length;
		return {
			actividad: eventos_De(u.id).length + ' evento(s) · ' + proximos_De(u.id).length + ' próximo(s)' + (pendientes ? ' · ' + pendientes + ' por aprobar' : ''),
			dinero: ventas_De_Organizador(u.id)
		};
	}
	const compras = compras_De(u.id);
	const entradas = compras.reduce((s, c) => s + (c.cantidad || 0), 0);
	return {
		actividad: compras.length ? entradas + ' entrada(s) en ' + compras.length + ' compra(s)' : 'Sin compras',
		dinero: compras.reduce((s, c) => s + (c.total || 0), 0)
	};
}

function mostrar_Usuarios() {
	if (!perfil_Admin) return;
	document.querySelector('#num_Clientes').textContent = lista_Usuarios.filter(u => u.rol === 'Cliente').length;
	document.querySelector('#num_Organizadores').textContent = lista_Usuarios.filter(u => u.rol === 'Organizador').length;

	const organizador = rol_Elegido === 'Organizador';
	document.querySelector('#encabezado_Tabla').innerHTML = organizador
		? '<th>Organizador</th><th>Eventos</th><th>Ventas generadas</th><th>Rol</th><th>Registro</th><th></th>'
		: '<th>Cliente</th><th>Compras</th><th>Total gastado</th><th>Puntos</th><th>Rol</th><th>Registro</th><th></th>';

	const texto = normalizar_Texto(txt_Buscar.value);
	usuarios_Mostrados = lista_Usuarios.filter(u =>
		u.rol === rol_Elegido && (!texto || normalizar_Texto(u.nombre + ' ' + u.correo).indexOf(texto) !== -1));

	if (!usuarios_Mostrados.length) {
		tabla_Usuarios.innerHTML = '<tr><td colspan="7" class="admin_Vacio">' +
			(texto ? 'Nadie coincide con la búsqueda.' : organizador ? 'Todavía no hay organizadores. Puedes darle el rol a un cliente desde la pestaña Clientes.' : 'Todavía no hay clientes.') + '</td></tr>';
		return;
	}

	tabla_Usuarios.innerHTML = usuarios_Mostrados.map(function (u) {
		const datos = datos_Fila(u);
		const avatar = u.foto_Url
			? '<img class="admin_Avatar" src="' + encodeURI(u.foto_Url) + '" alt="">'
			: '<span class="admin_Avatar">' + escapar_Texto((u.nombre || '?').charAt(0).toUpperCase()) + '</span>';
		const opciones = ['Cliente', 'Organizador', 'Administrador'].map(r =>
			'<option' + (r === u.rol ? ' selected' : '') + '>' + r + '</option>').join('');
		const correo = u.correo || '';
		const contacto = correo
			? '<a class="boton_Admin ' + (organizador ? '' : 'secundario') + '" href="mailto:' + encodeURIComponent(correo) +
				'?subject=' + encodeURIComponent('Tickets Sadi') + '" title="Escribir a ' + escapar_Texto(correo) + '"><i class="bi bi-envelope"></i>Contactar</a>'
			: '';
		const apagado = !!u.deshabilitado;
		return '<tr' + (apagado ? ' class="admin_Usuario_Apagado"' : '') + '>' +
			'<td><div class="admin_Evento">' + avatar + '<div><strong>' + escapar_Texto(u.nombre) +
				(apagado ? ' <span class="admin_Estado rojo">Deshabilitada</span>' : '') + '</strong>' +
				'<small>' + escapar_Texto(correo) + '</small></div></div></td>' +
			'<td class="small">' + escapar_Texto(datos.actividad) + '</td>' +
			'<td class="text-nowrap">' + formato_Colones(datos.dinero) + '</td>' +
			(organizador ? '' : '<td>' + (u.puntos || 0).toLocaleString('es-CR') + '</td>') +
			'<td><select class="form-select form-select-sm admin_Rol_Combo" onchange="cambiar_Rol(\'' + u.id + '\', this)">' + opciones + '</select></td>' +
			'<td class="small text-nowrap">' + (u.fecha_Creacion ? u.fecha_Creacion.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }) : '-') + '</td>' +
			'<td class="admin_Acciones">' + contacto +
				'<button type="button" class="' + (apagado ? '' : 'borrar') + '" title="' + (apagado ? 'Habilitar cuenta' : 'Deshabilitar cuenta') + '" onclick="alternar_Cuenta(\'' + u.id + '\')">' +
				'<i class="bi ' + (apagado ? 'bi-person-check' : 'bi-person-slash') + '"></i></button></td>' +
		'</tr>';
	}).join('');
}

// DESHABILITAR: la persona ya no puede entrar, comprar ni publicar (sesion.js la saca
// y firestore.rules le bloquea las acciones). Sus datos y compras se conservan.
function alternar_Cuenta(uid) {
	const u = lista_Usuarios.find(x => x.id === uid);
	if (!u || uid === perfil_Admin.uid) return;
	const apagar = !u.deshabilitado;
	confirmar(apagar
		? u.nombre + ' no podrá entrar a Tickets Sadi, comprar entradas ni publicar en los murales. Sus compras se conservan.'
		: u.nombre + ' podrá volver a entrar y usar su cuenta normalmente.',
		{ titulo: apagar ? 'Deshabilitar cuenta' : 'Habilitar cuenta', boton: apagar ? 'Deshabilitar' : 'Habilitar', peligro: apagar })
		.then(function (ok) {
			if (!ok) return;
			db.collection('usuarios').doc(uid).update({ deshabilitado: apagar })
				.then(() => mostrar_Notificacion(apagar ? 'Cuenta deshabilitada' : 'Cuenta habilitada', u.nombre, 'success'))
				.catch(error => alert('No se pudo cambiar la cuenta: ' + error.message));
		});
}

function cambiar_Rol(uid, combo) {
	const u = lista_Usuarios.find(x => x.id === uid);
	if (!u) return;
	const nuevo = combo.value;
	if (uid === perfil_Admin.uid) { combo.value = u.rol; alert('No puedes cambiar tu propio rol.'); return; }

	let mensaje = u.nombre + ' pasará de ' + u.rol + ' a ' + nuevo + '.';
	let peligro = false;
	const proximos = proximos_De(uid).length;
	// quitarle el rol a un organizador con eventos próximos deja esos eventos sin quien los gestione
	if (u.rol === 'Organizador' && proximos) {
		mensaje += '\nTiene ' + proximos + ' evento(s) próximos: solo un Administrador podrá gestionarlos.';
		peligro = true;
	}
	if (nuevo === 'Administrador') {
		mensaje += '\nTendrá acceso total a la administración.';
		peligro = true;
	}
	confirmar(mensaje, { titulo: 'Cambiar rol', boton: 'Cambiar rol', peligro: peligro }).then(function (ok) {
		if (!ok) { combo.value = u.rol; return; }
		combo.disabled = true;
		db.collection('usuarios').doc(uid).update({ rol: nuevo })
			.then(() => mostrar_Notificacion('Rol actualizado', u.nombre + ' ahora es ' + nuevo + '.', 'success'))
			.catch(function (error) { combo.value = u.rol; alert('No se pudo cambiar el rol: ' + error.message); })
			.finally(function () { combo.disabled = false; });
	});
}

document.querySelector('#btn_Reporte_PDF').addEventListener('click', function () {
	const organizador = rol_Elegido === 'Organizador';
	exportar_PDF(organizador ? 'Reporte de organizadores' : 'Reporte de clientes',
		organizador ? ['Nombre', 'Correo', 'Eventos', 'Ventas generadas'] : ['Nombre', 'Correo', 'Compras', 'Total gastado', 'Puntos'],
		usuarios_Mostrados.map(function (u) {
			const d = datos_Fila(u);
			return organizador
				? [u.nombre, u.correo, d.actividad, formato_Colones(d.dinero, true)]
				: [u.nombre, u.correo, d.actividad, formato_Colones(d.dinero, true), (u.puntos || 0).toLocaleString('es-CR')];
		}),
		organizador ? 'reporte_organizadores.pdf' : 'reporte_clientes.pdf',
		(txt_Buscar.value.trim() ? 'Búsqueda: ' + txt_Buscar.value.trim() + ' · ' : '') + 'Total: ' + usuarios_Mostrados.length);
});

// La colección pública de cada perfil (usuarios/{uid}.coleccion_Eventos) se llena al comprar.
// Las compras hechas antes de que existiera ese campo se agregan aquí, una sola vez,
// cuando el Administrador abre esta página (solo él puede leer las compras de todos).
var colecciones_Revisadas = false;
function completar_Colecciones() {
	if (colecciones_Revisadas || !lista_Usuarios.length || !lista_Compras.length) return;
	colecciones_Revisadas = true;
	const por_Cliente = {};
	lista_Compras.forEach(function (c) {
		if (c.cliente_Uid && c.evento_Id) (por_Cliente[c.cliente_Uid] = por_Cliente[c.cliente_Uid] || new Set()).add(c.evento_Id);
	});
	Object.keys(por_Cliente).forEach(function (uid) {
		const u = lista_Usuarios.find(x => x.id === uid);
		if (!u) return;
		const faltan = [...por_Cliente[uid]].filter(id => (u.coleccion_Eventos || []).indexOf(id) === -1);
		if (!faltan.length) return;
		db.collection('usuarios').doc(uid).update({
			coleccion_Eventos: firebase.firestore.FieldValue.arrayUnion.apply(null, faltan)
		}).catch(function () { /* se intenta otra vez la próxima vez */ });
	});
}
