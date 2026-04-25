// =============================================
// app.js — Repartos Rápidos SAS — Admin Panel
// =============================================

// ── Variables globales de mapa ────────────
let mapFlota = null;
let mapRepartidores = null;
let marcadoresFlota = {};
let intervaloUbicaciones = null;
let paqueteSeleccionadoId = null;

// ── Auth & Initialization ─────────────────
function checkRoleAndRender(role) {
  const navs = document.querySelectorAll('.nav-item');
  navs.forEach(n => {
    if (role === 'cliente' && n.dataset.page !== 'mis-pedidos') {
      n.style.display = 'none';
    } else if (role !== 'cliente' && n.dataset.page === 'mis-pedidos') {
      n.style.display = 'none';
    }
  });
  navigate(role === 'cliente' ? 'mis-pedidos' : 'dashboard');
}

function doLogout() {
  API.logout().then(() => {
    window.location.href = 'login.html';
  });
}

// ── Navigation ────────────────────────────
function navigate(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const page = document.getElementById('page-' + pageId);
  if (page) page.classList.add('active');
  const navItem = document.querySelector(`[data-page="${pageId}"]`);
  if (navItem) navItem.classList.add('active');
  updateBreadcrumb(pageId);

  // Detener actualizaciones del mapa si salimos de la página donde se usa
  if (pageId !== 'dashboard' && pageId !== 'repartidores') {
    clearInterval(intervaloUbicaciones);
    intervaloUbicaciones = null;
  }
  if (pageId !== 'mis-pedidos' && window.intervaloCliente) {
    clearInterval(window.intervaloCliente);
    window.intervaloCliente = null;
  }

  if (pageId === 'dashboard')    loadDashboard();
  else if (pageId === 'paquetes')    loadPaquetes();
  else if (pageId === 'repartidores') loadRepartidores();
  else if (pageId === 'reportes')    loadReportes();
  else if (pageId === 'mis-pedidos') loadMisPedidos();
}

function updateBreadcrumb(pageId) {
  const labels = {
    'nuevo-envio': 'Nuevo Envío', 'dashboard': 'Dashboard',
    'paquetes': 'Paquetes', 'repartidores': 'Repartidores', 'reportes': 'Reportes',
    'mis-pedidos': 'Mis Pedidos'
  };
  const bc = document.getElementById('breadcrumb');
  if (bc) bc.innerHTML = `<a href="#">Inicio</a> / <a href="#">Envíos</a> / <span class="current">${labels[pageId] || pageId}</span>`;
}

// ── Chips / tipo contenido ────────────────
function selectChip(el) {
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
}

// ── Filtros ───────────────────────────────
function setFilter(btn, value) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  filterTable(value);
}

function filterTable(value) {
  document.querySelectorAll('tbody tr[data-estado]').forEach(row => {
    row.style.display = (value === 'todos' || row.dataset.estado === value) ? '' : 'none';
  });
}

// ── Búsqueda ──────────────────────────────
function searchTable(q) {
  const query = q.toLowerCase();
  document.querySelectorAll('tbody tr[data-estado]').forEach(row => {
    row.style.display = row.textContent.toLowerCase().includes(query) ? '' : 'none';
  });
}

// ── Utilidades ────────────────────────────
function timeSince(dateString) {
  const seconds = Math.floor((new Date() - new Date(dateString)) / 1000);
  if (seconds < 60) return 'hace unos segundos';
  const min = Math.floor(seconds / 60);
  if (min < 60) return `hace ${min} min`;
  return `hace ${Math.floor(min / 60)} horas`;
}

function estadoClass(estado) {
  const m = { 'En bodega': 'bodega', 'En ruta': 'ruta', 'Entregado': 'entregado', 'Incidencia': 'incidencia' };
  return m[estado] || 'bodega';
}

function colorPalette(inicial) {
  const c = { 'MT': ['--purple-bg', '--purple-dark'], 'JG': ['--amber-bg', '--amber'], 'PR': ['--teal-bg', '--teal'], 'AM': ['--coral-bg', '--coral'] };
  return c[inicial] || ['--purple-bg', '--purple-dark'];
}

// ── Exportar CSV ──────────────────────────
async function exportarCSV() {
  const paquetes = await API.getPaquetes();
  const rows = [['Guía', 'Remitente', 'Destinatario', 'Origen', 'Destino', 'Estado', 'Fecha']];
  paquetes.forEach(p => rows.push([
    p.guia, p.remitente.nombre, p.destinatario.nombre,
    p.remitente.direccion, p.destinatario.direccion,
    p.estado, new Date(p.fechaCreacion).toLocaleString()
  ]));
  const csv = rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'envios_repartos.csv'; a.click();
}

// ── Dashboard ─────────────────────────────
async function loadDashboard() {
  try {
    const paquetes = await API.getPaquetes();
    const hoy = paquetes.filter(p => new Date(p.fechaCreacion).toDateString() === new Date().toDateString()).length;
    const enRuta = paquetes.filter(p => p.estado === 'En ruta').length;
    const entregados = paquetes.filter(p => p.estado === 'Entregado').length;
    const incidencias = paquetes.filter(p => p.estado === 'Incidencia').length;

    if (document.getElementById('metric-hoy')) {
      document.getElementById('metric-hoy').innerText = hoy;
      document.getElementById('metric-ruta').innerText = enRuta;
      document.getElementById('metric-entregados').innerText = entregados;
      document.getElementById('metric-incidencias').innerText = incidencias;
    }

    await renderPaquetesTable('dashboard-tbody');
    if (document.getElementById('dashboard-count'))
      document.getElementById('dashboard-count').innerText = `${paquetes.length} registros en total`;

    // Iniciar mapa de flota
    await initMapaFlota();
  } catch (e) { console.error(e); }
}

// ── Mapa Flota (Dashboard) ─────────────────
async function initMapaFlota() {
  const el = document.getElementById('map-flota');
  if (!el || typeof L === 'undefined') return;

  if (!mapFlota) {
    mapFlota = L.map('map-flota', { zoomControl: true }).setView([4.6351, -74.0703], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '\u00a9 OpenStreetMap contributors', maxZoom: 19
    }).addTo(mapFlota);
  }

  // Fix size when container was hidden
  setTimeout(() => {
    if (mapFlota) mapFlota.invalidateSize();
  }, 200);

  await actualizarMarcadoresFlota();

  clearInterval(intervaloUbicaciones);
  intervaloUbicaciones = setInterval(actualizarMarcadoresFlota, 10000);
}

function crearIconoRepartidor(iniciales, color, size) {
  const s = size || 36;
  return L.divIcon({
    className: 'rr-marker',
    html: `<div style="
      background:${color};
      color:#fff;
      border-radius:50%;
      width:${s}px;
      height:${s}px;
      line-height:${s}px;
      text-align:center;
      font-size:${Math.round(s * 0.38)}px;
      font-weight:700;
      font-family:DM Sans,sans-serif;
      border:3px solid #fff;
      box-shadow:0 3px 10px rgba(0,0,0,0.35);
      cursor:pointer;
    ">${iniciales}</div>`,
    iconSize: [s, s],
    iconAnchor: [s / 2, s / 2],
    popupAnchor: [0, -(s / 2)]
  });
}

async function actualizarMarcadoresFlota() {
  if (!mapFlota) return;
  try {
    const ubicaciones = await API.getRepartidoresUbicaciones();
    const leyenda = document.getElementById('mapa-leyenda');
    let leyendaTexto = '';

    const colores = { 'JP': '#534AB7', 'CM': '#1D9E75', 'LP': '#D85A30' };

    ubicaciones.forEach(rep => {
      const color = colores[rep.iniciales] || '#534AB7';
      const popupContent = `<b>${rep.nombre}</b><br>${rep.vehiculo === 'Moto' ? '\uD83D\uDEF5' : '\uD83D\uDEB2'} ${rep.vehiculo}<br><small>\u00daltima actualizaci\u00f3n: ${new Date().toLocaleTimeString()}</small>`;

      if (marcadoresFlota[rep.id]) {
        marcadoresFlota[rep.id].setLatLng([rep.lat, rep.lng]);
        marcadoresFlota[rep.id].getPopup()?.setContent(popupContent);
      } else {
        const marker = L.marker([rep.lat, rep.lng], { icon: crearIconoRepartidor(rep.iniciales, color, 36) })
          .bindPopup(popupContent)
          .addTo(mapFlota);
        marcadoresFlota[rep.id] = marker;
      }
      leyendaTexto += `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px;"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${color}"></span>${rep.nombre} \u00b7 ${rep.vehiculo}</span>`;
    });

    if (leyenda) leyenda.innerHTML = `<span style="color:var(--text-muted)">\u00dalt. actualizaci\u00f3n: ${new Date().toLocaleTimeString()}</span> &nbsp;|&nbsp; ${leyendaTexto}`;
  } catch (e) { console.error(e); }
}

// ── Mapa Repartidores (p\u00e1gina) ─────────────
let marcadoresRepPage = [];

async function initMapaRepartidores() {
  const el = document.getElementById('map-repartidores');
  if (!el || typeof L === 'undefined') return;

  // Limpiar marcadores anteriores
  marcadoresRepPage.forEach(m => m.remove());
  marcadoresRepPage = [];

  if (!mapRepartidores) {
    mapRepartidores = L.map('map-repartidores', { zoomControl: true }).setView([4.6351, -74.0703], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '\u00a9 OpenStreetMap contributors', maxZoom: 19
    }).addTo(mapRepartidores);
  }

  // Necesario cuando el contenedor estaba oculto
  setTimeout(async () => {
    if (mapRepartidores) mapRepartidores.invalidateSize();

    const colores = { 'JP': '#534AB7', 'CM': '#1D9E75', 'LP': '#D85A30' };
    const bounds = [];

    try {
      const ubicaciones = await API.getRepartidoresUbicaciones();
      ubicaciones.forEach(rep => {
        const color = colores[rep.iniciales] || '#534AB7';
        const marker = L.marker([rep.lat, rep.lng], {
          icon: crearIconoRepartidor(rep.iniciales, color, 40)
        })
          .bindPopup(`<b>${rep.nombre}</b><br>${rep.vehiculo === 'Moto' ? '\uD83D\uDEF5' : '\uD83D\uDEB2'} ${rep.vehiculo}<br>Calificaci\u00f3n: \u2605 ${rep.calificacion || '4.8'}`, {
            className: 'rr-popup'
          })
          .addTo(mapRepartidores);
        marcadoresRepPage.push(marker);
        bounds.push([rep.lat, rep.lng]);
      });

      // Ajustar vista para ver todos los marcadores
      if (bounds.length > 0) {
        mapRepartidores.fitBounds(bounds, { padding: [60, 60], maxZoom: 14 });
      }
    } catch (e) { console.error(e); }
  }, 300);
}

// ── Tabla de paquetes (reutilizable) ──────
async function renderPaquetesTable(tbodyId) {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;
  try {
    const paquetes = await API.getPaquetes();
    const repartidores = await API.getRepartidores();
    tbody.innerHTML = '';

    paquetes.forEach(paquete => {
      const rep = repartidores.find(r => r.id === paquete.repartidorId);
      const ec = estadoClass(paquete.estado);
      const ini = paquete.destinatario.nombre.substring(0, 2).toUpperCase();
      const [bg, fg] = colorPalette(ini).map(v => `var(${v})`);

      let repHtml = `<span style="color:var(--text-muted);font-size:12px;font-style:italic">Sin asignar</span>`;
      if (rep) {
        repHtml = `
          <div class="flex gap-8" style="align-items:center">
            <div class="avatar avatar-sm" style="background:var(--${rep.color}-bg);color:var(--${rep.color})">${rep.iniciales}</div>
            <div>
              <div class="rep-name">${rep.nombre}</div>
              <div class="rep-placa">${rep.vehiculo} · ${rep.placa}</div>
            </div>
          </div>`;
      }

      const acciones = `
        <div class="flex gap-8">
          <button class="btn btn-sm btn-asignar" onclick="abrirModalAsignar('${paquete.id}')">Asignar</button>
          <button class="btn btn-sm btn-ver" onclick="abrirModalEstado('${paquete.id}')">Estado</button>
        </div>`;

      const tr = document.createElement('tr');
      tr.dataset.estado = ec;
      if (paquete.estado === 'Incidencia') tr.style.borderLeft = '3px solid var(--red)';
      tr.innerHTML = `
        <td class="td-guia">
          <div class="guia-num">${paquete.guia}</div>
          <div class="guia-time">${timeSince(paquete.fechaCreacion)}</div>
        </td>
        <td>
          <div class="destinatario-cell">
            <div class="avatar avatar-sm" style="background:${bg};color:${fg}">${ini}</div>
            <div class="dest-info">
              <div class="dest-name">${paquete.destinatario.nombre}</div>
              <div class="dest-tel">${paquete.destinatario.telefono}</div>
            </div>
          </div>
        </td>
        <td><span style="color:var(--text-muted)">${paquete.remitente.direccion.split(',')[0]}</span> → <strong>${paquete.destinatario.direccion.split(',')[0]}</strong></td>
        <td class="repartidor-cell">${repHtml}</td>
        <td><span class="badge badge-${ec}">${paquete.estado}</span></td>
        <td>${acciones}</td>`;
      tbody.appendChild(tr);
    });
  } catch (e) { console.error(e); }
}

// ── Paquetes page ─────────────────────────
async function loadPaquetes() {
  await renderPaquetesTable('paquetes-tbody');
}

// ── Repartidores page ─────────────────────
async function loadRepartidores() {
  const grid = document.getElementById('repartidores-grid');
  if (!grid) return;
  try {
    const repartidores = await API.getRepartidores();
    grid.innerHTML = '';
    repartidores.forEach(rep => {
      grid.innerHTML += `
        <div class="card card-body" style="display:flex;flex-direction:column;align-items:center;text-align:center;">
          <div class="avatar" style="width:64px;height:64px;font-size:24px;margin-bottom:12px;background:var(--${rep.color}-bg);color:var(--${rep.color});position:relative;">
            ${rep.iniciales}
            <div style="position:absolute;bottom:2px;right:2px;width:12px;height:12px;background:#1D9E75;border-radius:50%;border:2px solid white;"></div>
          </div>
          <div style="font-weight:600;font-size:16px;">${rep.nombre}</div>
          <div style="color:var(--text-muted);font-size:13px;margin-bottom:8px;">${rep.vehiculo} · ${rep.placa}</div>
          <div style="display:flex;gap:16px;margin-top:8px;border-top:1px solid var(--border);padding-top:12px;width:100%;justify-content:space-around;">
            <div>
              <div style="font-size:12px;color:var(--text-muted);">Calificación</div>
              <div style="font-weight:600;">★ ${rep.calificacion}</div>
            </div>
            <div>
              <div style="font-size:12px;color:var(--text-muted);">Entregas</div>
              <div style="font-weight:600;">${rep.entregas}</div>
            </div>
          </div>
        </div>`;
    });
    await initMapaRepartidores();
  } catch (e) { console.error(e); }
}

// ── Reportes page ─────────────────────────
async function loadReportes() {
  const content = document.getElementById('reportes-content');
  if (!content) return;
  try {
    const paquetes = await API.getPaquetes();
    const repartidores = await API.getRepartidores();
    const total = paquetes.length;
    const entregados = paquetes.filter(p => p.estado === 'Entregado').length;
    const enRuta = paquetes.filter(p => p.estado === 'En ruta').length;
    const bodega = paquetes.filter(p => p.estado === 'En bodega').length;
    const incidencias = paquetes.filter(p => p.estado === 'Incidencia').length;
    const tasa = total > 0 ? Math.round((entregados / total) * 100) : 0;

    content.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:24px;">
        <div style="text-align:center;padding:16px;background:var(--purple-bg);border-radius:10px;">
          <div style="font-size:28px;font-weight:700;color:var(--purple-dark)">${total}</div>
          <div style="font-size:12px;color:var(--text-muted)">Total envíos</div>
        </div>
        <div style="text-align:center;padding:16px;background:var(--teal-bg);border-radius:10px;">
          <div style="font-size:28px;font-weight:700;color:var(--teal)">${tasa}%</div>
          <div style="font-size:12px;color:var(--text-muted)">Tasa de entrega</div>
        </div>
        <div style="text-align:center;padding:16px;background:var(--amber-bg);border-radius:10px;">
          <div style="font-size:28px;font-weight:700;color:var(--amber)">${enRuta + bodega}</div>
          <div style="font-size:12px;color:var(--text-muted)">En proceso</div>
        </div>
        <div style="text-align:center;padding:16px;background:var(--red-bg);border-radius:10px;">
          <div style="font-size:28px;font-weight:700;color:var(--red)">${incidencias}</div>
          <div style="font-size:12px;color:var(--text-muted)">Incidencias</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
        <div>
          <h4 style="margin-bottom:12px;font-size:14px;font-weight:600;">Distribución por estado</h4>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${[['En bodega', bodega, '--amber'], ['En ruta', enRuta, '--purple-light'], ['Entregado', entregados, '--teal'], ['Incidencia', incidencias, '--red']]
        .map(([label, val, color]) => `
                <div style="display:flex;align-items:center;gap:10px;">
                  <div style="flex:1;font-size:13px;">${label}</div>
                  <div style="flex:2;background:#f0f0f5;border-radius:20px;height:8px;overflow:hidden;">
                    <div style="height:100%;width:${total > 0 ? Math.round(val / total * 100) : 0}%;background:var(${color});border-radius:20px;transition:width 0.5s;"></div>
                  </div>
                  <div style="font-size:13px;font-weight:600;width:30px;text-align:right;">${val}</div>
                </div>`).join('')}
          </div>
        </div>
        <div>
          <h4 style="margin-bottom:12px;font-size:14px;font-weight:600;">Flota activa</h4>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${repartidores.map(r => `
              <div style="display:flex;align-items:center;gap:10px;padding:10px;background:var(--bg);border-radius:8px;">
                <div class="avatar avatar-sm" style="background:var(--${r.color}-bg);color:var(--${r.color})">${r.iniciales}</div>
                <div style="flex:1;">
                  <div style="font-weight:500;font-size:13px;">${r.nombre}</div>
                  <div style="font-size:11px;color:var(--text-muted)">${r.vehiculo} · ${r.placa}</div>
                </div>
                <div style="font-size:12px;font-weight:600;color:var(--teal)">★ ${r.calificacion}</div>
              </div>`).join('')}
          </div>
        </div>
      </div>
      <div style="margin-top:20px;padding:14px;background:var(--purple-bg);border-radius:8px;font-size:12px;color:var(--purple-dark);">
        📊 Reporte generado el ${new Date().toLocaleString()} · Datos en tiempo real desde localStorage
      </div>`;
  } catch (e) { console.error(e); }
}

// ── MODALES ───────────────────────────────

function cerrarModal(id) {
  document.getElementById(id).style.display = 'none';
}

// Modal: Asignar repartidor
async function abrirModalAsignar(paqueteId) {
  paqueteSeleccionadoId = paqueteId;
  const paquete = await API.getPaquetePorId(paqueteId);
  if (!paquete) return;

  document.getElementById('modal-asignar-guia').innerText = `Guía: ${paquete.guia} · Destino: ${paquete.destinatario.direccion}`;
  const lista = document.getElementById('modal-repartidores-lista');
  const repartidores = await API.getRepartidores();

  lista.innerHTML = repartidores.map(rep => `
    <button onclick="confirmarAsignacion('${rep.id}')" style="display:flex;align-items:center;gap:12px;padding:12px 16px;border:1.5px solid var(--border);border-radius:10px;background:#fff;cursor:pointer;transition:all 0.15s;width:100%;font-family:'DM Sans',sans-serif;"
      onmouseover="this.style.borderColor='var(--purple)'" onmouseout="this.style.borderColor='var(--border)'">
      <div class="avatar avatar-sm" style="background:var(--${rep.color}-bg);color:var(--${rep.color})">${rep.iniciales}</div>
      <div style="text-align:left;flex:1;">
        <div style="font-weight:600;font-size:13px;">${rep.nombre}</div>
        <div style="font-size:12px;color:var(--text-muted);">${rep.vehiculo} · ${rep.placa} · ★ ${rep.calificacion}</div>
      </div>
      <span style="color:var(--purple);font-size:12px;font-weight:500;">Seleccionar →</span>
    </button>`).join('');

  const modal = document.getElementById('modal-asignar');
  modal.style.display = 'flex';
}

async function confirmarAsignacion(repId) {
  const rep = (await API.getRepartidores()).find(r => r.id === repId);
  const paquete = await API.getPaquetePorId(paqueteSeleccionadoId);
  if (!rep || !paquete) return;

  const nuevoHistorial = [
    ...paquete.historial,
    { paso: paquete.historial.length + 1, descripcion: `Asignado a ${rep.nombre}`, hora: new Date().toLocaleTimeString(), lugar: `${rep.vehiculo} · ${rep.placa}`, estado: 'completado' }
  ];

  await API.updatePaquete(paqueteSeleccionadoId, {
    estado: 'En ruta',
    repartidorId: repId,
    historial: nuevoHistorial
  });

  cerrarModal('modal-asignar');
  await loadDashboard();
  await loadPaquetes();
  mostrarToast(`✅ Paquete asignado a ${rep.nombre}`);
}

// Modal: Cambiar estado
async function abrirModalEstado(paqueteId) {
  paqueteSeleccionadoId = paqueteId;
  const paquete = await API.getPaquetePorId(paqueteId);
  if (!paquete) return;
  document.getElementById('modal-estado-guia').innerText = `Guía: ${paquete.guia} · Estado actual: ${paquete.estado}`;
  document.getElementById('modal-estado').style.display = 'flex';
}

async function aplicarEstado(nuevoEstado) {
  if (!paqueteSeleccionadoId) return;
  const paquete = await API.getPaquetePorId(paqueteSeleccionadoId);
  if (!paquete) return;

  const nuevoHistorial = [
    ...paquete.historial,
    { paso: paquete.historial.length + 1, descripcion: `Estado actualizado: ${nuevoEstado}`, hora: new Date().toLocaleTimeString(), lugar: 'Admin Panel', estado: nuevoEstado === 'Incidencia' ? 'en_curso' : 'completado' }
  ];

  await API.updatePaquete(paqueteSeleccionadoId, { estado: nuevoEstado, historial: nuevoHistorial });
  cerrarModal('modal-estado');
  await loadDashboard();
  await loadPaquetes();
  mostrarToast(`✅ Estado actualizado a: ${nuevoEstado}`);
}

// Toast notification
function mostrarToast(msg) {
  let toast = document.getElementById('toast-notification');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast-notification';
    toast.style.cssText = 'position:fixed;bottom:28px;right:28px;background:#1a1a2e;color:#fff;padding:12px 20px;border-radius:10px;font-size:13px;font-weight:500;z-index:9999;box-shadow:0 6px 20px rgba(0,0,0,0.3);transition:opacity 0.4s;';
    document.body.appendChild(toast);
  }
  toast.innerText = msg;
  toast.style.opacity = '1';
  setTimeout(() => { toast.style.opacity = '0'; }, 3000);
}

// ── Formulario Nuevo Envío ────────────────
async function submitForm() {
  const fields = document.querySelectorAll('#form-envio .form-control');
  let ok = true;
  fields.forEach(f => {
    const skip = f.value === '+57'; // Skip prefix fields
    if (!skip && !f.value.trim()) {
      f.style.borderColor = '#E24B4A';
      ok = false;
      setTimeout(() => f.style.borderColor = '', 2000);
    }
  });

  if (!ok) { mostrarToast('⚠️ Por favor completa todos los campos'); return; }

  const tipoActivo = document.querySelector('.chip.active');
  const datos = {
    remitente: {
      nombre: fields[0].value,
      telefono: `${fields[1].value}${fields[2].value}`,
      direccion: fields[3].value
    },
    destinatario: {
      nombre: fields[4].value,
      telefono: `${fields[5].value}${fields[6].value}`,
      direccion: fields[7].value
    },
    dimensiones: {
      peso: parseFloat(fields[8].value) || 0,
      largo: parseFloat(fields[9].value) || 0,
      ancho: parseFloat(fields[10].value) || 0,
      alto: parseFloat(fields[11].value) || 0,
      tipo: tipoActivo ? tipoActivo.innerText : 'Otro'
    }
  };

  try {
    const nuevo = await API.createPaquete(datos);
    mostrarToast(`✅ Envío creado · Guía: ${nuevo.guia}`);
    fields.forEach(f => { if (f.value !== '+57') f.value = ''; });
    navigate('dashboard');
  } catch (e) {
    console.error(e);
    mostrarToast('❌ Error al crear el paquete');
  }
}

// Cerrar modales al hacer clic fuera
document.addEventListener('click', function (e) {
  ['modal-asignar', 'modal-estado'].forEach(id => {
    const modal = document.getElementById(id);
    if (modal && e.target === modal) cerrarModal(id);
  });
});

// ── Auth & Role Logic ─────────────────────
async function checkAuthAndRender() {
  const user = await API.getCurrentUser();
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  document.getElementById('sidebar-name').innerText = user.nombre;
  document.getElementById('sidebar-role').innerText = user.role === 'admin' ? 'Administrador' : 'Cliente';
  document.getElementById('sidebar-avatar').innerText = user.role === 'admin' ? 'AD' : user.nombre.substring(0, 2).toUpperCase();

  checkRoleAndRender(user.role);
}

// ── Cliente: Mis Pedidos ──────────────────
let mapCliente = null;
let marcadorCliente = null;

async function loadMisPedidos() {
  const tbody = document.getElementById('cliente-tbody');
  if (!tbody) return;
  
  const user = await API.getCurrentUser();
  const todosPaquetes = await API.getPaquetes();
  // Filter by matching recipient name (simulating user linked packages)
  const misPaquetes = todosPaquetes.filter(p => p.destinatario.nombre === user.nombre || p.remitente.nombre === user.nombre);
  
  tbody.innerHTML = '';
  misPaquetes.forEach(p => {
    const ec = estadoClass(p.estado);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="td-guia"><div class="guia-num">${p.guia}</div><div class="guia-time">${new Date(p.fechaCreacion).toLocaleDateString()}</div></td>
      <td><strong>${p.destinatario.direccion.split(',')[0]}</strong></td>
      <td><span class="badge badge-${ec}">${p.estado}</span></td>
      <td><button class="btn btn-sm btn-outline" onclick="verDetalleCliente('${p.guia}')">Ver Rastreo</button></td>
    `;
    tbody.appendChild(tr);
  });
}

async function verDetalleCliente(guia) {
  const paquete = await API.getPaquetePorGuia(guia);
  if (!paquete) return;

  document.getElementById('cliente-detalle').style.display = 'flex';
  document.getElementById('cliente-guia').innerText = paquete.guia;
  
  const badge = document.getElementById('cliente-badge');
  const ec = estadoClass(paquete.estado);
  badge.className = `badge badge-${ec}`;
  badge.innerText = paquete.estado;

  // Timeline
  let tlHtml = '';
  (paquete.historial || []).forEach(item => {
    let stateClass = item.estado === 'completado' ? 'done' : item.estado === 'en_curso' ? 'active' : 'pending';
    let icon = item.estado === 'completado' ? '<div class="tl-dot"><span class="tl-check">✓</span></div>' : item.estado === 'en_curso' ? '<div class="tl-dot"><div class="tl-ring"></div></div>' : '<div class="tl-dot"></div>';
    let tag = item.estado === 'en_curso' ? '<span class="tl-tag">En curso</span> ' : '';
    tlHtml += `<div class="tl-item ${stateClass}">${icon}<div class="tl-body"><div class="tl-desc">${tag}${item.descripcion}</div><div class="tl-meta">${item.hora} · ${item.lugar}</div></div></div>`;
  });
  document.getElementById('cliente-timeline').innerHTML = tlHtml;

  // Map and Repartidor
  if (paquete.repartidorId) {
    const reps = await API.getRepartidores();
    const rep = reps.find(r => r.id === paquete.repartidorId);
    if (rep) {
      document.getElementById('cliente-rep-info').style.display = 'flex';
      document.getElementById('cliente-rep-nombre').innerText = rep.nombre;
      document.getElementById('cliente-rep-vehiculo').innerText = `${rep.vehiculo} · ${rep.placa} · ★ ${rep.calificacion}`;
      document.getElementById('cliente-rep-avatar').innerText = rep.iniciales;
      
      actualizarMapaCliente(paquete.repartidorId, rep);
      if (window.intervaloCliente) clearInterval(window.intervaloCliente);
      window.intervaloCliente = setInterval(() => actualizarMapaCliente(paquete.repartidorId, rep), 5000);
    }
  } else {
    document.getElementById('cliente-rep-info').style.display = 'none';
    if (window.intervaloCliente) clearInterval(window.intervaloCliente);
    document.getElementById('cliente-map').innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#888;">📦 Aún no asignado a repartidor</div>';
    mapCliente = null;
    marcadorCliente = null;
  }
}

async function actualizarMapaCliente(repId, repData) {
  const el = document.getElementById('cliente-map');
  if (!el || typeof L === 'undefined') return;

  const ubicaciones = await API.getRepartidoresUbicaciones();
  const ubi = ubicaciones.find(u => u.id === repId);
  if (!ubi) return;

  if (!mapCliente) {
    el.innerHTML = '';
    mapCliente = L.map('cliente-map', { zoomControl: false }).setView([ubi.lat, ubi.lng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OSMC' }).addTo(mapCliente);
    setTimeout(() => mapCliente.invalidateSize(), 200);
  }

  const icon = crearIconoRepartidor(ubi.iniciales, '#1D9E75', 36);
  if (marcadorCliente) {
    marcadorCliente.setLatLng([ubi.lat, ubi.lng]);
  } else {
    marcadorCliente = L.marker([ubi.lat, ubi.lng], { icon }).addTo(mapCliente);
  }
  mapCliente.setView([ubi.lat, ubi.lng]);
}

// ── Reiniciar datos de prueba ─────────────
function resetearDatos() {
  if (confirm('¿Reiniciar todos los datos de prueba?')) {
    localStorage.removeItem('rr_paquetes');
    localStorage.removeItem('rr_repartidores');
    API.init();
    mostrarToast('✅ Datos reiniciados');
    location.reload();
  }
}

// ── Init ──────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  checkAuthAndRender();
});
