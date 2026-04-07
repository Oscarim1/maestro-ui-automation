/**
 * Maestro runScript — confirma el email de MACH vía servidor local.
 *
 * Llama a http://127.0.0.1:<bypassPort>/confirm-email?machId=<machId>
 * El servidor (run.js) setea confirmedAt en email-verification-service.emails.
 *
 * Variables requeridas (inyectadas por run.js con -e):
 *   machId     - ID del usuario en MACH
 *   bypassPort - Puerto del servidor local (default: 9000)
 */

var machIdParam = (typeof machId !== 'undefined') ? machId : null;
if (!machIdParam) throw new Error('Variable "machId" no encontrada en el contexto de Maestro.');

var port = (typeof bypassPort !== 'undefined') ? bypassPort : '9000';

var response = http.get('http://127.0.0.1:' + port + '/confirm-email?machId=' + machIdParam);

var result = JSON.parse(response.body);
if (result.error) {
  throw new Error('Error al confirmar email: ' + result.error);
}

output.emailConfirmed = 'true';
