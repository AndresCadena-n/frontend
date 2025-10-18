document.addEventListener('DOMContentLoaded', () => {
    const page = window.location.pathname.split("/").pop();
    if (page === 'index.html' || page === '') {
        document.getElementById('login-form')?.addEventListener('submit', handleLogin);
    } else if (page === 'register.html') {
        document.getElementById('register-form')?.addEventListener('submit', handleRegister);
    } else if (page === 'dashboard.html') {
        initializeDashboard();
    }
});

// --- SIMULACIÓN DE BASE DE DATOS ---
function getDatabase() {
    const db = localStorage.getItem('payment_app_db');
    return db ? JSON.parse(db) : { users: [], services: getInitialServices() };
}
function saveDatabase(db) { localStorage.setItem('payment_app_db', JSON.stringify(db)); }
function getInitialServices() {
    return [
        { id: 1, categoria: "Energía", proveedor: "ElectriCo", servicio: "Luz Residencial", plan: "Básico", precio_mensual: 45000 },
        { id: 2, categoria: "Internet", proveedor: "FibraNet", servicio: "Fibra Óptica", plan: "100 Mbps", precio_mensual: 60000 },
        { id: 3, categoria: "Agua", proveedor: "AguaPura", servicio: "Agua Potable", plan: "Estándar", precio_mensual: 25000 },
    ];
}

// --- GESTIÓN DE USUARIOS ---
function handleRegister(event) {
    event.preventDefault();
    const [firstName, lastName, username, password] = ['firstName', 'lastName', 'username', 'password'].map(id => document.getElementById(id).value);
    if (!firstName || !lastName || !username || !password) {
        showNotification("Todos los campos son obligatorios.", "error"); return;
    }
    const db = getDatabase();
    if (db.users.find(u => u.username === username)) {
        showNotification(`El nombre de usuario '${username}' ya está en uso.`, "error"); return;
    }
    const newUser = {
        username, password, firstName, lastName,
        balance: 100000,
        payments: [], // Inicializar historiales
        recharges: []
    };
    db.users.push(newUser);
    saveDatabase(db);
    showNotification("¡Registro exitoso! Ahora puedes iniciar sesión.");
    setTimeout(() => { window.location.href = 'index.html'; }, 1500);
}

function handleLogin(event) {
    event.preventDefault();
    const [username, password] = ['username', 'password'].map(id => document.getElementById(id).value);
    if (!username || !password) { showNotification("Por favor, ingresa usuario y contraseña.", "error"); return; }
    const user = getDatabase().users.find(u => u.username === username && u.password === password);
    if (user) {
        sessionStorage.setItem('currentUser', JSON.stringify(user));
        window.location.href = 'dashboard.html';
    } else {
        showNotification("Usuario o contraseña incorrectos.", "error");
    }
}
function getCurrentUser() { return JSON.parse(sessionStorage.getItem('currentUser')); }
function handleLogout() {
    sessionStorage.removeItem('currentUser');
    window.location.href = 'index.html';
}

// --- LÓGICA DEL DASHBOARD ---
function initializeDashboard() {
    const currentUser = getCurrentUser();
    if (!currentUser) { window.location.href = 'index.html'; return; }

    // --- CONEXIÓN DE TODOS LOS BOTONES Y FORMULARIOS ---
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    document.getElementById('add-money-btn').addEventListener('click', handleAddMoney);
    document.getElementById('refresh-catalog-btn').addEventListener('click', fetchCatalog);
    document.getElementById('add-service-form').addEventListener('submit', handleAddService);
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.querySelectorAll('.history-content').forEach(c => c.classList.add('hidden'));
            document.getElementById(btn.dataset.target).classList.remove('hidden');
        });
    });

    // Carga inicial de datos del dashboard
    document.getElementById('user-display').textContent = `${currentUser.firstName} ${currentUser.lastName}`;
    updateBalanceDisplay();
    fetchCatalog();
    displayPaymentsHistory();
    displayRechargesHistory();
}

function updateBalanceDisplay() {
    const currentUser = getCurrentUser();
    if (currentUser) {
        document.getElementById('balance-display').textContent = `Saldo: $${new Intl.NumberFormat('es-CO').format(currentUser.balance)}`;
    }
}

function handleAddMoney() {
    const amountInput = document.getElementById('money-amount');
    const amount = parseInt(amountInput.value, 10);
    if (isNaN(amount) || amount <= 0) { showNotification("Por favor, ingresa un monto válido.", "error"); return; }
    
    const db = getDatabase();
    const currentUser = getCurrentUser();
    const userInDb = db.users.find(u => u.username === currentUser.username);
    
    userInDb.balance += amount;
    userInDb.recharges.push({ amount: amount, date: new Date().toISOString() }); 

    sessionStorage.setItem('currentUser', JSON.stringify(userInDb));
    saveDatabase(db);
    updateBalanceDisplay();
    displayRechargesHistory();
    showNotification(`$${new Intl.NumberFormat('es-CO').format(amount)} agregados a tu cuenta.`);
    amountInput.value = '';
}

function handleAddService(event) {
    event.preventDefault();
    const [service, provider, plan] = ['s-servicio', 's-proveedor', 's-plan'].map(id => document.getElementById(id).value);
    const price = parseInt(document.getElementById('s-precio').value, 10);

    if(!service || !provider || !plan || isNaN(price) || price <= 0) { showNotification("Todos los campos del servicio son requeridos.", "error"); return; }
    
    const db = getDatabase();
    db.services.push({ id: Date.now(), servicio: service, proveedor: provider, plan: plan, precio_mensual: price, categoria: "Personalizado" });
    saveDatabase(db);
    fetchCatalog();
    showNotification(`Servicio '${service}' agregado al catálogo.`);
    event.target.reset();
}

function handleDeleteService(serviceId) {
    if (!confirm('¿Estás seguro de que quieres eliminar este servicio del catálogo?')) return;

    const db = getDatabase();
    db.services = db.services.filter(s => s.id !== serviceId);
    saveDatabase(db);
    fetchCatalog();
    showNotification('Servicio eliminado exitosamente.');
}

// --- HISTORIALES ---
function displayPaymentsHistory() {
    const userInDb = getDatabase().users.find(u => u.username === getCurrentUser().username);
    const payments = userInDb.payments || [];
    const tableBody = document.querySelector('#payments-history tbody');
    tableBody.innerHTML = '';
    if (payments.length === 0) { tableBody.innerHTML = '<tr><td colspan="3">No hay pagos registrados.</td></tr>'; return; }
    payments.slice().reverse().forEach(p => {
        const row = tableBody.insertRow();
        row.innerHTML = `<td>${p.serviceName} (${p.plan})</td><td>$${new Intl.NumberFormat('es-CO').format(p.amount)}</td><td>${new Date(p.date).toLocaleString()}</td>`;
    });
}
function displayRechargesHistory() {
    const userInDb = getDatabase().users.find(u => u.username === getCurrentUser().username);
    const recharges = userInDb.recharges || [];
    const tableBody = document.querySelector('#recharges-history tbody');
    tableBody.innerHTML = '';
    if (recharges.length === 0) { tableBody.innerHTML = '<tr><td colspan="2">No hay recargas registradas.</td></tr>'; return; }
    recharges.slice().reverse().forEach(r => {
        const row = tableBody.insertRow();
        row.innerHTML = `<td>$${new Intl.NumberFormat('es-CO').format(r.amount)}</td><td>${new Date(r.date).toLocaleString()}</td>`;
    });
}

// --- LÓGICA DEL CATÁLOGO Y PAGOS (SIMULADA) ---
const dom = {
    catalogGrid: document.getElementById('catalog-grid'),
    catalogLoader: document.getElementById('catalog-loader'),
    statusCard: document.getElementById('status-card'),
    traceIdSpan: document.getElementById('trace-id'),
    statusTimeline: document.getElementById('status-timeline'),
    notification: document.getElementById('notification'),
};
let pollingInterval;

function showNotification(message, type = 'success') {
    if(!dom.notification) return;
    dom.notification.textContent = message;
    dom.notification.className = type;
    dom.notification.classList.add('show');
    setTimeout(() => { dom.notification.classList.remove('show'); }, 3000);
}

function fetchCatalog() {
    if (!dom.catalogLoader) return;
    dom.catalogLoader.classList.remove('hidden');
    dom.catalogGrid.classList.add('hidden');
    setTimeout(() => {
        const services = getDatabase().services;
        dom.catalogGrid.innerHTML = '';
        if (services.length === 0) { dom.catalogGrid.innerHTML = `<p>No hay servicios disponibles.</p>`; } 
        else {
            services.forEach(service => {
                const serviceCard = document.createElement('div');
                serviceCard.className = 'service-card';
                serviceCard.innerHTML = `
                    <strong>${service.servicio} - ${service.plan}</strong>
                    <span>${service.proveedor}</span>
                    <div class="price">$${new Intl.NumberFormat('es-CO').format(service.precio_mensual)}</div>
                    <div class="service-card-actions">
                        <button class="btn" onclick='startPayment(${JSON.stringify(service)})'>Pagar</button>
                        <button class="btn btn-danger" onclick='handleDeleteService(${service.id})'><i class="fa-solid fa-trash"></i></button>
                    </div>
                `;
                dom.catalogGrid.appendChild(serviceCard);
            });
        }
        dom.catalogLoader.classList.add('hidden');
        dom.catalogGrid.classList.remove('hidden');
    }, 500);
}

function startPayment(service) {
    const currentUser = getCurrentUser();
    const db = getDatabase();
    const userInDb = db.users.find(u => u.username === currentUser.username);

    if (userInDb.balance < service.precio_mensual) {
        showNotification("Saldo insuficiente para realizar este pago.", "error"); return;
    }
    
    userInDb.balance -= service.precio_mensual;
    const fakeTraceId = `sim-${Date.now()}`;
    userInDb.payments.push({ 
        serviceName: service.servicio, plan: service.plan, amount: service.precio_mensual, 
        date: new Date().toISOString(), traceId: fakeTraceId
    });

    sessionStorage.setItem('currentUser', JSON.stringify(userInDb));
    saveDatabase(db);
    updateBalanceDisplay();
    displayPaymentsHistory();
    showNotification(`Pago de $${new Intl.NumberFormat('es-CO').format(service.precio_mensual)} realizado.`);

    document.querySelectorAll('.service-card .btn').forEach(btn => btn.disabled = true);
    dom.statusCard.classList.remove('hidden');
    dom.statusTimeline.innerHTML = '<div style="display: flex; justify-content: center;"><div class="spinner"></div></div>';
    
    setTimeout(() => {
        dom.traceIdSpan.textContent = fakeTraceId;
        dom.statusTimeline.innerHTML = '';
        pollStatus(fakeTraceId);
    }, 500);
}

function addTimelineEntry(status, message, icon) {
    const entry = document.createElement('div');
    entry.className = 'timeline-item';
    const timestamp = new Date().toLocaleTimeString();
    entry.innerHTML = `<i class="fa-solid ${icon} status-${status}"></i> <div><strong>${message}</strong> <span class="text-secondary">- ${timestamp}</span></div>`;
    dom.statusTimeline.appendChild(entry);
}

function pollStatus(traceId) {
    if (pollingInterval) clearInterval(pollingInterval);
    let paymentState = 0;
    const states = ['INITIAL', 'IN_PROGRESS', 'FINISH'];
    const statusMap = {
        INITIAL: { text: "Pago Iniciado", icon: "fa-paper-plane" },
        IN_PROGRESS: { text: "Procesando Pago", icon: "fa-hourglass-half" },
        FINISH: { text: "Pago Exitoso", icon: "fa-check-circle" },
    };
    pollingInterval = setInterval(() => {
        if (paymentState >= states.length) {
            clearInterval(pollingInterval);
            document.querySelectorAll('.service-card .btn').forEach(btn => btn.disabled = false);
            return;
        }
        const currentStatus = states[paymentState];
        const statusInfo = statusMap[currentStatus];
        addTimelineEntry(currentStatus, statusInfo.text, statusInfo.icon);
        paymentState++;
    }, 3000);
}