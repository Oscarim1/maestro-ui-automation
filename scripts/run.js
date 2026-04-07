#!/usr/bin/env node

/**
 * Ejecuta un flujo Maestro inyectando variables obtenidas desde MongoDB.
 * Instala automáticamente el APK más reciente antes de cada ejecución.
 *
 * Prioridad del filtro de usuario:
 *   1. Argumento CLI:  node scripts/run.js flow.yaml '{"name":"foo"}'
 *   2. YAML env:       userFilter: '{"name":"foo"}'
 *   3. .env:           USER_FILTER={"name":"foo"}
 *   4. Sin filtro:     trae el primer documento de la colección
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), override: true });

const { execSync, spawn } = require('child_process');
const { readdirSync, statSync, readFileSync } = require('fs');
const http = require('http');
const path = require('path');
const yaml = require('js-yaml');
const { getUser, updateUser, getMachIdByRut, updateEmailByMachId, passAllChallenges, disconnect } = require('./db');

const [,, flow, rawFilter] = process.argv;

if (!flow) {
  console.error('Uso: node scripts/run.js <flow.yaml> [filtro JSON]');
  process.exit(1);
}

function getFilterFromYaml(flowPath) {
  const content = readFileSync(path.resolve(flowPath), 'utf8');
  // El YAML de Maestro usa '---' para separar la cabecera del flujo
  const header = content.split('---')[0];
  const parsed = yaml.load(header);
  return parsed?.env?.userFilter ? JSON.parse(parsed.env.userFilter) : null;
}

function resolveFilter() {
  if (rawFilter) return JSON.parse(rawFilter);
  const fromYaml = getFilterFromYaml(flow);
  if (fromYaml) return fromYaml;
  if (process.env.USER_FILTER) return JSON.parse(process.env.USER_FILTER);
  return {};
}

const APK_DIR = process.env.APK_DIR || path.resolve(__dirname, '../fastlane/release');

function getLatestApk(dir) {
  const apks = readdirSync(dir)
    .filter(f => f.endsWith('.apk'))
    .map(f => ({ name: f, mtime: statSync(path.join(dir, f)).mtime }))
    .sort((a, b) => b.mtime - a.mtime);

  if (apks.length === 0) throw new Error(`No se encontró ningún APK en: ${dir}`);
  return path.join(dir, apks[0].name);
}

const APP_ID = 'cl.bci.sismo.mach.automation';

function installApk(apkPath, env) {
  console.log(`Desinstalando ${APP_ID}...`);
  try {
    execSync(`adb uninstall ${APP_ID}`, { stdio: 'pipe', env });
  } catch {
    console.log('App no estaba instalada, continuando...');
  }

  console.log(`Instalando APK: ${path.basename(apkPath)}`);
  execSync(`adb install "${apkPath}"`, { stdio: 'inherit', env });
  console.log('APK instalado correctamente.\n');
}

(async () => {
  try {
    const javaHome = process.env.JAVA_HOME;
    const env = {
      ...process.env,
      JAVA_HOME: javaHome,
      PATH: `${javaHome}/bin:${process.env.PATH}`,
    };

    const apkPath = getLatestApk(APK_DIR);
    installApk(apkPath, env);

    const filter = resolveFilter();
    console.log(`Filtro de usuario: ${JSON.stringify(filter)}`);

    console.log('Conectando a MongoDB...');
    const user = await getUser('user', filter);

    const rut = user.accountRUT;
    if (!rut) throw new Error(`El documento no tiene campo 'accountRUT'. Campos disponibles: ${Object.keys(user).join(', ')}`);

    const pin = String(user.pin);
    if (pin.length !== 4) throw new Error(`El PIN debe tener 4 dígitos, se obtuvo: "${pin}"`);

    const newPin = String(Math.floor(Math.random() * 10000)).padStart(4, '0');

    console.log(`Obteniendo machId desde account-service para RUT: ${rut}`);
    const machId = await getMachIdByRut(rut);
    console.log(`machId obtenido: ${machId}`);

    const inboxName = `inbox${Date.now()}`;
    const inboxEmail = `${inboxName}@maildrop.cc`;
    console.log(`Email temporal generado: ${inboxEmail}`);
    await updateEmailByMachId(machId, inboxEmail);
    console.log(`Email actualizado en MongoDB para machId: ${machId}`);

    // Servidor HTTP local para que Maestro runScript pueda disparar operaciones MongoDB
    const BYPASS_PORT = 9000;
    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, `http://127.0.0.1`);
      if (req.method === 'GET' && url.pathname === '/bypass-all-challenges') {
        try {
          await passAllChallenges(url.searchParams.get('rut'));
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true }));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err.message }));
        }
      } else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise(resolve => server.listen(BYPASS_PORT, '127.0.0.1', resolve));
    console.log(`Servidor bypass challenges escuchando en http://127.0.0.1:${BYPASS_PORT}`);

    console.log(`PIN actual: ${pin} → Nuevo PIN generado: ${newPin}`);
    console.log(`RUT obtenido: ${rut}`);
    console.log(`Ejecutando: maestro test "${flow}"\n`);

    const exitCode = await new Promise((resolve) => {
      const proc = spawn('maestro', [
        'test', flow,
        '-e', `rut=${rut}`,
        '-e', `pin1=${pin[0]}`,
        '-e', `pin2=${pin[1]}`,
        '-e', `pin3=${pin[2]}`,
        '-e', `pin4=${pin[3]}`,
        '-e', `newPin1=${newPin[0]}`,
        '-e', `newPin2=${newPin[1]}`,
        '-e', `newPin3=${newPin[2]}`,
        '-e', `newPin4=${newPin[3]}`,
        '-e', `inbox=${inboxName}`,
        '-e', `email=${inboxEmail}`,
        '-e', `machId=${machId}`,
        '-e', `bypassPort=${BYPASS_PORT}`,
      ], { stdio: 'inherit', env });
      proc.on('close', resolve);
    });

    await new Promise(resolve => server.close(resolve));

    if (exitCode !== 0) throw new Error(`Maestro terminó con código ${exitCode}`);

    await updateUser('user', { _id: user._id }, { pin: newPin });
    console.log(`\nPIN actualizado en MongoDB: ${newPin}`);
    await disconnect();

  } catch (err) {
    await disconnect();
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
})();
