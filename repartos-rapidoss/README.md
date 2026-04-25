# Repartos Rápidos SAS — Frontend

Proyecto web estático listo para abrir en Visual Studio Code.

## Estructura

```
repartos-rapidoss/
├── index.html          ← App admin (Dashboard + Nuevo Envío)
├── rastreo.html        ← Página pública de rastreo para clientes
├── css/
│   ├── styles.css      ← Estilos del panel admin
│   └── rastreo.css     ← Estilos de la página pública
└── js/
    └── app.js          ← Lógica de navegación e interacciones
```

## Páginas

| Archivo | Descripción |
|---|---|
| `index.html` | Panel administrativo con Dashboard y Nuevo Envío |
| `rastreo.html` | Página pública de rastreo del cliente |

## Cómo abrir en VS Code

1. Abre VS Code
2. `Archivo > Abrir carpeta...` → selecciona esta carpeta
3. Instala la extensión **Live Server** (si no la tienes)
4. Click derecho sobre `index.html` → **Open with Live Server**

## Pantallas incluidas

- **Pantalla 1 — Nuevo Envío**: Formulario con stepper 3 pasos, remitente, destinatario y dimensiones del paquete
- **Pantalla 2 — Dashboard**: Métricas, tabla de envíos recientes con filtros, búsqueda y paginación
- **Pantalla 3 — Rastreo público**: Página para clientes con timeline de estado, mapa simulado y datos del repartidor

## Tecnologías

- HTML5 + CSS3 puro
- JavaScript vanilla (sin frameworks)
- Fuente: DM Sans + DM Mono (Google Fonts)
- Sin dependencias externas ni npm

---
*Wireframe implementado desde diseño de Repartos Rápidos SAS*
