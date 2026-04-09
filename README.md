# Maestro - Automatización de Pruebas Móviles (MACH)

Framework de automatización UI para la app **MACHBANK**  usando [Maestro](https://maestro.mobile.dev/).

---

## Tabla de contenidos

1. [Requisitos previos](#1-requisitos-previos)
2. [Instalación de Maestro](#2-instalación-de-maestro)
3. [Configuración para iOS](#3-configuración-para-ios)
4. [Configuración para Android](#4-configuración-para-android)
5. [Estructura del proyecto](#5-estructura-del-proyecto)
6. [Arquitectura y patrones](#6-arquitectura-y-patrones)
7. [Cómo ejecutar las pruebas](#7-cómo-ejecutar-las-pruebas)
8. [Variables de entorno](#8-variables-de-entorno)
9. [Descripción de los flujos](#9-descripción-de-los-flujos)
10. [Troubleshooting](#troubleshooting)

---

## 1. Requisitos previos

| Herramienta | Versión mínima | Para qué |
|---|---|---|
| macOS | 12+ (Monterey) | Sistema operativo |
| Java (JDK) | 11+ | Requerido internamente por Maestro |
| Node.js | 18+ | Orquestador `run.js` |
| Xcode | 14+ | Pruebas en iOS Simulator |
| Android Studio | Any | Pruebas en emulador y dispositivo Android |
| idb | Latest | Conexión con dispositivos/simuladores iOS |

### Verificar Java

```bash
java -version
```

Si no está instalado:

```bash
brew install temurin
```

### Instalar dependencias Node.js

```bash
npm install
```

---

## 2. Instalación de Maestro

```bash
curl -Ls "https://get.maestro.mobile.dev" | bash
source ~/.zshrc
maestro --version
```

Para actualizar:

```bash
maestro update
```

---

## 3. Configuración para iOS

### 3.1 Instalar Xcode

Descarga desde la App Store o [developer.apple.com/xcode](https://developer.apple.com/xcode).

```bash
sudo xcodebuild -license accept
xcode-select --install
```

### 3.2 Instalar idb

```bash
brew tap facebook/fb
brew install idb-companion
pip3 install fb-idb
```

### 3.3 Iniciar el Simulador de iOS

```bash
xcrun simctl list devices
xcrun simctl boot <UDID>
open -a Simulator
```

---

## 4. Configuración para Android

### 4.1 Configurar ADB

Agrega a tu `~/.zshrc`:

```bash
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/platform-tools
```

```bash
source ~/.zshrc
adb version
```

### 4.2 Dispositivo físico Android

1. Activar **Opciones de desarrollador** (tocar "Número de compilación" 7 veces)
2. Activar **Depuración USB**
3. Conectar el dispositivo y aceptar el diálogo de autorización

```bash
adb devices   # debe aparecer como "device", no "offline"
```

---

## 5. Estructura del proyecto

```
new-workspace/
├── Account/
│   └── recovery_account.yaml          # Flujo: Recuperación de cuenta
├── Crédito de consumo/
│   ├── evaluation_screen_cc.yaml      # Flujo: Pantalla de evaluación de crédito
│   └── eliminacion_pantalla_oferta_cc.yaml  # Flujo: Eliminación pantalla oferta CC
├── scripts/
│   ├── run.js                         # Orquestador principal
│   ├── db.js                          # DAO — acceso a MongoDB
│   └── bypass_all_challenges.js       # runScript: bypasea challenges de autenticación
├── fastlane/
│   └── release/                       # APKs para instalar antes de cada ejecución
├── config.yaml                        # Suite de pruebas completa
├── .env                               # Variables de entorno (no commitear)
├── package.json
└── README.md
```

---

## 6. Arquitectura y patrones

Este proyecto combina tres patrones:

### Keyword-Driven Testing
Los flujos YAML usan keywords predefinidos de Maestro (`tapOn`, `inputText`, `assertVisible`). El test declara **qué hacer**, no cómo hacerlo. No hay Page Objects ni clases de pantalla.

### Orchestrator Pattern — `run.js`
El orquestador Node.js coordina el ciclo completo antes y después de cada ejecución:
1. Instala el APK más reciente desde `fastlane/release/`
2. Obtiene datos del usuario desde MongoDB (`automation-results`)
3. Obtiene el `machId` desde `account-service`
4. Actualiza el email del usuario en `email-verification-service` (inbox temporal Maildrop)
5. Levanta un HTTP server local (puerto 9000)
6. Lanza Maestro inyectando todas las variables via `-e`
7. Al finalizar, actualiza el PIN en MongoDB

### Sidecar Proxy — HTTP server local
Maestro corre en un sandbox de GraalVM sin acceso a MongoDB. El HTTP server actúa como proxy: los `runScript` del YAML hacen `http.get('localhost:9000/...')` para ejecutar operaciones de base de datos en tiempo real.

```
Maestro (sandbox GraalVM)
        │  http.get localhost:9000
        ▼
HTTP Server (run.js)  ──►  MongoDB (automation cluster)
```

### DAO — `db.js`
Encapsula toda la lógica de MongoDB detrás de funciones de negocio:

| Función | Base de datos | Descripción |
|---|---|---|
| `getUser(collection, filter)` | `automation-results` | Obtiene usuario de prueba |
| `updateUser(collection, filter, update)` | `automation-results` | Actualiza PIN post-test |
| `getMachIdByRut(rut)` | `account-service` | Resuelve machId desde RUT |
| `updateEmailByMachId(machId, email)` | `email-verification-service` | Cambia email a inbox temporal |
| `passAllChallenges(rut)` | `authentication-service` | Bypasea challenges Onfido vía DB |

### Feature-Based Organization
Las carpetas representan funcionalidades de negocio, no tipos de test ni pantallas:
- `Account/` → flujos del módulo de cuenta
- `Crédito de consumo/` → flujos del módulo de crédito

---

## 7. Cómo ejecutar las pruebas

### Usando el orquestador (recomendado para flujos con MongoDB)

El orquestador instala el APK, inyecta datos desde MongoDB y ejecuta el flow:

```bash
# Recuperación de cuenta
npm run recovery

# Suite completa
npm run suite
```

### Ejecutar directamente con Maestro (flujos sin MongoDB)

```bash
maestro test "Crédito de consumo/evaluation_screen_cc.yaml"
maestro test "Crédito de consumo/eliminacion_pantalla_oferta_cc.yaml"
```

### Especificar dispositivo (cuando hay varios conectados)

```bash
maestro --device <SERIAL_O_UDID> test Account/recovery_account.yaml
```

### Modo visual — Maestro Studio

```bash
maestro studio
```

Abre una interfaz en `http://localhost:9999` para inspeccionar la jerarquía de vistas e identificar elementos.

### Grabar video

```bash
maestro record Account/recovery_account.yaml
```

---

## 8. Variables de entorno

### `.env` (requerido)

```env
MONGO_URI=mongodb+srv://...            # Cluster automation-results (datos de usuario)
MONGO_DB=automation-results
AUTOMATION_MONGO_URI=mongodb+srv://... # Cluster automation (account-service, auth, email)
JAVA_HOME=/ruta/a/jdk
USER_FILTER={"name":"nombre-usuario"}  # Filtro por defecto para getUser
```

### Variables inyectadas por el orquestador a Maestro

| Variable | Origen | Descripción |
|---|---|---|
| `${rut}` | MongoDB | RUT del usuario de prueba |
| `${pin1..4}` | MongoDB | PIN actual (4 dígitos separados) |
| `${newPin1..4}` | Generado | Nuevo PIN aleatorio |
| `${machId}` | account-service | ID único del usuario en MACH |
| `${inbox}` | Generado | Nombre del inbox Maildrop temporal |
| `${email}` | Generado | Email completo (`inbox<ts>@maildrop.cc`) |
| `${bypassPort}` | run.js | Puerto del HTTP server local (9000) |
| `${code}` | YAML env | Código OTP de verificación (1234) |

### Sobreescribir variables en tiempo de ejecución

```bash
maestro test Account/recovery_account.yaml -e rut=12345678-9 -e code=5678
```

---

## 9. Descripción de los flujos

### `Account/recovery_account.yaml` — Recuperación de cuenta

Automatiza el flujo completo de recuperación de una cuenta MACH existente.

**Requiere:** orquestador (`npm run recovery`)

**Pasos:**
1. Instala APK y obtiene datos del usuario desde MongoDB (orquestador)
2. Actualiza el email del usuario a un inbox Maildrop temporal (orquestador)
3. Lanza la app con estado limpio
4. Navega a "Tengo cuenta" → ingresa RUT → toca "Continuar"
5. Toca "Iniciar recuperación" (`action_button`)
6. Espera 10 segundos para que el backend cree el documento de autenticación
7. Bypasea los challenges de Onfido directamente en MongoDB (`bypass_all_challenges.js`)
8. Challenge de teléfono: toca "Obtener código" → ingresa `${code}` (1234) → "Continuar"
9. Crea nuevo PIN (generado aleatoriamente por el orquestador)
10. Valida pantalla principal (`custom_nav_bottom_bar` + "Mi cuenta MACH")
11. Actualiza el PIN en MongoDB (orquestador)

**Mecanismo de bypass de challenges:**

El backend de MACH crea un documento en `authentication-service.authentications` con un array de challenges al tocar "Iniciar recuperación". El script `bypass_all_challenges.js` inserta los 3 challenges de Onfido (`request-automated-selfie`, `check-automated-selfie`, `get-result-automated-selfie`) como completados via HTTP server → MongoDB, antes de que la app los muestre.

---

### `Crédito de consumo/evaluation_screen_cc.yaml` — Evaluación de crédito

Navega a la pantalla de evaluación de crédito de consumo y verifica los elementos principales.

**Requiere:** sesión activa (ejecutar después de recuperación de cuenta)

**Pasos:**
1. Toca "Créditos de consumo"
2. Verifica botón `btn_simulate_your_loan`
3. Valida con IA que la pantalla de crédito esté visible
4. Toca el botón de simulación

---

### `Crédito de consumo/eliminacion_pantalla_oferta_cc.yaml` — Eliminación pantalla oferta

Verifica el flujo de acceso directo a la calculadora sin pasar por la pantalla de oferta.

**Caso de prueba:** Usuario elegible en Home toca acceso directo a créditos de consumo → se muestra lottie morado → redirige directo a calculadora (sin pantalla de oferta).

**Pasos:**
1. Toca "Créditos de consumo"
2. Valida con IA que se muestra el lottie morado de carga
3. Verifica pantalla de calculadora: "Simula tu crédito", monto pre-aprobado, "¿Cuánto necesitas?", "Continuar"
4. Toca "Continuar" y verifica selector de variables: cuotas, mes del primer pago, "Simular"

---

## Troubleshooting

### Error: `client.db is not a function`
`db.js` retorna el cliente raw, no la DB. Usar `ensureAutomationClient()` y luego `client.db('nombre-db')`.

### Error: `No se encontró documento en 'emails'`
Verificar que el `machId` existe en `email-verification-service.emails`. La base de datos correcta es `email-verification-service`, no `automation`.

### Error en runScript: `java.lang.Thread.sleep`
No disponible en el sandbox GraalVM de Maestro. Usar busy-wait:
```javascript
var end = Date.now() + ms;
while (Date.now() < end) {}
```

### Error: `response.statusCode` undefined en runScript
`http` de Maestro no expone `statusCode`. Verificar errores parseando el body: `JSON.parse(response.body).error`.

### Maestro no detecta el simulador iOS
```bash
idb list-targets
idb_companion --boot <UDID>
```

### Error: "No devices found" en Android
```bash
adb devices   # debe aparecer como "device", no "offline"
```

### Elemento no encontrado en pantalla
1. Abrir `maestro studio` para inspeccionar la jerarquía de vistas
2. Verificar que el texto o ID en el YAML coincida exactamente
3. Agregar `waitForAnimationToEnd` antes del `tapOn`

---

## Recursos

- [Documentación oficial de Maestro](https://maestro.mobile.dev/docs)
- [Referencia de comandos YAML](https://maestro.mobile.dev/api-reference)
- [Maestro Cloud](https://cloud.mobile.dev)
