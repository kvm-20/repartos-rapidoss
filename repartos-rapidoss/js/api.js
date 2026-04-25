// =============================================
// Simulated Backend API — localStorage + ubicaciones
// POST /api/paquetes  |  GET /api/paquetes
// GET /api/paquetes/:id  |  PUT /api/paquetes/:id
// GET /api/repartidores/ubicaciones
// =============================================

const API = {

  // ── Auth ─────────────────────────────────
  async login(username, password) {
    if (username === 'admin' && password === 'admin') {
      const user = { id: 'U-001', role: 'admin', nombre: 'Administrador' };
      localStorage.setItem('rr_session', JSON.stringify(user));
      return user;
    }
    if (username === 'cliente' && password === 'cliente') {
      // Mock client that is the destinatario for packages with name "María Torres" or "Paula Ríos"
      const user = { id: 'U-002', role: 'cliente', nombre: 'María Torres', email: 'maria@ejemplo.com' };
      localStorage.setItem('rr_session', JSON.stringify(user));
      return user;
    }
    return null;
  },

  async logout() {
    localStorage.removeItem('rr_session');
  },

  async getCurrentUser() {
    return JSON.parse(localStorage.getItem('rr_session') || 'null');
  },

  // ── Inicializar datos mock ───────────────
  init() {
    if (!localStorage.getItem('rr_paquetes')) {
      const paquetesMock = [
        {
          id: 'PKT-0001', guia: 'RR-2025-0001',
          fechaCreacion: new Date(Date.now() - 12 * 60000).toISOString(),
          estado: 'En ruta',
          remitente: { nombre: 'Carlos López', telefono: '3001234567', direccion: 'Chapinero, Bogotá' },
          destinatario: { nombre: 'María Torres', telefono: '3117654321', direccion: 'Usaquén, Bogotá' },
          dimensiones: { peso: 2.5, largo: 30, ancho: 20, alto: 15, tipo: 'Documentos' },
          repartidorId: 'REP-001',
          historial: [
            { paso: 1, descripcion: 'Paquete recibido en bodega', hora: new Date(Date.now() - 120 * 60000).toLocaleTimeString(), lugar: 'Bodega Central', estado: 'completado' },
            { paso: 2, descripcion: 'Asignado al repartidor', hora: new Date(Date.now() - 60 * 60000).toLocaleTimeString(), lugar: 'Juan Pérez · Moto', estado: 'completado' },
            { paso: 3, descripcion: 'En camino a destino', hora: new Date(Date.now() - 12 * 60000).toLocaleTimeString(), lugar: 'Cra 15', estado: 'en_curso' }
          ]
        },
        {
          id: 'PKT-0002', guia: 'RR-2025-0002',
          fechaCreacion: new Date(Date.now() - 28 * 60000).toISOString(),
          estado: 'En bodega',
          remitente: { nombre: 'Ana Gómez', telefono: '3200000000', direccion: 'Kennedy, Bogotá' },
          destinatario: { nombre: 'Jorge Gómez', telefono: '3209876543', direccion: 'Suba, Bogotá' },
          dimensiones: { peso: 1.0, largo: 10, ancho: 10, alto: 10, tipo: 'Electrónico' },
          repartidorId: null,
          historial: [
            { paso: 1, descripcion: 'Paquete recibido en bodega', hora: new Date(Date.now() - 28 * 60000).toLocaleTimeString(), lugar: 'Bodega Central', estado: 'completado' }
          ]
        },
        {
          id: 'PKT-0003', guia: 'RR-2025-0003',
          fechaCreacion: new Date(Date.now() - 60 * 60000).toISOString(),
          estado: 'Entregado',
          remitente: { nombre: 'Luis Suarez', telefono: '3110000000', direccion: 'Teusaquillo, Bogotá' },
          destinatario: { nombre: 'Paula Ríos', telefono: '3156789012', direccion: 'Bosa, Bogotá' },
          dimensiones: { peso: 5.0, largo: 40, ancho: 30, alto: 20, tipo: 'Ropa' },
          repartidorId: 'REP-002',
          historial: [
            { paso: 1, descripcion: 'Paquete recibido en bodega', hora: new Date(Date.now() - 180 * 60000).toLocaleTimeString(), lugar: 'Bodega Central', estado: 'completado' },
            { paso: 2, descripcion: 'Asignado al repartidor', hora: new Date(Date.now() - 120 * 60000).toLocaleTimeString(), lugar: 'Carlos Mora · Bicicleta', estado: 'completado' },
            { paso: 3, descripcion: 'En camino a destino', hora: new Date(Date.now() - 80 * 60000).toLocaleTimeString(), lugar: 'Avenida 68', estado: 'completado' },
            { paso: 4, descripcion: 'Entregado', hora: new Date(Date.now() - 60 * 60000).toLocaleTimeString(), lugar: 'Bosa, Bogotá', estado: 'completado' }
          ]
        },
        {
          id: 'PKT-0004', guia: 'RR-2025-0004',
          fechaCreacion: new Date(Date.now() - 120 * 60000).toISOString(),
          estado: 'Incidencia',
          remitente: { nombre: 'Fernando Ruiz', telefono: '3120000000', direccion: 'La Candelaria, Bogotá' },
          destinatario: { nombre: 'Andrés Mora', telefono: '3104567890', direccion: 'Engativá, Bogotá' },
          dimensiones: { peso: 3.5, largo: 20, ancho: 20, alto: 20, tipo: 'Alimentos' },
          repartidorId: 'REP-003',
          historial: [
            { paso: 1, descripcion: 'Paquete recibido en bodega', hora: new Date(Date.now() - 180 * 60000).toLocaleTimeString(), lugar: 'Bodega Central', estado: 'completado' },
            { paso: 2, descripcion: 'Asignado al repartidor', hora: new Date(Date.now() - 150 * 60000).toLocaleTimeString(), lugar: 'Luis Parra · Moto', estado: 'completado' },
            { paso: 3, descripcion: 'Incidencia reportada', hora: new Date(Date.now() - 120 * 60000).toLocaleTimeString(), lugar: 'Engativá', estado: 'en_curso' }
          ]
        }
      ];
      localStorage.setItem('rr_paquetes', JSON.stringify(paquetesMock));
    }

    if (!localStorage.getItem('rr_repartidores')) {
      const repartidoresMock = [
        {
          id: 'REP-001', nombre: 'Juan Pérez', vehiculo: 'Moto', placa: 'BOG-123',
          iniciales: 'JP', color: 'green', activo: true, calificacion: 4.9, entregas: 247,
          ubicacionActual: { lat: 4.6351, lng: -74.0703, ultimaActualizacion: new Date().toISOString() }
        },
        {
          id: 'REP-002', nombre: 'Carlos Mora', vehiculo: 'Bicicleta', placa: 'BOG-456',
          iniciales: 'CM', color: 'teal', activo: true, calificacion: 4.7, entregas: 156,
          ubicacionActual: { lat: 4.6200, lng: -74.0850, ultimaActualizacion: new Date().toISOString() }
        },
        {
          id: 'REP-003', nombre: 'Luis Parra', vehiculo: 'Moto', placa: 'BOG-789',
          iniciales: 'LP', color: 'purple-dark', activo: true, calificacion: 4.5, entregas: 302,
          ubicacionActual: { lat: 4.6500, lng: -74.0600, ultimaActualizacion: new Date().toISOString() }
        }
      ];
      localStorage.setItem('rr_repartidores', JSON.stringify(repartidoresMock));
    }
  },

  // ── GET /api/paquetes ────────────────────
  async getPaquetes() {
    return JSON.parse(localStorage.getItem('rr_paquetes') || '[]');
  },

  // ── GET /api/repartidores ────────────────
  async getRepartidores() {
    return JSON.parse(localStorage.getItem('rr_repartidores') || '[]');
  },

  // ── GET /api/repartidores/ubicaciones ───
  async getRepartidoresUbicaciones() {
    const reps = await this.getRepartidores();
    // Simulate slight movement on each call
    return reps.filter(r => r.activo).map(r => ({
      id: r.id,
      nombre: r.nombre,
      vehiculo: r.vehiculo,
      iniciales: r.iniciales,
      color: r.color,
      lat: r.ubicacionActual.lat + (Math.random() - 0.5) * 0.002,
      lng: r.ubicacionActual.lng + (Math.random() - 0.5) * 0.002,
      ultimaActualizacion: new Date().toISOString()
    }));
  },

  // ── GET /api/paquetes/:id ────────────────
  async getPaquetePorGuia(guia) {
    const paquetes = await this.getPaquetes();
    return paquetes.find(p => p.guia === guia.trim().toUpperCase()) || null;
  },

  async getPaquetePorId(id) {
    const paquetes = await this.getPaquetes();
    return paquetes.find(p => p.id === id) || null;
  },

  // ── POST /api/paquetes ───────────────────
  async createPaquete(datos) {
    const paquetes = await this.getPaquetes();
    const guiaNum = String(Math.floor(Math.random() * 9000) + 1000).padStart(4, '0');
    const nuevoPaquete = {
      id: `PKT-${String(paquetes.length + 1).padStart(4, '0')}`,
      guia: `RR-2025-${guiaNum}`,
      fechaCreacion: new Date().toISOString(),
      estado: 'En bodega',
      remitente: datos.remitente,
      destinatario: datos.destinatario,
      dimensiones: datos.dimensiones,
      repartidorId: null,
      historial: [
        { paso: 1, descripcion: 'Paquete recibido en sistema', hora: new Date().toLocaleTimeString(), lugar: 'Registro online', estado: 'completado' }
      ]
    };
    paquetes.unshift(nuevoPaquete);
    localStorage.setItem('rr_paquetes', JSON.stringify(paquetes));
    return nuevoPaquete;
  },

  // ── PUT /api/paquetes/:id ────────────────
  async updatePaquete(id, cambios) {
    const paquetes = await this.getPaquetes();
    const idx = paquetes.findIndex(p => p.id === id);
    if (idx !== -1) {
      paquetes[idx] = { ...paquetes[idx], ...cambios };
      localStorage.setItem('rr_paquetes', JSON.stringify(paquetes));
      return paquetes[idx];
    }
    return null;
  }
};

// Inicializar al cargar el script
API.init();
