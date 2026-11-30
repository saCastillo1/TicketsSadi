// =========================================================
// Tickets Sadi - Inicio de sesión (Saray)
// Método 1: correo y contraseña. Método 2 (adicional): cuenta de Google.
// Usa auth, asegurar_Perfil y volver_Despues_Login de sesion.js
// =========================================================

const form_Login = document.querySelector('#form_Login');
const txt_Email = document.querySelector('#txt_Email');
const txt_Contrasena = document.querySelector('#txt_Contrasena');
const btn_Ingresar = document.querySelector('#btn_Ingresar');
const btn_Google = document.querySelector('#btn_Google');

// MÉTODO 1: correo y contraseña
form_Login.addEventListener('submit', function (e) {
	e.preventDefault();
	btn_Ingresar.disabled = true;
	auth.signInWithEmailAndPassword(txt_Email.value.trim(), txt_Contrasena.value)
		.then(function () {
			volver_Despues_Login();
		})
		.catch(function (error) {
			alert('No se pudo iniciar sesión: ' + error.message);
			btn_Ingresar.disabled = false;
		});
});

// MÉTODO 2: Google. Si es la primera vez, se crea su perfil como cliente.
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
			alert('No se pudo iniciar sesión con Google: ' + error.message);
		});
});
