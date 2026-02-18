// Utility functions for formatting, validation, and data manipulation

function formatNumber(num) {
    if (num === null || num === undefined || isNaN(num)) return 'N/A';
    return num.toLocaleString('en-US');
}

function formatArea(km2) {
    if (km2 === null || km2 === undefined || isNaN(km2)) return 'N/A';
    return `${formatNumber(km2)} km²`;
}

function calculateDensity(population, area) {
    if (!population || !area || area === 0) return 0;
    return Math.round(population / area);
}

function isValidISO2(code) {
    if (!code || typeof code !== 'string') return false;
    return /^[A-Z]{2}$/.test(code);
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function arrayToCSV(data, headers) {
    if (!data || data.length === 0) return '';

    const csvRows = [headers.join(',')];

    for (const row of data) {
        const values = headers.map(header => {
            const value = row[header];
            if (value === null || value === undefined) return '';
            const stringValue = String(value);
            if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
                return `"${stringValue.replace(/"/g, '""')}"`;
            }
            return stringValue;
        });
        csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
}

function downloadFile(content, filename, mimeType = 'text/plain') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    
    document.body.appendChild(link);
    link.click();
    
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function getDensityColor(density, range, colorScale) {
    if (!range || !range.breaks || !colorScale) {
        return colorScale[0] || '#cccccc';
    }

    const { breaks } = range;
    
    for (let i = 0; i < breaks.length; i++) {
        if (density <= breaks[i]) {
            return colorScale[i];
        }
    }
    
    return colorScale[colorScale.length - 1];
}

function getCurrentDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
