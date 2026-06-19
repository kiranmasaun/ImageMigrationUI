// API Base URL
const API_BASE = window.location.origin;

// State
let eventSource = null;
let isProcessing = false;
let thumbnailConfig = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeEventSource();
    loadData();
    attachEventListeners();

    // Auto-refresh data every 5 seconds when not processing
    setInterval(() => {
        if (!isProcessing) {
            loadData();
        }
    }, 5000);
});

// Initialize Server-Sent Events
function initializeEventSource() {
    eventSource = new EventSource(`${API_BASE}/api/events`);

    eventSource.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleEvent(data);
    };

    eventSource.onerror = (error) => {
        console.error('SSE Error:', error);
        setTimeout(() => {
            if (eventSource.readyState === EventSource.CLOSED) {
                initializeEventSource();
            }
        }, 5000);
    };
}

// Handle incoming events
function handleEvent(event) {
    const progressContainer = document.getElementById('progress-container');
    const progressBar = document.getElementById('progress-bar');
    const progressMessage = document.getElementById('progress-message');
    const progressPercent = document.getElementById('progress-percent');
    const progressLogs = document.getElementById('progress-logs');

    switch (event.type) {
        case 'connected':
            console.log('Connected to server');
            break;

        case 'start':
            isProcessing = true;
            progressContainer.classList.remove('hidden');
            progressLogs.innerHTML = '';
            addLog(event.message, 'info');
            break;

        case 'info':
            addLog(event.message, 'info');
            break;

        case 'progress':
            if (event.current && event.total) {
                const percent = Math.round((event.current / event.total) * 100);
                progressBar.style.width = `${percent}%`;
                progressPercent.textContent = `${percent}%`;
                progressMessage.textContent = event.message;
            }
            addLog(event.message, 'progress');
            break;

        case 'error':
            addLog(event.message, 'error');
            break;

        case 'complete':
            isProcessing = false;
            progressBar.style.width = '100%';
            progressPercent.textContent = '100%';
            progressMessage.textContent = event.message;
            addLog(event.message, 'success');

            setTimeout(() => {
                loadData();
                setTimeout(() => {
                    progressContainer.classList.add('hidden');
                }, 3000);
            }, 1000);
            break;
    }
}

// Add log entry
function addLog(message, type) {
    const progressLogs = document.getElementById('progress-logs');
    const logEntry = document.createElement('div');
    logEntry.className = 'mb-1';

    const timestamp = new Date().toLocaleTimeString();
    const colors = {
        info: 'text-blue-600',
        progress: 'text-gray-700',
        error: 'text-red-600',
        success: 'text-green-600'
    };

    logEntry.innerHTML = `<span class="text-gray-400">[${timestamp}]</span> <span class="${colors[type] || 'text-gray-700'}">${message}</span>`;
    progressLogs.appendChild(logEntry);
    progressLogs.scrollTop = progressLogs.scrollHeight;
}

// Load all data
async function loadData() {
    await Promise.all([
        loadConfig(),
        loadStats(),
        loadImages(),
        loadFolderImages()
    ]);
}

// Load thumbnail configuration
async function loadConfig() {
    try {
        const response = await fetch(`${API_BASE}/api/config`);
        thumbnailConfig = await response.json();
    } catch (error) {
        console.error('Error loading config:', error);
    }
}

// Load statistics
async function loadStats() {
    try {
        const response = await fetch(`${API_BASE}/api/stats`);
        const stats = await response.json();

        document.getElementById('stat-total').textContent = stats.totalImages || 0;
        document.getElementById('stat-pending').textContent = stats.pending || 0;
        document.getElementById('stat-completed').textContent = stats.completed || 0;
        document.getElementById('stat-failed').textContent = stats.failed || 0;
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// Load images from database
async function loadImages() {
    try {
        const response = await fetch(`${API_BASE}/api/images`);
        const images = await response.json();

        const tbody = document.getElementById('images-table-body');

        if (images.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="px-6 py-4 text-center text-sm text-gray-500">No images in database</td></tr>';
            return;
        }

        tbody.innerHTML = images.map(image => `
            <tr class="hover:bg-gray-50">
                <td class="px-6 py-4 whitespace-nowrap">
                    <div class="text-sm font-medium text-gray-900">${image.filename}</div>
                    <div class="text-xs text-gray-500">${image.filepath}</div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    ${image.width} × ${image.height}
                </td>
                <td class="px-6 py-4">
                    ${getTaskBadges(image.tasks)}
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading images:', error);
    }
}

// Get task badges for all conversions
function getTaskBadges(tasks) {
    if (!tasks || tasks.length === 0) {
        return '<span class="text-xs text-gray-500">No tasks</span>';
    }

    return tasks.map(task => {
        const label = `${task.target_width}×${task.target_height} ${task.target_format}`;
        return getStatusBadge(task.status, label);
    }).join(' ');
}

// Load images from source folder
async function loadFolderImages() {
    try {
        const response = await fetch(`${API_BASE}/api/folder-images`);
        const images = await response.json();

        const container = document.getElementById('folder-images-list');

        if (images.length === 0) {
            container.innerHTML = '<p class="text-gray-500 text-sm">No images found in source folder</p>';
            return;
        }

        container.innerHTML = images.map(image => `
            <div class="flex items-center justify-between p-2 bg-gray-50 rounded hover:bg-gray-100">
                <span class="text-sm text-gray-700">${image.filename}</span>
                <span class="text-xs text-gray-500">${image.path}</span>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading folder images:', error);
        document.getElementById('folder-images-list').innerHTML = '<p class="text-red-500 text-sm">Error loading folder images</p>';
    }
}

// Get status badge HTML
function getStatusBadge(status, label = null) {
    const text = label || status.charAt(0).toUpperCase() + status.slice(1);
    const badges = {
        pending: `<span class="status-badge status-pending">${text}</span>`,
        completed: `<span class="status-badge status-completed">${text}</span>`,
        failed: `<span class="status-badge status-failed">${text}</span>`
    };
    return badges[status] || badges.pending;
}

// Attach event listeners
function attachEventListeners() {
    document.getElementById('btn-scan').addEventListener('click', handleScan);
    document.getElementById('btn-convert').addEventListener('click', handleConvert);
    document.getElementById('btn-truncate').addEventListener('click', handleTruncate);
    document.getElementById('btn-cleanup').addEventListener('click', handleCleanup);
}

// Handle scan
async function handleScan() {
    if (isProcessing) {
        alert('An operation is already in progress');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/scan`, {
            method: 'POST'
        });

        const result = await response.json();

        if (!result.success && result.error) {
            alert('Failed to start scan: ' + result.error);
        }
    } catch (error) {
        console.error('Error starting scan:', error);
        alert('Error starting scan: ' + error.message);
    }
}

// Handle convert
async function handleConvert() {
    if (isProcessing) {
        alert('An operation is already in progress');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/convert`, {
            method: 'POST'
        });

        const result = await response.json();

        if (!result.success && result.error) {
            alert('Failed to start conversion: ' + result.error);
        }
    } catch (error) {
        console.error('Error starting conversion:', error);
        alert('Error starting conversion: ' + error.message);
    }
}

// Handle truncate
async function handleTruncate() {
    if (!confirm('Are you sure you want to truncate the database? This will delete all image records.')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/truncate`, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (result.success) {
            alert(result.message);
            loadData();
        } else {
            alert('Failed to truncate database: ' + result.error);
        }
    } catch (error) {
        console.error('Error truncating database:', error);
        alert('Error truncating database: ' + error.message);
    }
}

// Handle cleanup
async function handleCleanup() {
    if (!confirm('Are you sure you want to delete all output folders?')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/cleanup-folders`, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (result.success) {
            const messages = result.results.map(r =>
                `${r.dimension}: ${r.success ? 'Deleted' : 'Failed - ' + r.error}`
            ).join('\n');
            alert('Cleanup results:\n' + messages);
        } else {
            alert('Failed to cleanup folders: ' + result.error);
        }
    } catch (error) {
        console.error('Error cleaning up folders:', error);
        alert('Error cleaning up folders: ' + error.message);
    }
}
