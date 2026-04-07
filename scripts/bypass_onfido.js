/**
 * Maestro runScript — bypassa los challenges de Onfido vía servidor local.
 *
 * Llama a http://127.0.0.1:<bypassPort>/bypass-onfido?rut=<rut>
 * El servidor (run.js) hace las operaciones MongoDB necesarias.
 *
 * Variables requeridas (inyectadas por run.js con -e):
 *   rut        - RUT del usuario
 *   bypassPort - Puerto del servidor local (default: 9000)
 */

var rutParam = (typeof rut !== 'undefined') ? rut : null;
if (!rutParam) throw new Error('Variable "rut" no encontrada en el contexto de Maestro.');

var port = (typeof bypassPort !== 'undefined') ? bypassPort : '9000';

var response = http.get('http://127.0.0.1:' + port + '/bypass-onfido?rut=' + rutParam);

var result = JSON.parse(response.body);
if (result.error) {
  throw new Error('Error al bypassar Onfido: ' + result.error);
}

output.onfidoBypassed = 'true';
