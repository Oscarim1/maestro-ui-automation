/**
 * Maestro runScript — bypassa todos los challenges de recuperación vía servidor local.
 *
 * Marca como completados los challenges de phone, email y onfido directamente en MongoDB
 * (authentication-service.authentications) llamando al servidor Node.js local.
 *
 * Debe ejecutarse INMEDIATAMENTE después del tap en "Iniciar recuperación",
 * ya que es en ese momento cuando el backend crea el documento con los challenges.
 *
 * Variables requeridas (inyectadas por run.js con -e):
 *   rut        - RUT del usuario
 *   bypassPort - Puerto del servidor local (default: 9000)
 */

var rutParam = (typeof rut !== 'undefined') ? rut : null;
if (!rutParam) throw new Error('Variable "rut" no encontrada en el contexto de Maestro.');

var port = (typeof bypassPort !== 'undefined') ? bypassPort : '9000';

var response = http.get('http://127.0.0.1:' + port + '/bypass-all-challenges?rut=' + rutParam);

var result = JSON.parse(response.body);
if (result.error) {
  throw new Error('Error al bypassar challenges: ' + result.error);
}

output.challengesBypassed = 'true';
