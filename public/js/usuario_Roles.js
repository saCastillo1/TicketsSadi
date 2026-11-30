// =========================================================
// Tickets Sadi - Usuarios y roles (Saray)
// Solo el administrador puede ver esta página y cambiar roles.
// Usa db, auth y usuario_Actual de sesion.js
// =========================================================

const tabla_Usuarios = document.querySelector('#tabla_Usuarios');
const cbo_Filtro_Rol = document.querySelector('#cbo_Filtro_Rol');

var lista_Usuarios = [];

// se espera a que haya sesión, porque las reglas no dejan leer usuarios sin iniciar sesión
auth.onAuthStateChanged(function (user) {
	if (!user) return;
	db.collection('usuarios').orderBy('nombre').onSnapshot(function (consulta) {
		lista_Usuarios = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Usuarios();
	}, function (error) {
		tabla_Usuarios.innerHTML = '<tr><td colspan="4" class="text-danger">Error al cargar: ' + error.message + '</td></tr>';
	});
});

cbo_Filtro_Rol.addEventListener('change', mostrar_Usuarios);

function mostrar_Usuarios() {
	const rol = cbo_Filtro_Rol.value;
	const filtrados = lista_Usuarios.filter(u => !rol || u.rol === rol);

	if (filtrados.length === 0) {
		tabla_Usuarios.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No hay usuarios para mostrar.</td></tr>';
		return;
	}

	const mi_Uid = auth.currentUser ? auth.currentUser.uid : '';
	tabla_Usuarios.innerHTML = filtrados.map(function (u) {
		// el administrador no puede cambiarse su propio rol (para no perder el acceso)
		const es_Propio = u.id === mi_Uid;
		const opciones = ['cliente', 'promotor', 'admin'].map(r =>
			'<option value="' + r + '"' + (r === u.rol ? ' selected' : '') + '>' + nombres_Roles[r] + '</option>').join('');
		return '<tr>' +
			'<td>' + escapar_Texto(u.nombre) + (es_Propio ? ' <span class="badge bg-secondary">usted</span>' : '') + '</td>' +
			'<td class="small">' + escapar_Texto(u.email) + '</td>' +
			'<td>' + (u.puntos || 0) + '</td>' +
			'<td><select class="form-select form-select-sm" onchange="cambiar_Rol(\'' + u.id + '\', this)"' +
				(es_Propio ? ' disabled' : '') + '>' + opciones + '</select></td>' +
		'</tr>';
	}).join('');
}

function cambiar_Rol(uid, combo) {
	combo.disabled = true;
	db.collection('usuarios').doc(uid).update({ rol: combo.value })
		.catch(function (error) {
			alert('No se pudo cambiar el rol: ' + error.message);
		})
		.finally(function () {
			combo.disabled = false;
		});
}
