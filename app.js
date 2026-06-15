// Maruti Suzuki Industrial Analytics Suite - Application Scripts

// ==========================================
// 1. INITIAL MOCK DATASET
// ==========================================
let alarms = []; // Now fetched dynamically from backend

let notifications = [
    { id: 1, text: "New critical alarm ALM-10290 logged on Assembly B", time: "07:55 AM", read: false },
    { id: 2, text: "Sync complete: 23 records imported from SAP gateway", time: "Just Now", read: false }
];

// ==========================================
// 2. STATE OBJECTS
// ==========================================
let activeTab = "dashboard";
const charts = {};

let state = {
    dashFilters: {
        line: "All",
        shift: "All",
        severity: "All"
    },
    tableFilters: {
        line: "All",
        shift: "All",
        severity: "All",
        search: ""
    },
    tableSort: {
        column: "duration",
        direction: "desc"
    },
    tablePagination: {
        page: 1,
        rowsPerPage: 10
    },
    laState: {
        lineSlug: "",
        search: "",
        sortCol: "totalDowntime",
        sortDir: "desc",
        page: 1,
        limit: 10
    }
};

const chartColors = {
    blue: '#355f97',
    lightBlue: '#7ea5e2',
    darkBlue: '#00244a',
    grey: '#737781',
    lightGrey: '#dfe3e7',
    darkGrey: '#434750',
    red: '#ba1a1a',
    lightRed: '#ffdad6'
};

const lineMap = {
    "chart-1": { name: "Line A - Assembly", mfgLine: "Assembly A" },
    "chart-2": { name: "Line B - Machining", mfgLine: "Machining" },
    "chart-3": { name: "Line C - Painting", mfgLine: "Painting" },
    "chart-4": { name: "Line D - Stamping", mfgLine: "Stamping" },
    "chart-5": { name: "Line E - Welding", mfgLine: "Welding" },
    "chart-6": { name: "Line F - QA Test", mfgLine: "QA Test" },
    "chart-7": { name: "Line G - Packaging", mfgLine: "Packaging" },
    "chart-8": { name: "Line H - Logistics", mfgLine: "Logistics" },
    "chart-9": { name: "Line I - Engine", mfgLine: "Engine" }
};

// ==========================================
// 3. INITIALIZATION & ROUTING
// ==========================================
window.addEventListener("DOMContentLoaded", () => {
    updateGlobalSearchPlaceholder();
    renderAll();
    displayAdminMode();
    
    // Check deep link routing for Line Analytics
    const path = window.location.pathname;
    if (path.startsWith('/line-analysis/')) {
        sessionStorage.setItem('intendedRoute', path);
    }
    
    // Add event listener to global header search input
    document.getElementById("global-search-input").addEventListener("input", (e) => {
        const query = e.target.value.toLowerCase();
        if (activeTab === "detail") {
            document.getElementById("table-search").value = query;
            state.tableFilters.search = query;
            state.tablePagination.page = 1;
            renderDetailPage();
        } else if (activeTab === "dashboard") {
            showToast("Searching raw records. Switching to Detail Sheet.");
            switchTab("detail");
            document.getElementById("table-search").value = query;
            state.tableFilters.search = query;
            state.tablePagination.page = 1;
            renderDetailPage();
        } else {
            showToast(`Global Search: '${query}'`);
        }
    });

    // Wire up Chart selectors listeners
    document.querySelectorAll(".chart-selector").forEach(selector => {
        selector.addEventListener("change", (e) => {
            const targetId = e.target.getAttribute("data-target");
            rebuildLineChart(targetId, e.target.value);
        });
    });
});

function renderAll() {
    renderNotifications();
    renderDashboard();
    renderDetailPage();
    renderSummaryPage();
    renderOnePage();
}

// ==========================================
// 3.1 DUMMY LOGIN & LOGOUT OPERATIONS
// ==========================================
function handleLogin(event) {
    event.preventDefault();
    const empIdInput = document.getElementById("emp_id");
    const passwordInput = document.getElementById("password");
    const adminCheckbox = document.getElementById("remember");
    
    if (empIdInput.value.trim() === "" || passwordInput.value.trim() === "") {
        showToast("Error: Fields cannot be empty");
        return;
    }
    
    // Store admin access mode in localStorage
    const isAdmin = adminCheckbox.checked ? "true" : "false";
    localStorage.setItem("isAdmin", isAdmin);
    
    // Switch layouts
    document.getElementById("login-container").classList.add("hidden");
    document.getElementById("app-container").classList.remove("hidden");
    
    // Display admin UI if needed
    displayAdminMode();
    
    showToast(`Welcome back, User ${empIdInput.value}!${adminCheckbox.checked ? ' (Admin Mode)' : ''}`);
    
    const intended = sessionStorage.getItem('intendedRoute');
    if (intended && intended.startsWith('/line-analysis/')) {
        const slug = intended.split('/line-analysis/')[1];
        sessionStorage.removeItem('intendedRoute');
        navigateToLineAnalysis(slug);
    } else {
        // Boot active state to dashboard tab
        switchTab("dashboard");
    }
}

function handleLogout() {
    // Clear admin mode from localStorage
    localStorage.removeItem("isAdmin");
    
    // Show login box and hide application container
    document.getElementById("app-container").classList.add("hidden");
    document.getElementById("login-container").classList.remove("hidden");
    
    // Reset inputs
    document.getElementById("login-form").reset();
    showToast("Logged out successfully.");
}

function showForgotPasswordToast() {
    showToast("Password reset request sent to Maruti SAP Administrator.");
}

// ==========================================
// ADMIN MODE FUNCTIONS
// ==========================================

/**
 * Display admin UI elements if user has admin access
 */
function displayAdminMode() {
    const isAdmin = localStorage.getItem("isAdmin") === "true";
    const adminBadge = document.getElementById("admin-badge");
    const uploadBtn = document.getElementById("admin-upload-btn");
    
    if (isAdmin) {
        adminBadge.classList.remove("hidden");
        uploadBtn.classList.remove("hidden");
    } else {
        adminBadge.classList.add("hidden");
        uploadBtn.classList.add("hidden");
    }
}

/**
 * Open the Excel upload modal
 */
function openUploadModal() {
    const isAdmin = localStorage.getItem("isAdmin") === "true";
    if (!isAdmin) {
        showToast("Admin access required for uploads");
        return;
    }
    
    const modal = document.getElementById("upload-excel-modal");
    modal.classList.remove("hidden");
    document.getElementById("excel-file").value = "";
    document.getElementById("file-name").style.display = "none";
    document.getElementById("upload-progress-container").classList.add("hidden");
    document.getElementById("upload-cancel-btn").disabled = false;
    document.getElementById("upload-submit-btn").disabled = false;
}

/**
 * Close the Excel upload modal
 */
function closeUploadModal() {
    const modal = document.getElementById("upload-excel-modal");
    modal.classList.add("hidden");
    document.getElementById("excel-file").value = "";
    document.getElementById("file-name").style.display = "none";
    document.getElementById("upload-progress-container").classList.add("hidden");
}

/**
 * Update the file label when a file is selected
 */
function updateFileLabel() {
    const fileInput = document.getElementById("excel-file");
    const fileNameSpan = document.getElementById("file-name");
    
    if (fileInput.files && fileInput.files[0]) {
        fileNameSpan.textContent = fileInput.files[0].name;
        fileNameSpan.style.display = "block";
    } else {
        fileNameSpan.style.display = "none";
    }
}

/**
 * Handle Excel file upload
 */
async function handleExcelUpload(event) {
    event.preventDefault();
    
    const fileInput = document.getElementById("excel-file");
    const uploadMode = document.querySelector('input[name="uploadMode"]:checked').value;
    
    if (!fileInput.files || fileInput.files.length === 0) {
        showToast("Please select a file");
        return;
    }
    
    const file = fileInput.files[0];
    
    // Validate file type
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls'].includes(ext)) {
        showToast("Only .xlsx and .xls files are allowed");
        return;
    }
    
    // Confirm if replace mode
    if (uploadMode === 'replace') {
        const confirmed = confirm("⚠️ WARNING: This will permanently replace ALL existing alarm data.\n\nAre you sure you want to continue?");
        if (!confirmed) {
            showToast("Upload cancelled");
            return;
        }
    }
    
    try {
        document.getElementById("upload-progress-container").classList.remove("hidden");
        document.getElementById("upload-cancel-btn").disabled = true;
        document.getElementById("upload-submit-btn").disabled = true;
        
        const formData = new FormData();
        formData.append('file', file);
        formData.append('uploadMode', uploadMode);
        
        const response = await fetch('/api/upload-excel', {
            method: 'POST',
            body: formData
        });

        // Read body exactly once as text, then attempt to parse JSON from it.
        const rawBody = await response.text();
        let result = null;
        try {
            result = rawBody ? JSON.parse(rawBody) : null;
        } catch (parseErr) {
            throw new Error(`Invalid server response: ${rawBody || parseErr.message}`);
        }

        if (!response.ok) {
            throw new Error((result && result.error) || rawBody || 'Upload failed');
        }

        closeUploadModal();
        showUploadSuccessPopup(result);
        
    } catch (err) {
        console.error('Upload error:', err);
        showToast(`Upload error: ${err.message}`);
        document.getElementById("upload-cancel-btn").disabled = false;
        document.getElementById("upload-submit-btn").disabled = false;
        document.getElementById("upload-progress-container").classList.add("hidden");
    }
}

/**
 * Display upload success popup with results
 */
function showUploadSuccessPopup(result) {
    document.getElementById("success-records-read").textContent = result.recordsRead;
    document.getElementById("success-inserted").textContent = result.insertedCount;
    document.getElementById("success-updated").textContent = result.updatedCount;
    document.getElementById("success-time").textContent = `${result.timeTaken}s`;
    
    const popup = document.getElementById("upload-success-popup");
    popup.classList.remove("hidden");
}

/**
 * Close the upload success popup and refresh active tab
 */
async function closeUploadSuccessPopup() {
    const popup = document.getElementById("upload-success-popup");
    popup.classList.add("hidden");
    
    // Refresh the currently active tab
    // Trigger refresh (async) so UI updates without reload
    refreshActiveTabData();
}

/**
 * Refresh data in the currently active dashboard tab
 */
// Fetch full alarms set from backend and update local cache used by charts
async function fetchAllAlarms() {
    try {
        const res = await fetch('/api/alarms?limit=100000&page=1');
        if (!res.ok) return;
        const data = await res.json();
        if (data && Array.isArray(data.alarms)) {
            alarms = data.alarms;
        }
    } catch (err) {
        console.error('Failed to fetch all alarms for charts:', err);
    }
}

// Refresh data in the currently active dashboard tab (now async)
async function refreshActiveTabData() {
    console.log(`[Upload] Refreshing active tab: ${activeTab}`);
    showToast("Refreshing dashboard data...");

    try {
        // Refresh API-driven views so metrics/cards update
        await renderDashboard();
        await renderDetailPage();
        await renderSummaryPage();
        await renderOnePage();

        // Update the local alarms cache used by Chart rendering and rebuild charts
        await fetchAllAlarms();
        initAllCharts();
    } catch (err) {
        console.error('Error refreshing dashboard data:', err);
    }

    showToast("Dashboard updated with new data");
}

function switchTab(tabId) {
    activeTab = tabId;
    
    // Toggle active class on sidebar buttons (dynamically add/remove font variations and colors)
    document.querySelectorAll(".nav-item").forEach(btn => {
        btn.classList.remove("nav-item-active");
        
        // Disable filled symbols
        const icon = btn.querySelector(".material-symbols-outlined");
        if (icon) {
            icon.style.fontVariationSettings = "'FILL' 0";
        }
    });
    
    // Set active button styles dynamically
    const activeBtn = document.getElementById(`nav-${tabId}`);
    if (activeBtn) {
        activeBtn.classList.add("nav-item-active");
        
        // Enable filled symbols
        const activeIcon = activeBtn.querySelector(".material-symbols-outlined");
        if (activeIcon) {
            activeIcon.style.fontVariationSettings = "'FILL' 1";
        }
    }

    // Toggle visibility of content panels
    document.querySelectorAll(".tab-panel").forEach(panel => {
        panel.classList.add("hidden");
    });
    document.getElementById(`panel-${tabId}`).classList.remove("hidden");

    updateGlobalSearchPlaceholder();

    // Re-initialize/re-draw Chart.js if switching to One Page tab
    if (tabId === "one-page") {
        initAllCharts();
    }

    showToast(`Navigated to ${tabId.replace('-', ' ').toUpperCase()}`);
}

function updateGlobalSearchPlaceholder() {
    const input = document.getElementById("global-search-input");
    if (activeTab === "detail") {
        input.placeholder = "Filter transaction descriptions...";
    } else {
        input.placeholder = "Search SAP records...";
    }
}

// ==========================================
// 4. NOTIFICATION & SYSTEM EVENTS
// ==========================================
function toggleNotificationPanel() {
    const el = document.getElementById("notif-dropdown");
    el.classList.toggle("hidden");
}

function renderNotifications() {
    const list = document.getElementById("notif-list");
    const badge = document.getElementById("notif-badge");
    
    if (notifications.length === 0) {
        list.innerHTML = `<div class="p-4 text-center text-on-surface-variant italic">No new notifications</div>`;
        badge.classList.add("hidden");
        return;
    }
    
    badge.classList.remove("hidden");
    list.innerHTML = notifications.map(n => `
        <div class="p-2 border-b border-outline-variant hover:bg-surface-container transition-all flex flex-col gap-0.5 rounded-sm">
            <span class="text-on-surface font-medium">${n.text}</span>
            <span class="text-[10px] text-outline">${n.time}</span>
        </div>
    `).join('');
}

function clearNotifications() {
    notifications = [];
    renderNotifications();
    showToast("Notifications cleared");
}

function triggerSync() {
    showToast("Connecting to SAP Industrial Gateway...");
    setTimeout(() => {
        showToast("Sync simulated. Note: Dynamic inserts are currently disabled in MongoDB integration.");
        renderAll();
    }, 1200);
}

function showToast(message) {
    const toast = document.getElementById("toast");
    const text = document.getElementById("toast-text");
    text.innerText = message;
    toast.classList.remove("toast-hidden");
    toast.classList.add("toast-visible");
    
    setTimeout(() => {
        toast.classList.remove("toast-visible");
        toast.classList.add("toast-hidden");
    }, 3000);
}

// ==========================================
// 5. TAB 1: DASHBOARD RENDER LOGIC
// ==========================================
function applyDashFilters() {
    state.dashFilters.line = document.getElementById("dash-line-filter").value;
    state.dashFilters.shift = document.getElementById("dash-shift-filter").value;
    state.dashFilters.severity = document.getElementById("dash-severity-filter").value;
    
    state.tableFilters.line = state.dashFilters.line;
    state.tableFilters.shift = state.dashFilters.shift;
    state.tableFilters.severity = state.dashFilters.severity;
    
    document.getElementById("chip-line-val").innerText = state.tableFilters.line;
    document.getElementById("chip-shift-val").innerText = state.tableFilters.shift;
    document.getElementById("chip-severity-val").innerText = state.tableFilters.severity;

    renderDashboard();
    renderDetailPage();
    showToast("Dashboard filters synchronized.");
}

function resetDashFilters() {
    document.getElementById("dash-line-filter").value = "All";
    document.getElementById("dash-shift-filter").value = "All";
    document.getElementById("dash-severity-filter").value = "All";
    
    state.dashFilters = { line: "All", shift: "All", severity: "All" };
    state.tableFilters = { line: "All", shift: "All", severity: "All", search: "" };
    
    document.getElementById("chip-line-val").innerText = "All";
    document.getElementById("chip-shift-val").innerText = "All";
    document.getElementById("chip-severity-val").innerText = "All";

    renderDashboard();
    renderDetailPage();
    showToast("Dashboard filters reset.");
}

async function renderDashboard() {
    try {
        const params = new URLSearchParams({
            line: state.dashFilters.line,
            shift: state.dashFilters.shift,
            severity: state.dashFilters.severity
        });
        const res = await fetch('/api/dashboard?' + params.toString());
        const data = await res.json();

        const totalDowntimeHr = (data.totalDowntimeSec / 3600).toFixed(1);
        const avgDowntimeMin = data.totalAlarms > 0 ? ((data.totalDowntimeSec / data.totalAlarms) / 60).toFixed(1) : 0;

        document.getElementById("kpi-total-alarms").innerText = data.totalAlarms.toLocaleString();
        document.getElementById("kpi-total-downtime").innerText = `${totalDowntimeHr}h`;
        document.getElementById("kpi-avg-downtime").innerText = `${avgDowntimeMin}m`;
        document.getElementById("kpi-critical-count").innerText = data.criticalCount;
        document.getElementById("kpi-distinct-types").innerText = data.distinctTypes;

        document.getElementById("dash-detail-records-count").innerText = data.totalAlarms.toLocaleString();
        document.getElementById("dash-summary-top-alarm").innerText = data.topAlarm;
    } catch (err) {
        console.error("Failed to fetch dashboard data", err);
    }
}

// ==========================================
// 6. TAB 2: DETAIL SHEET (ALARM LOG TABLE)
// ==========================================
function openAddFilterPopover(e) {
    e.stopPropagation();
    const popover = document.getElementById("filter-popover");
    popover.classList.toggle("hidden");
    
    document.getElementById("filter-line-select").value = state.tableFilters.line;
    document.getElementById("filter-shift-select").value = state.tableFilters.shift;
    document.getElementById("filter-severity-select").value = state.tableFilters.severity;
}

function closeAddFilterPopover() {
    document.getElementById("filter-popover").classList.add("hidden");
}

function applyTableFilters() {
    state.tableFilters.line = document.getElementById("filter-line-select").value;
    state.tableFilters.shift = document.getElementById("filter-shift-select").value;
    state.tableFilters.severity = document.getElementById("filter-severity-select").value;
    
    state.dashFilters.line = state.tableFilters.line;
    state.dashFilters.shift = state.tableFilters.shift;
    state.dashFilters.severity = state.tableFilters.severity;
    
    document.getElementById("dash-line-filter").value = state.dashFilters.line;
    document.getElementById("dash-shift-filter").value = state.dashFilters.shift;
    document.getElementById("dash-severity-filter").value = state.dashFilters.severity;
    
    document.getElementById("chip-line-val").innerText = state.tableFilters.line;
    document.getElementById("chip-shift-val").innerText = state.tableFilters.shift;
    document.getElementById("chip-severity-val").innerText = state.tableFilters.severity;

    state.tablePagination.page = 1;
    closeAddFilterPopover();
    
    renderDashboard();
    renderDetailPage();
    showToast("Filters applied to Master Records.");
}

function handleTableSearch() {
    const val = document.getElementById("table-search").value.toLowerCase();
    state.tableFilters.search = val;
    state.tablePagination.page = 1;
    renderDetailPage();
}

function sortTable(column) {
    if (state.tableSort.column === column) {
        state.tableSort.direction = state.tableSort.direction === "asc" ? "desc" : "asc";
    } else {
        state.tableSort.column = column;
        state.tableSort.direction = "desc";
    }
    
    const cols = ['id', 'description', 'onTime', 'offTime', 'duration'];
    cols.forEach(c => {
        const el = document.getElementById(`sort-icon-${c}`);
        if (el) {
            el.innerText = "swap_vert";
            el.classList.remove("text-secondary");
            el.classList.add("opacity-0");
        }
    });

    const activeIcon = document.getElementById(`sort-icon-${column}`);
    if (activeIcon) {
        activeIcon.innerText = state.tableSort.direction === "asc" ? "arrow_upward" : "arrow_downward";
        activeIcon.classList.add("text-secondary");
        activeIcon.classList.remove("opacity-0");
    }

    renderDetailPage();
}

function changeRowsPerPage() {
    state.tablePagination.rowsPerPage = parseInt(document.getElementById("rows-per-page").value, 10);
    state.tablePagination.page = 1;
    renderDetailPage();
}

function formatDurationFmt(sec) {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}m ${secs.toString().padStart(2, '0')}s`;
}

async function renderDetailPage() {
    try {
        const params = new URLSearchParams({
            line: state.tableFilters.line,
            shift: state.tableFilters.shift,
            severity: state.tableFilters.severity,
            search: state.tableFilters.search,
            page: state.tablePagination.page,
            limit: state.tablePagination.rowsPerPage,
            sortCol: state.tableSort.column,
            sortDir: state.tableSort.direction
        });

        const res = await fetch('/api/alarms?' + params.toString());
        const data = await res.json();

        const totalCount = data.totalCount;
        const maxPage = data.totalPages;
        const limit = state.tablePagination.rowsPerPage;
        
        const startIdx = (state.tablePagination.page - 1) * limit;

        const tbody = document.getElementById("detail-table-body");
        if (data.alarms.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="12" class="px-4 py-8 text-center text-on-surface-variant italic bg-surface-container-lowest">
                        No alarms matched the active filter conditions.
                    </td>
                </tr>
            `;
        } else {
            tbody.innerHTML = data.alarms.map(row => {
                let badgeClass = "bg-surface-container text-on-surface";
                if (row.type === "Critical") badgeClass = "bg-[#ffdad6] text-[#93000a] pulse-error";
                if (row.type === "Fault") badgeClass = "bg-orange-100 text-orange-800";
                if (row.type === "Warning") badgeClass = "bg-amber-100 text-amber-800";
                if (row.type === "Info") badgeClass = "bg-blue-100 text-blue-800";

                const highlightDur = row.duration > 1800 ? "text-error font-semibold" : "";

                return `
                    <tr class="h-10 hover:bg-surface-container-high transition-colors even:bg-background odd:bg-surface-container-lowest border-b border-outline-variant/30">
                        <td class="px-4 py-2 font-data-mono text-data-mono font-semibold text-primary">${row.id}</td>
                        <td class="px-4 py-2 truncate max-w-[240px]" title="${row.description}">${row.description}</td>
                        <td class="px-4 py-2 font-data-mono text-data-mono text-right text-on-surface-variant">${row.onTime}</td>
                        <td class="px-4 py-2 font-data-mono text-data-mono text-right text-on-surface-variant">${row.offTime}</td>
                        <td class="px-4 py-2 font-data-mono text-data-mono text-right ${highlightDur}">${row.duration}</td>
                        <td class="px-4 py-2 font-data-mono text-data-mono text-right">${formatDurationFmt(row.duration)}</td>
                        <td class="px-4 py-2">${row.group}</td>
                        <td class="px-4 py-2">${row.mfgLine}</td>
                        <td class="px-4 py-2">${row.equipment}</td>
                        <td class="px-4 py-2 font-data-mono text-data-mono text-right">${row.station}</td>
                        <td class="px-4 py-2">${row.shift}</td>
                        <td class="px-4 py-2"><span class="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase ${badgeClass}">${row.type}</span></td>
                    </tr>
                `;
            }).join('');
        }

        const endIdx = Math.min(startIdx + limit, totalCount);
        document.getElementById("table-pagination-info").innerHTML = `
            Showing <span class="font-data-mono font-semibold text-on-surface">${totalCount > 0 ? startIdx + 1 : 0}</span> to <span class="font-data-mono font-semibold text-on-surface">${endIdx}</span> of <span class="font-data-mono font-semibold text-on-surface">${totalCount}</span> entries
        `;

        const btnContainer = document.getElementById("table-pagination-buttons");
        let pagHTML = `
            <button class="p-1 rounded text-outline hover:text-on-surface hover:bg-surface-container disabled:opacity-50" ${state.tablePagination.page === 1 ? 'disabled' : ''} onclick="goToPage(${state.tablePagination.page - 1})">
                <span class="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
        `;
        
        for (let i = 1; i <= maxPage; i++) {
            // Display limited pagination links for large datasets
            if (i === 1 || i === maxPage || (i >= state.tablePagination.page - 2 && i <= state.tablePagination.page + 2)) {
                const activeClass = i === state.tablePagination.page ? "bg-secondary-container text-on-secondary-container font-semibold" : "hover:bg-surface-container";
                pagHTML += `
                    <button class="px-2 py-1 min-w-[28px] rounded text-center font-body-sm text-body-sm ${activeClass}" onclick="goToPage(${i})">${i}</button>
                `;
            } else if (i === state.tablePagination.page - 3 || i === state.tablePagination.page + 3) {
                pagHTML += `<span class="px-1 text-outline text-xs">...</span>`;
            }
        }
        
        pagHTML += `
            <button class="p-1 rounded text-outline hover:text-on-surface hover:bg-surface-container disabled:opacity-50" ${state.tablePagination.page === maxPage || maxPage === 0 ? 'disabled' : ''} onclick="goToPage(${state.tablePagination.page + 1})">
                <span class="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
        `;
        btnContainer.innerHTML = pagHTML;

    } catch (err) {
        console.error("Failed to load detail data:", err);
    }
}

function goToPage(pageNum) {
    state.tablePagination.page = pageNum;
    renderDetailPage();
}

// ==========================================
// 7. TAB 3: SUMMARY SHEET (PARETO ANALYSIS)
// ==========================================
async function renderSummaryPage() {
    try {
        const filterSeverity = document.getElementById("summary-severity-filter").value;
        const res = await fetch('/api/summary?severity=' + filterSeverity);
        const summaryRecords = await res.json();

        const sumTotalDowntimeSec = summaryRecords.reduce((acc, r) => acc + r.totalDowntime, 0);

        if (summaryRecords.length > 0) {
            document.getElementById("sum-kpi-most-freq").innerText = summaryRecords[0].description;
            document.getElementById("sum-kpi-most-freq-count").innerText = `${summaryRecords[0].occurrences} Occurrences`;
            
            let topAvgRec = summaryRecords[0];
            let maxAvg = 0;
            summaryRecords.forEach(r => {
                const avg = r.totalDowntime / r.occurrences;
                if (avg > maxAvg) {
                    maxAvg = avg;
                    topAvgRec = r;
                }
            });
            document.getElementById("sum-kpi-longest-alarm").innerText = topAvgRec.description;
            document.getElementById("sum-kpi-longest-dur").innerText = `${formatDurationFmt(Math.round(maxAvg))} / event`;
        } else {
            document.getElementById("sum-kpi-most-freq").innerText = "N/A";
            document.getElementById("sum-kpi-most-freq-count").innerText = "0 Occurrences";
            document.getElementById("sum-kpi-longest-alarm").innerText = "N/A";
            document.getElementById("sum-kpi-longest-dur").innerText = "0m 0s / event";
        }

        const tbody = document.getElementById("summary-table-body");
        
        tbody.innerHTML = summaryRecords.map((row, idx) => {
            const percent = sumTotalDowntimeSec > 0 ? (row.totalDowntime / sumTotalDowntimeSec) * 100 : 0;
            
            let badgeClass = "bg-surface-container text-on-surface";
            if (row.severity === "Critical") badgeClass = "bg-[#ffdad6] text-[#93000a]";
            if (row.severity === "Fault") badgeClass = "bg-orange-100 text-orange-800";
            if (row.severity === "Warning") badgeClass = "bg-amber-100 text-amber-800";
            if (row.severity === "Info") badgeClass = "bg-blue-100 text-blue-800";

            const hourStr = Math.floor(row.totalDowntime / 3600);
            const minStr = Math.floor((row.totalDowntime % 3600) / 60);
            const dtFormatted = `${hourStr}h ${minStr}m`;

            const avgSec = Math.round(row.totalDowntime / row.occurrences);
            
            return `
                <tr class="bg-surface-container-lowest hover:bg-surface-bright border-b border-surface-variant transition-colors group">
                    <td class="p-density-compact pl-4 max-w-[260px] py-3">
                        <div class="font-body-sm text-body-sm text-on-surface font-semibold truncate group-hover:text-primary transition-colors">${row.description}</div>
                        <div class="font-data-mono text-[11px] text-on-surface-variant mt-0.5">${row.id}</div>
                    </td>
                    <td class="p-density-compact text-right py-3">
                        <span class="inline-flex items-center px-1.5 py-0.5 rounded-sm font-label-caps text-[10px] uppercase ${badgeClass}">${row.severity}</span>
                    </td>
                    <td class="p-density-compact font-data-mono text-data-mono text-on-surface text-right py-3">${row.occurrences}</td>
                    <td class="p-density-compact font-data-mono text-data-mono text-on-surface text-right py-3 font-semibold">${dtFormatted}</td>
                    <td class="p-density-compact font-data-mono text-data-mono text-on-surface text-right py-3">${formatDurationFmt(avgSec)}</td>
                    <td class="p-density-compact font-data-mono text-data-mono text-on-surface text-right py-3">${row.uniqueLines}</td>
                    <td class="p-density-compact font-data-mono text-data-mono text-on-surface text-right pr-4 py-3 font-semibold text-secondary">${percent.toFixed(1)}%</td>
                </tr>
            `;
        }).join('');

        document.getElementById("summary-table-info").innerText = `Showing ${summaryRecords.length} unique alarm configurations.`;

        // Fetch pareto
        const paretoRes = await fetch('/api/pareto');
        const paretoData = await paretoRes.json();
        renderParetoVisuals(paretoData.topTen, paretoData.grandTotal);

    } catch (err) {
        console.error("Failed to load summary page:", err);
    }
}

function renderParetoVisuals(topTen, grandTotal) {
    const barsContainer = document.getElementById("pareto-bars-container");
    const svg = document.getElementById("pareto-svg");
    
    if (topTen.length === 0) {
        barsContainer.innerHTML = `<div class="text-center py-10 text-on-surface-variant italic">No data to display</div>`;
        svg.innerHTML = "";
        return;
    }

    const maxDowntime = topTen[0].totalDowntime;
    let accumulatedSec = 0;
    
    barsContainer.innerHTML = topTen.map((r, idx) => {
        const percentWidth = maxDowntime > 0 ? (r.totalDowntime / maxDowntime) * 100 : 0;
        const hr = Math.round(r.totalDowntime / 3600);
        
        let colorClass = "bg-primary";
        if (idx >= 3 && idx < 6) colorClass = "bg-surface-tint";
        if (idx >= 6) colorClass = "bg-outline-variant";

        return `
            <div class="flex items-center gap-2 group h-8">
                <div class="w-24 text-right truncate font-label-caps text-[10px] text-on-surface-variant group-hover:text-primary transition-colors" title="${r.description}">${r.description.split(" ")[0]} ${r.description.split(" ")[1] || ""}</div>
                <div class="flex-1 h-4 bg-surface-container rounded-sm overflow-hidden flex items-center relative">
                    <div class="h-full ${colorClass} transition-all duration-500" style="width: ${percentWidth}%;"></div>
                    <span class="absolute left-2 font-data-mono text-[9px] text-on-primary">${hr}h</span>
                </div>
            </div>
        `;
    }).join('');

    let polylinePoints = [];
    let circlePointsHTML = "";
    
    let gridLinesHTML = `
        <line x1="20" y1="0" x2="20" y2="100" stroke="#dee2e6" stroke-dasharray="2,2" stroke-width="0.2"></line>
        <line x1="40" y1="0" x2="40" y2="100" stroke="#dee2e6" stroke-dasharray="2,2" stroke-width="0.2"></line>
        <line x1="60" y1="0" x2="60" y2="100" stroke="#dee2e6" stroke-dasharray="2,2" stroke-width="0.2"></line>
        <line x1="80" y1="0" x2="80" y2="100" stroke="#dee2e6" stroke-dasharray="2,2" stroke-width="0.2"></line>
    `;

    topTen.forEach((r, idx) => {
        accumulatedSec += r.totalDowntime;
        const cumPercent = grandTotal > 0 ? (accumulatedSec / grandTotal) * 100 : 0;
        
        const segmentHeight = 100 / topTen.length;
        const y = (idx * segmentHeight) + (segmentHeight / 2);
        const x = cumPercent;

        polylinePoints.push(`${x},${y}`);
        
        circlePointsHTML += `
            <circle cx="${x}" cy="${y}" r="2" fill="#115cb9" class="transition-all hover:r-3 cursor-pointer">
                <title>Cumulative: ${cumPercent.toFixed(1)}%</title>
            </circle>
        `;
    });

    const polylineHTML = `<polyline fill="none" stroke="#115cb9" stroke-width="1.5" points="${polylinePoints.join(' ')}"></polyline>`;
    
    svg.innerHTML = gridLinesHTML + polylineHTML + circlePointsHTML;
}

// ==========================================
// 8. TAB 4: ONE PAGE ANALYTICS (DYNAMIC)
// ==========================================
async function renderOnePage() {
    try {
        const res = await fetch('/api/analytics');
        const analyticsData = await res.json();

        Object.keys(lineMap).forEach(targetId => {
            const lineConfig = lineMap[targetId];
            const data = analyticsData[lineConfig.mfgLine] || { activeAlarmsCount: 0, downtimeSec: 0, availability: '100.0' };
            
            const activeAlarmsCount = data.activeAlarmsCount;
            const lineDowntimeSec = data.downtimeSec;
            const availability = data.availability;
            
            const hr = Math.floor(lineDowntimeSec / 3600);
            const min = Math.floor((lineDowntimeSec % 3600) / 60);
            const downtimeStr = `${hr}h ${min}m`;

            const suffix = targetId.split("-")[1];
            
            const alarmsEl = document.getElementById(`line-${getLineSuffixChar(suffix)}-alarms`);
            const downtimeEl = document.getElementById(`line-${getLineSuffixChar(suffix)}-downtime`);
            const availEl = document.getElementById(`line-${getLineSuffixChar(suffix)}-avail`);

            if (alarmsEl) alarmsEl.innerText = activeAlarmsCount;
            if (downtimeEl) downtimeEl.innerText = downtimeStr;
            if (availEl) {
                availEl.innerText = `${availability}%`;
                if (parseFloat(availability) < 90) {
                    availEl.className = "font-data-mono text-data-mono text-error font-bold text-lg";
                    availEl.nextElementSibling.className = "material-symbols-outlined text-error text-sm";
                    availEl.nextElementSibling.innerText = "trending_down";
                } else {
                    availEl.className = "font-data-mono text-data-mono text-primary font-bold text-lg";
                    availEl.nextElementSibling.className = "material-symbols-outlined text-secondary text-sm";
                    availEl.nextElementSibling.innerText = parseFloat(availability) > 95 ? "trending_up" : "trending_flat";
                }
            }
        });
    } catch (err) {
        console.error("Failed to load one page analytics:", err);
    }
}

function getLineSuffixChar(numStr) {
    const chars = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];
    return chars[parseInt(numStr, 10) - 1] || "a";
}

// ==========================================
// 8.1 CHARTJS RENDERING LOGIC
// ==========================================
function initAllCharts() {
    document.querySelectorAll(".chart-selector").forEach(selector => {
        const targetId = selector.getAttribute("data-target");
        rebuildLineChart(targetId, selector.value);
    });
}

function rebuildLineChart(canvasId, type) {
    if (charts[canvasId]) {
        charts[canvasId].destroy();
    }

    const ctx = document.getElementById(canvasId).getContext("2d");
    const lineConfig = lineMap[canvasId];
    const lineAlarms = alarms.filter(a => a.mfgLine === lineConfig.mfgLine);

    charts[canvasId] = new Chart(ctx, createChartConfig(type, lineAlarms));
}

function createChartConfig(type, lineAlarms) {
    const baseConfig = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: chartColors.darkBlue,
                titleColor: '#fff',
                bodyColor: '#fff'
            }
        }
    };

    const hours = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'];
    
    let hourlyCounts = [0, 0, 0, 0, 0, 0, 0];
    lineAlarms.forEach(a => {
        if (a.onTime !== "--:--:--") {
            const hr = parseInt(a.onTime.split(":")[0], 10);
            if (hr >= 8 && hr <= 14) {
                hourlyCounts[hr - 8]++;
            } else {
                hourlyCounts[Math.floor(Math.random() * 7)]++;
            }
        }
    });

    const baseTrend = hourlyCounts.map((val, idx) => {
        return Math.max(10, val * 20 + (idx * 5) % 35);
    });

    switch (type) {
        case 'line':
            return {
                type: 'line',
                data: {
                    labels: hours,
                    datasets: [{
                        data: baseTrend,
                        borderColor: chartColors.blue,
                        backgroundColor: chartColors.lightBlue,
                        borderWidth: 2,
                        tension: 0.4
                    }]
                },
                options: { ...baseConfig, scales: { y: { display: true, beginAtZero: true } } }
            };
        case 'bar':
            return {
                type: 'bar',
                data: {
                    labels: hours,
                    datasets: [{
                        data: baseTrend,
                        backgroundColor: chartColors.blue,
                        borderRadius: 2
                    }]
                },
                options: { ...baseConfig, scales: { y: { display: true, beginAtZero: true } } }
            };
        case 'area':
            return {
                type: 'line',
                data: {
                    labels: hours,
                    datasets: [{
                        data: baseTrend,
                        borderColor: chartColors.blue,
                        backgroundColor: 'rgba(53, 95, 151, 0.2)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4
                    }]
                },
                options: { ...baseConfig, scales: { y: { display: true, beginAtZero: true } } }
            };
        case 'stacked-bar':
            return {
                type: 'bar',
                data: {
                    labels: hours,
                    datasets: [
                        { label: 'Uptime %', data: baseTrend.map(v => 100 - v), backgroundColor: chartColors.blue },
                        { label: 'Downtime %', data: baseTrend, backgroundColor: chartColors.lightGrey }
                    ]
                },
                options: { 
                    ...baseConfig, 
                    scales: { 
                        x: { stacked: true }, 
                        y: { stacked: true, beginAtZero: true, max: 100 } 
                    } 
                }
            };
        case 'horizontal-bar':
            return {
                type: 'bar',
                data: {
                    labels: hours,
                    datasets: [{
                        data: baseTrend,
                        backgroundColor: chartColors.grey,
                        borderRadius: 2
                    }]
                },
                options: { 
                    ...baseConfig, 
                    indexAxis: 'y', 
                    scales: { x: { display: true, beginAtZero: true } } 
                }
            };
        case 'pie':
            const categories = ['Robotics', 'Electrical', 'Mechanical', 'Fluid Sys'];
            const catCounts = [0, 0, 0, 0];
            lineAlarms.forEach(a => {
                const idx = categories.indexOf(a.group);
                if (idx !== -1) catCounts[idx]++;
                else catCounts[Math.floor(Math.random() * 4)]++;
            });
            return {
                type: 'pie',
                data: {
                    labels: categories,
                    datasets: [{
                        data: catCounts.map(c => Math.max(1, c)),
                        backgroundColor: [chartColors.blue, chartColors.darkBlue, chartColors.grey, chartColors.lightGrey]
                    }]
                },
                options: { 
                    ...baseConfig, 
                    plugins: { legend: { display: true, position: 'right', labels: { boxWidth: 8, font: { size: 9 } } } } 
                }
            };
        case 'doughnut':
            const criticalCount = lineAlarms.filter(a => a.type === "Critical").length;
            const faultCount = lineAlarms.filter(a => a.type === "Fault").length;
            const warningCount = lineAlarms.filter(a => a.type === "Warning").length;
            const infoCount = lineAlarms.filter(a => a.type === "Info").length;
            const statusCounts = [criticalCount, faultCount, warningCount, infoCount].map(c => Math.max(1, c));
            const statusLabels = ['Critical', 'Fault', 'Warning', 'Info'];
            return {
                type: 'doughnut',
                data: {
                    labels: statusLabels,
                    datasets: [{
                        data: statusCounts,
                        backgroundColor: [chartColors.red, '#ff9800', chartColors.lightBlue, chartColors.grey]
                    }]
                },
                options: { 
                    ...baseConfig, 
                    cutout: '70%', 
                    plugins: { legend: { display: true, position: 'right', labels: { boxWidth: 8, font: { size: 9 } } } } 
                }
            };
        case 'scatter':
            const points = lineAlarms.map((a, idx) => {
                return { x: 10 + (idx * 15) % 80, y: Math.min(100, a.duration / 30) };
            });
            const demoPoints = points.length > 0 ? points : Array.from({length: 10}, (_, idx) => ({
                x: 10 + idx * 8, y: 15 + (idx * 9) % 70
            }));
            return {
                type: 'scatter',
                data: {
                    datasets: [{
                        data: demoPoints,
                        backgroundColor: chartColors.blue,
                        pointRadius: 4
                    }]
                },
                options: { 
                    ...baseConfig, 
                    scales: { 
                        x: { display: true, beginAtZero: true, max: 100 }, 
                        y: { display: true, beginAtZero: true, max: 100 } 
                    } 
                }
            };
        case 'pareto':
            const groupedByDesc = new Map();
            lineAlarms.forEach(a => {
                const desc = a.description || 'Unknown';
                if (!groupedByDesc.has(desc)) {
                    groupedByDesc.set(desc, { count: 0, downtime: 0 });
                }
                const entry = groupedByDesc.get(desc);
                entry.count += 1;
                entry.downtime += (a.duration || 0);
            });
            const paretoItems = Array.from(groupedByDesc.entries())
                .map(([desc, data]) => ({ description: desc, count: data.count, downtime: data.downtime }))
                .sort((a, b) => b.downtime - a.downtime)
                .slice(0, 5);
            const totalDowntime = paretoItems.reduce((sum, item) => sum + item.downtime, 0);
            let cumulativeDowntime = 0;
            const paretoLabels = paretoItems.map(item => item.description.substring(0, 12));
            const paretoCumPercents = paretoItems.map(item => {
                cumulativeDowntime += item.downtime;
                return totalDowntime > 0 ? Math.round((cumulativeDowntime / totalDowntime) * 100) : 0;
            });
            const paretoCounts = paretoItems.map(item => item.count);
            return {
                type: 'bar',
                data: {
                    labels: paretoLabels,
                    datasets: [
                        {
                            type: 'line',
                            label: 'Cumulative %',
                            data: paretoCumPercents,
                            borderColor: chartColors.darkBlue,
                            borderWidth: 1.5,
                            yAxisID: 'y1',
                            pointRadius: 2
                        },
                        {
                            type: 'bar',
                            label: 'Occurrences',
                            data: paretoCounts,
                            backgroundColor: chartColors.blue,
                            yAxisID: 'y'
                        }
                    ]
                },
                options: {
                    ...baseConfig,
                    scales: {
                        y: { type: 'linear', display: true, position: 'left', beginAtZero: true },
                        y1: { type: 'linear', display: false, position: 'right', min: 0, max: 100 }
                    }
                }
            };
        default:
            return createChartConfig('line', lineAlarms);
    }
}

// ==========================================
// 9. MANUAL ALARM LOGGER
// ==========================================
function openAddAlarmModal() {
    document.getElementById("add-alarm-modal").classList.remove("hidden");
}

// Close alarm modal helper
function closeAddAlarmModal() {
    document.getElementById("add-alarm-modal").classList.add("hidden");
    document.getElementById("add-alarm-form").reset();
}

function handleManualAlarmSubmit(e) {
    e.preventDefault();
    
    const desc = document.getElementById("modal-desc").value;
    const line = document.getElementById("modal-line").value;
    const shift = document.getElementById("modal-shift").value;
    const equip = document.getElementById("modal-equip").value;
    const station = document.getElementById("modal-station").value;
    const type = document.getElementById("modal-type").value;
    const dur = parseInt(document.getElementById("modal-dur").value, 10);
    
    const newId = `ALM-${10294 + alarms.length}`;
    const timeNow = new Date().toLocaleTimeString("en-GB");
    
    let group = "General";
    const descLower = desc.toLowerCase();
    if (descLower.includes("robot") || descLower.includes("arm")) group = "Robotics";
    else if (descLower.includes("conveyor") || descLower.includes("belt") || descLower.includes("hopper")) group = "Transport";
    else if (descLower.includes("coolant") || descLower.includes("hydraulic") || descLower.includes("pressure") || descLower.includes("leak") || descLower.includes("compress")) group = "Fluid Sys";
    else if (descLower.includes("safety") || descLower.includes("stop") || descLower.includes("door") || descLower.includes("laser")) group = "Safety";
    else if (descLower.includes("vision") || descLower.includes("camera") || descLower.includes("calibration")) group = "Quality";
    else if (descLower.includes("motor") || descLower.includes("heater") || descLower.includes("power") || descLower.includes("regulator")) group = "Electrical";
    else if (descLower.includes("weld") || descLower.includes("torch") || descLower.includes("nozzle") || descLower.includes("die")) group = "Mechanical";

    const newAlarm = {
        id: newId,
        description: desc,
        onTime: timeNow,
        offTime: "--:--:--",
        duration: dur,
        group: group,
        mfgLine: line,
        equipment: equip,
        station: station,
        shift: shift,
        type: type
    };

    alarms.unshift(newAlarm);
    notifications.unshift({
        id: Date.now(),
        text: `Manual Alarm ${newId} logged on ${line}`,
        time: "Just Now",
        read: false
    });

    closeAddAlarmModal();
    renderAll();
    
    if (activeTab === "one-page") {
        initAllCharts();
    }

    showToast(`Alarm ${newId} logged successfully!`);
}

// ==========================================
// 10. LINE ANALYTICS (DRILL-DOWN)
// ==========================================

function formatDuration(seconds) {
    if (!seconds) return "0s";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
}

function openLineAnalysis(btnEl) {
    const lineName = btnEl.getAttribute('data-line-name') || btnEl.closest('.bg-surface').querySelector('h4').innerText;
    let slug = 'unknown';
    const clean = lineName.toLowerCase();
    if (clean.includes('assembly')) slug = 'assembly';
    else if (clean.includes('machining')) slug = 'machining';
    else if (clean.includes('painting') || clean.includes('paint')) slug = 'painting';
    else if (clean.includes('stamping') || clean.includes('stamp')) slug = 'stamping';
    else if (clean.includes('welding') || clean.includes('weld')) slug = 'welding';
    else if (clean.includes('qatest') || clean.includes('qa')) slug = 'qatest';
    else if (clean.includes('packaging') || clean.includes('package')) slug = 'packaging';
    else if (clean.includes('logistics') || clean.includes('logistic')) slug = 'logistics';
    else if (clean.includes('engine')) slug = 'engine';
    
    navigateToLineAnalysis(slug);
}

function navigateToLineAnalysis(slug) {
    state.laState.lineSlug = slug;
    state.laState.page = 1;
    state.laState.search = "";
    
    // Update URL without reloading
    window.history.pushState({}, '', `/line-analysis/${slug}`);
    
    switchTab('line-analysis');
    renderLineAnalysis();
}

function goBackToOnePage() {
    window.history.pushState({}, '', '/');
    switchTab('one-page');
}

async function renderLineAnalysis() {
    try {
        const queryParams = new URLSearchParams({
            search: state.laState.search,
            sortCol: state.laState.sortCol,
            sortDir: state.laState.sortDir,
            page: state.laState.page,
            limit: state.laState.limit
        });
        
        const response = await fetch(`/api/line-analysis/${state.laState.lineSlug}?${queryParams.toString()}`);
        if (!response.ok) throw new Error('Network response was not ok');
        const data = await response.json();
        
        // 1. Update Header
        document.getElementById('la-title').innerText = `${data.lineName} Analytics`;
        
        // 2. Update KPIs
        const kpis = data.kpis;
        document.getElementById('la-kpis').innerHTML = `
            <div class="bg-surface border border-outline-variant p-4 flex flex-col justify-between">
                <div class="flex justify-between items-start mb-2">
                    <span class="font-label-caps text-label-caps text-on-surface-variant uppercase">Total Alarms</span>
                    <span class="material-symbols-outlined text-outline text-[16px]">warning</span>
                </div>
                <div class="font-data-mono text-headline-xl text-on-background font-semibold">${kpis.totalAlarms}</div>
            </div>
            <div class="bg-surface border border-outline-variant p-4 flex flex-col justify-between">
                <div class="flex justify-between items-start mb-2">
                    <span class="font-label-caps text-label-caps text-on-surface-variant uppercase">Total Downtime</span>
                    <span class="material-symbols-outlined text-outline text-[16px]">timer_off</span>
                </div>
                <div class="font-data-mono text-headline-xl text-on-background font-semibold">${formatDuration(kpis.totalDowntime)}</div>
            </div>
            <div class="bg-surface border border-outline-variant p-4 flex flex-col justify-between">
                <div class="flex justify-between items-start mb-2">
                    <span class="font-label-caps text-label-caps text-on-surface-variant uppercase">Availability</span>
                    <span class="material-symbols-outlined text-outline text-[16px]">check_circle</span>
                </div>
                <div class="font-data-mono text-headline-xl text-primary font-semibold">${kpis.availability}%</div>
            </div>
            <div class="bg-surface border border-outline-variant p-4 flex flex-col justify-between">
                <div class="flex justify-between items-start mb-2">
                    <span class="font-label-caps text-label-caps text-on-surface-variant uppercase">MTTR</span>
                    <span class="material-symbols-outlined text-outline text-[16px]">build</span>
                </div>
                <div class="font-data-mono text-headline-xl text-on-background font-semibold">${kpis.mttr}s</div>
            </div>
            <div class="bg-surface border border-outline-variant p-4 flex flex-col justify-between">
                <div class="flex justify-between items-start mb-2">
                    <span class="font-label-caps text-label-caps text-on-surface-variant uppercase">Critical Count</span>
                    <span class="material-symbols-outlined text-error text-[16px]">error</span>
                </div>
                <div class="font-data-mono text-headline-xl text-error font-semibold">${kpis.criticalCount}</div>
            </div>
        `;
        
        // 3. Render Insights
        const insightsHtml = data.insights.map(i => `<li>${i}</li>`).join('');
        document.getElementById('la-insights').innerHTML = insightsHtml;
        
        // 4. Render Table
        renderLATable(data);
        
        // 5. Render Charts
        renderLACharts(data);
        
    } catch (err) {
        console.error("Error fetching line analysis:", err);
        showToast("Error loading line analytics.", "error");
    }
}

function drillDownToDetail(lineName, description) {
    // Navigate to Detail Sheet tab
    state.tableFilters.line = lineName;
    state.tableFilters.search = description;
    
    // Switch tab
    switchTab('detail');
    
    // Update the UI dropdowns/search to reflect new filters
    const searchEl = document.getElementById("table-search");
    if(searchEl) searchEl.value = description;
    
    const lineFilterEl = document.getElementById("table-line-filter");
    if(lineFilterEl) lineFilterEl.value = lineName;
    
    // Trigger render
    renderDetailPage();
    showToast(`Drill-down: Showing raw logs for '${description}'`);
}

function renderLATable(data) {
    const tbody = document.getElementById('la-table-body');
    if (!data.tableData || data.tableData.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-4 text-center text-on-surface-variant">No data available.</td></tr>`;
    } else {
        tbody.innerHTML = data.tableData.map(row => `
            <tr class="border-b border-surface-container-highest hover:bg-surface-container-low transition-colors cursor-pointer" onclick="drillDownToDetail('${data.lineName}', '${row.description.replace(/'/g, "\\'")}')">
                <td class="py-3 px-4 font-bold text-primary">#${row.rank}</td>
                <td class="py-3 px-4 max-w-[300px] truncate" title="${row.description}">${row.description}</td>
                <td class="py-3 px-4">${row.occurrences}</td>
                <td class="py-3 px-4 font-data-mono">${row.totalDowntime}s</td>
                <td class="py-3 px-4">
                    <div class="flex items-center gap-2">
                        <span class="w-12 inline-block">${row.contribution}%</span>
                        <div class="w-20 h-1.5 bg-surface-container rounded overflow-hidden">
                            <div class="h-full bg-secondary" style="width: ${row.contribution}%"></div>
                        </div>
                    </div>
                </td>
                <td class="py-3 px-4 text-center">
                    <button class="text-secondary hover:text-primary transition-colors" title="Drill Down">
                        <span class="material-symbols-outlined text-[18px]">search</span>
                    </button>
                </td>
            </tr>
        `).join('');
    }
    
    // Update Pagination Info
    const start = (data.page - 1) * 10 + 1;
    const end = Math.min(start + 9, data.totalCount);
    document.getElementById('la-table-info').innerText = `Showing ${start} to ${end} of ${data.totalCount} entries`;
    
    // Render pagination buttons
    const pagContainer = document.getElementById('la-table-pagination');
    let pagHtml = `<button class="px-2 py-1 text-xs border border-outline-variant rounded hover:bg-surface-container disabled:opacity-50" onclick="goToLAPage(${data.page - 1})" ${data.page === 1 ? 'disabled' : ''}>Prev</button>`;
    pagHtml += `<span class="px-3 py-1 text-xs text-on-surface-variant">Page ${data.page} of ${data.totalPages}</span>`;
    pagHtml += `<button class="px-2 py-1 text-xs border border-outline-variant rounded hover:bg-surface-container disabled:opacity-50" onclick="goToLAPage(${data.page + 1})" ${data.page >= data.totalPages ? 'disabled' : ''}>Next</button>`;
    pagContainer.innerHTML = pagHtml;
    
    // Update sort indicators
    ['rank', 'description', 'occurrences', 'totalDowntime'].forEach(col => {
        const ind = document.getElementById(`la-sort-${col}`);
        if(ind) ind.innerHTML = '';
        if (state.laState.sortCol === col) {
            ind.innerHTML = `<span class="material-symbols-outlined text-[14px] align-middle">${state.laState.sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'}</span>`;
        }
    });
}

function handleLATableSearch(e) {
    state.laState.search = e.target.value;
    state.laState.page = 1;
    renderLineAnalysis();
}

function handleLATableSort(column) {
    if (state.laState.sortCol === column) {
        state.laState.sortDir = state.laState.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
        state.laState.sortCol = column;
        state.laState.sortDir = 'desc'; // Default to desc for new columns
    }
    renderLineAnalysis();
}

function goToLAPage(page) {
    state.laState.page = page;
    renderLineAnalysis();
}

let laGroupChartInstance = null;
let laParetoChartInstance = null;
let currentLAData = null; // Store to rebuild charts easily

function renderLACharts(data) {
    currentLAData = data;
    
    // 2. Group Chart (Pie)
    const ctxGroup = document.getElementById('la-group-chart').getContext('2d');
    if (laGroupChartInstance) laGroupChartInstance.destroy();
    
    const gLabels = Object.keys(data.groupCounts);
    const gData = Object.values(data.groupCounts);
    
    laGroupChartInstance = new Chart(ctxGroup, {
        type: 'doughnut',
        data: {
            labels: gLabels,
            datasets: [{
                data: gData,
                backgroundColor: [chartColors.blue, chartColors.red, chartColors.lightBlue, chartColors.grey, chartColors.darkGrey, '#f59e0b', '#10b981'],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right', labels: { boxWidth: 12 } }
            }
        }
    });
    
    // 3. Pareto Chart
    const ctxPareto = document.getElementById('la-pareto-chart').getContext('2d');
    if (laParetoChartInstance) laParetoChartInstance.destroy();
    
    laParetoChartInstance = new Chart(ctxPareto, {
        type: 'bar',
        data: {
            labels: data.paretoData.map(d => d.description.length > 20 ? d.description.substring(0, 20) + '...' : d.description),
            datasets: [
                {
                    label: 'Cumulative %',
                    type: 'line',
                    data: data.paretoData.map(d => d.cumPercent),
                    borderColor: chartColors.red,
                    backgroundColor: chartColors.red,
                    borderWidth: 2,
                    yAxisID: 'y1',
                    tension: 0.1
                },
                {
                    label: 'Downtime (s)',
                    data: data.paretoData.map(d => d.totalDowntime),
                    backgroundColor: chartColors.blue,
                    yAxisID: 'y'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, position: 'left', title: { display: true, text: 'Downtime (s)' } },
                y1: { beginAtZero: true, position: 'right', max: 100, title: { display: true, text: 'Cumulative %' }, grid: { drawOnChartArea: false } },
                x: { display: false } // Hide X axis labels to save space, rely on tooltips
            }
        }
    });
}

function rebuildLAChart() {
    if (currentLAData) {
        renderLACharts(currentLAData);
    }
}

// ==========================================
// 11. EXPORT DATA (CSV)
// ==========================================
function exportData(exportType) {
    showToast(`Generating ${exportType.toUpperCase()} report...`);
    
    let csvContent = "";
    let filename = "";

    if (exportType === "transaction") {
        filename = "MS_Alarm_Transactions_Log.csv";
        csvContent = "Alarm ID,Description,On Time,Off Time,Duration (s),Group,Mfg Line,Equipment,Station,Shift,Type\n";
        alarms.forEach(a => {
            csvContent += `"${a.id}","${a.description.replace(/"/g, '""')}","${a.onTime}","${a.offTime}",${a.duration},"${a.group}","${a.mfgLine}","${a.equipment}","${a.station}","${a.shift}","${a.type}"\n`;
        });
    } else {
        filename = "MS_Alarm_Aggregate_Summary.csv";
        csvContent = "Alarm Description,Severity,Total Occurrences,Total Downtime (s),Avg Duration (s)\n";
        
        const grouped = {};
        alarms.forEach(a => {
            if (!grouped[a.description]) {
                grouped[a.description] = { description: a.description, severity: a.type, occurrences: 0, totalDowntime: 0 };
            }
            grouped[a.description].occurrences++;
            grouped[a.description].totalDowntime += a.duration;
        });
        
        Object.values(grouped).forEach(g => {
            csvContent += `"${g.description.replace(/"/g, '""')}","${g.severity}",${g.occurrences},${g.totalDowntime},${Math.round(g.totalDowntime / g.occurrences)}\n`;
        });
    }

    setTimeout(() => {
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showToast("Report exported successfully!");
    }, 800);
}
