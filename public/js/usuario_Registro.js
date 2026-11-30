// =========================================================
// Tickets Sadi - Registro de usuarios (Saray)
// Crea la cuenta en Authentication y su perfil en la colección "usuarios".
// Usa auth, asegurar_Perfil y volver_Despues_Login de sesion.js
// =========================================================

const form_Registro = document.querySelector('#form_Registro');
const txt_Nombre = document.querySelector('#txt_Nombre');
const txt_Email = document.querySelector('#txt_Email');
const txt_Contrasena = document.querySelector('#txt_Contrasena');
const btn_Registrar = document.querySelector('#btn_Registrar');
const btn_Google = document.querySelector('#btn_Google');

// MÉTODO 1: correo y contraseña
form_Registro.addEventListener('submit', function (e) {
	e.preventDefault();
	btn_Registrar.disabled = true;
	auth.createUserWithEmailAndPassword(txt_Email.value.trim(), txt_Contrasena.value)
		.then(function (credencial) {
			return asegurar_Perfil(credencial.user, txt_Nombre.value.trim());
		})
		.then(function () {
			alert('Cuenta creada correctamente');
			volver_Despues_Login();
		})
		.catch(function (error) {
			alert('No se pudo crear la cuenta: ' + error.message);
			btn_Registrar.disabled = false;
		});
});

// MÉTODO 2: Google (el nombre se toma de la cuenta de Google)
btn_Google.addEventListener('click', function () {
	const proveedor = new firebase.auth.GoogleAuthProvider();
	auth.signInWithPopup(proveedor)
		.then(function (resultado) {
			return asegurar_Perfil(resultado.user, resultado.user.displayName);
		})
		.then(function () {
			volver_Despues_Login();
		})
		.catch(function (error) {
			alert('No se pudo registrar con Google: ' + error.message);
		});
});
