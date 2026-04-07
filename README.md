# Maestro - Automatización de Pruebas Móviles (MACH)

Este proyecto contiene los flujos de automatización de pruebas UI para la aplicación móvil **MACH** (`cl.bci.sismo.mach.automation`) usando el framework [Maestro](https://maestro.mobile.dev/).

---

## Tabla de contenidos

1. [Requisitos previos](#1-requisitos-previos)
2. [Instalación de Maestro](#2-instalación-de-maestro)
3. [Configuración para iOS](#3-configuración-para-ios)
4. [Configuración para Android](#4-configuración-para-android)
5. [Estructura del proyecto](#5-estructura-del-proyecto)
6. [Cómo ejecutar las pruebas](#6-cómo-ejecutar-las-pruebas)
7. [Variables de entorno](#7-variables-de-entorno)
8. [Descripción de los flujos](#8-descripción-de-los-flujos)

---

## 1. Requisitos previos

Antes de instalar Maestro, asegúrate de tener lo siguiente instalado:

| Herramienta | Versión mínima | Para qué |
|---|---|---|
| macOS | 12+ (Monterey) | Sistema operativo |
| Java (JDK) | 11+ | Requerido internamente por Maestro |
| Xcode | 14+ | Pruebas en iOS Simulator |
| Android Studio | Any | Pruebas en emulador y dispositivo Android |
| idb | Latest | Conexión con dispositivos/simuladores iOS |

### Verificar Java

Maestro requiere Java para funcionar. Verifica si está instalado:

```bash
java -version
```

Si no está instalado, descárgalo desde [https://adoptium.net](https://adoptium.net) o instálalo con Homebrew:

```bash
brew install temurin
```

---

## 2. Instalación de Maestro

Instala Maestro usando el script oficial:

```bash
curl -Ls "https://get.maestro.mobile.dev" | bash
```

Luego recarga el shell para que el comando quede disponible:

```bash
source ~/.zshrc
# o si usas bash:
source ~/.bashrc
```

Verifica la instalación:

```bash
maestro --version
```

### Actualizar Maestro

Para actualizar a la versión más reciente:

```bash
maestro update
```

---

## 3. Configuración para iOS

### 3.1 Instalar Xcode

Descarga e instala **Xcode** desde la App Store o desde [https://developer.apple.com/xcode](https://developer.apple.com/xcode).

Acepta la licencia de Xcode:

```bash
sudo xcodebuild -license accept
```

Instala las herramientas de línea de comandos:

```bash
xcode-select --install
```

### 3.2 Instalar idb (iOS Device Bridge)

`idb` es necesario para que Maestro pueda comunicarse con simuladores y dispositivos iOS:

```bash
brew tap facebook/fb
brew install idb-companion
pip3 install fb-idb
```

### 3.3 Iniciar el Simulador de iOS

Abre el simulador desde Xcode:

- **Xcode → Open Developer Tool → Simulator**

O desde la línea de comandos, lista los simuladores disponibles:

```bash
xcrun simctl list devices
```

Inicia un simulador específico (reemplaza `<UDID>` con el ID del dispositivo que quieres usar):

```bash
xcrun simctl boot <UDID>
open -a Simulator
```

### 3.4 Instalar la app MACH en el simulador

Con el simulador corriendo, arrastra y suelta el archivo `.app` de MACH en la ventana del simulador, o usa:

```bash
xcrun simctl install booted /ruta/a/MACH.app
```

---

## 4. Configuración para Android

### 4.1 Instalar Android Studio

Descarga e instala Android Studio desde [https://developer.android.com/studio](https://developer.android.com/studio).

### 4.2 Configurar ADB

ADB (Android Debug Bridge) viene incluido con Android Studio. Agrégalo al PATH:

Edita tu `~/.zshrc` (o `~/.bashrc`) y agrega:

```bash
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/platform-tools
```

Recarga el shell:

```bash
source ~/.zshrc
```

Verifica que ADB esté disponible:

```bash
adb version
```

### 4.3 Crear y levantar un emulador Android

En Android Studio:

1. Ve a **Tools → Device Manager**
2. Haz clic en **Create Device**
3. Selecciona un modelo (ej: Pixel 6) y una versión de Android
4. Completa la configuración y haz clic en **Finish**
5. Inicia el emulador haciendo clic en el ícono de play ▶

O desde terminal:

```bash
# Listar emuladores disponibles
emulator -list-avds

# Iniciar un emulador
emulator -avd <nombre_del_avd>
```

### 4.4 Dispositivo físico Android

Para conectar un dispositivo Android físico:

1. En el dispositivo, ve a **Configuración → Acerca del teléfono** y toca **Número de compilación** 7 veces para activar las **Opciones de desarrollador**
2. Ve a **Opciones de desarrollador** y activa **Depuración USB**
3. Conecta el dispositivo con un cable USB
4. Acepta el cuadro de diálogo de autorización en el dispositivo
5. Verifica que ADB lo detecte:

```bash
adb devices
```

Deberías ver tu dispositivo listado como `device`.

### 4.5 Instalar la app MACH en Android

```bash
adb install /ruta/a/mach.apk
```

---

## 5. Estructura del proyecto

```
new-workspace/
├── README.md                              # Esta documentación
├── config.yaml                            # Punto de entrada: suite de pruebas completa
├── testAndroid.yaml                       # Flujo de recuperación de cuenta para Android (valores hardcodeados)
├── prueba.yaml                            # Flujo de prueba rápida (SMS)
├── prueba2.yaml                           # Flujo de prueba rápida (YouTube Music)
├── Account/
│   └── recovery_account.yaml             # Flujo: Recuperación y login de cuenta
├── Crédito de consumo/
│   └── evaluation_screen_cc.yaml         # Flujo: Pantalla de evaluación de crédito de consumo
└── .maestro/
    └── screenshots/                       # Capturas tomadas durante las ejecuciones
```

---

## 6. Cómo ejecutar las pruebas

Antes de ejecutar, asegúrate de que el simulador/emulador o dispositivo esté encendido y la app MACH instalada.

### Ejecutar la suite completa

```bash
maestro test config.yaml
```

Esto ejecuta en orden:
1. Flujo de recuperación de cuenta
2. Flujo de evaluación de crédito de consumo

### Ejecutar un flujo individual

```bash
# Recuperación de cuenta
maestro test Account/recovery_account.yaml

# Evaluación de crédito de consumo
maestro test "Crédito de consumo/evaluation_screen_cc.yaml"

# Flujo Android (valores hardcodeados)
maestro test testAndroid.yaml
```

### Especificar dispositivo (cuando hay varios conectados)

```bash
# iOS: usa el UDID del simulador
maestro --device <UDID> test config.yaml

# Android: usa el serial del dispositivo (de `adb devices`)
maestro --device <SERIAL> test config.yaml
```

### Ver la UI de Maestro Studio (modo visual)

```bash
maestro studio
```

Abre una interfaz web en `http://localhost:9999` donde puedes explorar la jerarquía de vistas de la app e inspeccionar elementos.

### Grabar video de la ejecución

```bash
maestro record config.yaml
```

---

## 7. Variables de entorno

Los flujos usan variables para datos sensibles o que cambian entre ejecuciones. Están definidas en la sección `env:` de cada archivo YAML y pueden sobreescribirse al momento de ejecutar.

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `${rut}` | `32326219-5` | RUT de la cuenta MACH de prueba |
| `${code}` | `1234` | Código de verificación OTP |

### Sobreescribir variables en tiempo de ejecución

```bash
maestro test Account/recovery_account.yaml -e rut=12345678-9 -e code=5678
```

---

## 8. Descripción de los flujos

### `Account/recovery_account.yaml`

Automatiza el flujo completo de **recuperación y login** de una cuenta MACH existente.

**Pasos:**
1. Lanza la app MACH con estado limpio
2. Toca **"Tengo cuenta"**
3. Ingresa el RUT en el campo de texto
4. Acepta los términos y condiciones
5. Selecciona la opción de recuperación: **"No me llega el correo de MACH"**
6. Omite la verificación por correo (**"Saltar mail"**)
7. Ingresa las respuestas a las preguntas de seguridad (secuencia: 1, 3, 7, 9)
8. Solicita y digita el código de verificación (`${code}`)
9. Crea el PIN de 4 dígitos: **1-7-3-9** (repetido dos veces)
10. Valida el login exitoso verificando la barra de navegación y la pantalla **"Mi cuenta MACH"**

---

### `Crédito de consumo/evaluation_screen_cc.yaml`

Automatiza la navegación hacia la **pantalla de evaluación de crédito de consumo**.

> **Nota:** Este flujo se ejecuta después de `recovery_account.yaml`, asumiendo que la sesión ya está iniciada.

**Pasos:**
1. Toca **"Créditos de consumo"** en el menú
2. Verifica que el botón "Simular tu crédito" esté visible
3. Valida con IA que la pantalla de crédito de consumo está siendo mostrada
4. Toca el botón de simulación del crédito

---

### `testAndroid.yaml`

Variante del flujo de recuperación de cuenta para **Android**, con los valores de RUT y código hardcodeados directamente en el YAML (sin variables).

**Diferencias con `recovery_account.yaml`:**
- No usa variables `${rut}` ni `${code}`; los valores están fijos en el archivo
- La secuencia de preguntas de seguridad es diferente: **4, 6, 6, 5**
- No tiene las validaciones finales (`assertVisible`)

---

## Troubleshooting

### Maestro no detecta el simulador iOS

Asegúrate de que `idb` esté instalado y corriendo:

```bash
idb list-targets
```

Si no aparece el simulador, intenta:

```bash
idb_companion --boot <UDID>
```

### Error: "No devices found"

- **iOS:** Verifica que el simulador esté abierto y en estado `Booted`
- **Android:** Ejecuta `adb devices` y confirma que el dispositivo/emulador aparezca como `device` (no `offline`)

### Maestro no encuentra elementos en pantalla

1. Abre **Maestro Studio** (`maestro studio`) para inspeccionar la jerarquía de vistas
2. Verifica que los textos o IDs en el YAML coincidan exactamente con los de la app
3. Agrega `waitForAnimationToEnd` antes del `tapOn` si la app tiene animaciones de carga

### La app no lanza en iOS

Verifica que el `appId` en el YAML coincida con el bundle ID de la app instalada:

```bash
xcrun simctl listapps booted | grep mach
```

---

## Recursos útiles

- [Documentación oficial de Maestro](https://maestro.mobile.dev/docs)
- [Referencia de comandos YAML](https://maestro.mobile.dev/api-reference)
- [Maestro Cloud](https://cloud.mobile.dev) — Ejecuta pruebas en la nube
