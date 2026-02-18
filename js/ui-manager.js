
// UIManager - Handles UI components and user interactions

class UIManager {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.searchInput = null;
        this.suggestionsContainer = null;
        this.filterSelect = null;
        this.infoPanel = null;
    }

    initUI() {
        this.searchInput = document.getElementById('country-search');
        this.suggestionsContainer = document.getElementById('search-suggestions');
        this.filterSelect = document.getElementById('region-filter');
        this.infoPanel = document.getElementById('info-panel');
        this.currentSuggestions = [];
        this.selectedSuggestionIndex = -1;
        this.setupEventListeners();
        this.setupSearch();
        this.subscribeToEvents();
    }
    setupSearch() {
        if (!this.searchInput || !this.suggestionsContainer) {
            console.warn('Search elements not found');
            return;
        }
        const debouncedSearch = debounce((query) => {
            this.handleSearch(query);
        }, 300);
        this.searchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim();
            debouncedSearch(query);
        });
        this.searchInput.addEventListener('keydown', (e) => {
            this.handleSearchKeydown(e);
        });
        document.addEventListener('click', (e) => {
            if (!this.searchInput.contains(e.target) && 
                !this.suggestionsContainer.contains(e.target)) {
                this.hideSuggestions();
            }
        });
    }
    handleSearch(query) {
        if (!query || query.length === 0) {
            this.hideSuggestions();
            this.currentSuggestions = [];
            return;
        }
        this.eventBus.emit('search:query', { query });
    }
    handleSearchKeydown(e) {
        const suggestionsVisible = !this.suggestionsContainer.classList.contains('hidden') &&
                                   this.suggestionsContainer.classList.contains('visible');
        
        if (!suggestionsVisible || this.currentSuggestions.length === 0) {
            return;
        }
        
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                this.selectedSuggestionIndex = Math.min(
                    this.selectedSuggestionIndex + 1,
                    this.currentSuggestions.length - 1
                );
                this.updateSuggestionHighlight();
                break;
                
            case 'ArrowUp':
                e.preventDefault();
                this.selectedSuggestionIndex = Math.max(
                    this.selectedSuggestionIndex - 1,
                    -1
                );
                this.updateSuggestionHighlight();
                break;
                
            case 'Enter':
                e.preventDefault();
                if (this.selectedSuggestionIndex >= 0) {
                    const country = this.currentSuggestions[this.selectedSuggestionIndex];
                    this.selectCountry(country);
                }
                break;
                
            case 'Escape':
                e.preventDefault();
                this.hideSuggestions();
                this.searchInput.blur();
                break;
        }
    }
    updateSuggestionHighlight() {
        const suggestions = this.suggestionsContainer.querySelectorAll('.search-suggestion');
        suggestions.forEach((suggestion, index) => {
            if (index === this.selectedSuggestionIndex) {
                suggestion.classList.add('highlighted');
                suggestion.scrollIntoView({ block: 'nearest' });
            } else {
                suggestion.classList.remove('highlighted');
            }
        });
    }
    selectCountry(country) {
        this.searchInput.value = '';
        this.hideSuggestions();
        this.eventBus.emit('country:selected', {
            iso2: country.properties.iso2,
            country: country
        });
    }
    subscribeToEvents() {
        this.eventBus.on('country:selected', (data) => {
            this.showInfoPanel(data.country);
        });
        this.eventBus.on('data:loaded', (data) => {
            this.populateRegionFilter(data.regions);
        });
        this.eventBus.on('search:results', (data) => {
            this.updateSearchSuggestions(data.results);
        });
        this.eventBus.on('export:requested', () => {
            const dm = window.app.dataManager();
            if (dm) {
                dm.exportToCSV();
            }
        });
        this.eventBus.on('choropleth:legend-update', (data) => {
            this.updateLegend(data.densityRange, data.colorScale, data.enabled);
        });
    }
    populateRegionFilter(regions) {
        if (!this.filterSelect) return;
        this.filterSelect.innerHTML = '<option value="All">All Regions</option>';
        regions.forEach(region => {
            const option = document.createElement('option');
            option.value = region;
            option.textContent = region;
            this.filterSelect.appendChild(option);
        });
        this.filterSelect.addEventListener('change', (e) => {
            const selectedRegion = e.target.value;
            this.eventBus.emit('filter:changed', { region: selectedRegion });
        });
    }
    setupEventListeners() {
        const printBtn = document.getElementById('print-btn');
        if (printBtn) {
            printBtn.addEventListener('click', () => {
                window.print();
            });
        }
        const exportBtn = document.getElementById('export-btn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.eventBus.emit('export:requested');
            });
        }
        const choroplethToggle = document.getElementById('choropleth-toggle');
        if (choroplethToggle) {
            choroplethToggle.addEventListener('click', () => {
                const isPressed = choroplethToggle.getAttribute('aria-pressed') === 'true';
                choroplethToggle.setAttribute('aria-pressed', !isPressed);
                this.eventBus.emit('choropleth:toggled', { enabled: !isPressed });
            });
        }
    }
    updateSearchSuggestions(countries) {
        if (!this.suggestionsContainer) return;
        this.suggestionsContainer.innerHTML = '';
        this.currentSuggestions = countries;
        this.selectedSuggestionIndex = -1;
        
        if (countries.length === 0) {
            this.hideSuggestions();
            return;
        }
        countries.forEach((country, index) => {
            const suggestion = document.createElement('div');
            suggestion.className = 'search-suggestion';
            suggestion.setAttribute('role', 'option');
            suggestion.setAttribute('data-index', index);
            const query = this.searchInput.value.toLowerCase();
            const name = country.properties.name;
            const highlightedName = this.highlightMatch(name, query);
            
            suggestion.innerHTML = `
                <span class="suggestion-name">${highlightedName}</span>
                <span class="suggestion-region">${country.properties.region}</span>
            `;
            suggestion.addEventListener('click', () => {
                this.selectCountry(country);
            });
            suggestion.addEventListener('mouseenter', () => {
                this.selectedSuggestionIndex = index;
                this.updateSuggestionHighlight();
            });
            
            this.suggestionsContainer.appendChild(suggestion);
        });
        this.showSuggestions();
    }
    highlightMatch(text, query) {
        if (!query) return text;
        
        const lowerText = text.toLowerCase();
        const lowerQuery = query.toLowerCase();
        const index = lowerText.indexOf(lowerQuery);
        
        if (index === -1) return text;
        
        const before = text.substring(0, index);
        const match = text.substring(index, index + query.length);
        const after = text.substring(index + query.length);
        
        return `${before}<mark>${match}</mark>${after}`;
    }
    showSuggestions() {
        if (this.suggestionsContainer) {
            this.suggestionsContainer.classList.remove('hidden');
            this.suggestionsContainer.classList.add('visible');
        }
    }
    hideSuggestions() {
        if (this.suggestionsContainer) {
            this.suggestionsContainer.classList.remove('visible');
            this.suggestionsContainer.classList.add('hidden');
        }
        this.selectedSuggestionIndex = -1;
    }
    showInfoPanel(country) {
        if (!this.infoPanel || !country || !country.properties) {
            console.error('Cannot show info panel: missing panel or country data');
            return;
        }
        
        const props = country.properties;
        
        // Calculate population density
        const density = calculateDensity(props.population, props.area_km2);
        
        // Build flag URL (using flagcdn.com)
        const flagUrl = `https://flagcdn.com/32x24/${props.iso2.toLowerCase()}.png`;
        
        // Generate SVG chart (population vs area comparison)
        const chartSVG = this.generateComparisonChart(props.population, props.area_km2);
        
        // Build info panel HTML with flag, chart, and "Show on map" button
        const html = `
            <button class="close-btn" aria-label="Close country information" tabindex="0">×</button>
            <div class="info-content">
                <div class="country-header">
                    <img src="${flagUrl}" 
                         alt="${props.name} flag" 
                         class="country-flag"
                         onerror="this.style.display='none'">
                    <h2 id="country-name">${props.name}</h2>
                </div>
                
                <dl class="country-details">
                    <dt>Capital:</dt>
                    <dd>${props.capital}</dd>
                    
                    <dt>Region:</dt>
                    <dd>${props.region}</dd>
                    
                    <dt>Population:</dt>
                    <dd>${formatNumber(props.population)}</dd>
                    
                    <dt>Area:</dt>
                    <dd>${formatArea(props.area_km2)}</dd>
                    
                    <dt>Population Density:</dt>
                    <dd>${formatNumber(density)} people/km²</dd>
                    
                    <dt>Currency:</dt>
                    <dd>${props.currency}</dd>
                    
                    <dt>Country Code:</dt>
                    <dd>${props.iso2}</dd>
                </dl>
                
                ${chartSVG}
                
                <button class="btn btn-primary show-on-map-btn" data-iso2="${props.iso2}" tabindex="0">
                    📍 Show on Map
                </button>
            </div>
        `;
        this.infoPanel.innerHTML = html;
        this.infoPanel.hidden = false;
        this.infoPanel.setAttribute('aria-modal', 'true');
        const closeBtn = this.infoPanel.querySelector('.close-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.hideInfoPanel());
            setTimeout(() => closeBtn.focus(), 100);
        }
        const showOnMapBtn = this.infoPanel.querySelector('.show-on-map-btn');
        if (showOnMapBtn) {
            showOnMapBtn.addEventListener('click', () => {
                const iso2 = showOnMapBtn.getAttribute('data-iso2');
                this.eventBus.emit('map:zoom-to-country', { iso2 });
            });
        }
        const escapeHandler = (e) => {
            if (e.key === 'Escape') {
                this.hideInfoPanel();
                document.removeEventListener('keydown', escapeHandler);
            }
        };
        document.addEventListener('keydown', escapeHandler);
    }
    generateComparisonChart(population, area) {
        const maxPop = 1400000000; // ~China's population
        const maxArea = 17100000; // ~Russia's area
        
        const popPercent = Math.min((Math.log10(population) / Math.log10(maxPop)) * 100, 100);
        const areaPercent = Math.min((Math.log10(area) / Math.log10(maxArea)) * 100, 100);
        
        return `
            <div class="country-chart">
                <h3 class="chart-title">Population vs Area</h3>
                <svg viewBox="0 0 280 80" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bar chart comparing population and area">
                    <!-- Population Bar -->
                    <text x="0" y="20" class="chart-label">Population</text>
                    <rect x="80" y="8" width="${popPercent * 1.8}" height="16" fill="#3388ff" rx="2"/>
                    <text x="${85 + popPercent * 1.8}" y="20" class="chart-value">${Math.round(popPercent)}%</text>
                    
                    <!-- Area Bar -->
                    <text x="0" y="50" class="chart-label">Area</text>
                    <rect x="80" y="38" width="${areaPercent * 1.8}" height="16" fill="#ff7800" rx="2"/>
                    <text x="${85 + areaPercent * 1.8}" y="50" class="chart-value">${Math.round(areaPercent)}%</text>
                    
                    <!-- Legend -->
                    <text x="0" y="72" class="chart-note">Relative to world's largest (log scale)</text>
                </svg>
            </div>
        `;
    }
    hideInfoPanel() {
        if (!this.infoPanel) return;
        
        this.infoPanel.hidden = true;
        this.infoPanel.setAttribute('aria-modal', 'false');
        this.infoPanel.innerHTML = '';
    }
    showError(message) {
        const errorContainer = document.getElementById('error-container');
        if (errorContainer) {
            errorContainer.textContent = message;
            errorContainer.hidden = false;
            
            setTimeout(() => {
                errorContainer.hidden = true;
            }, 5000);
        }
    }
    updateLegend(densityRange, colorScale, enabled) {
        const legendEl = document.getElementById('legend');
        if (!legendEl) return;
        
        if (!enabled) {
            legendEl.hidden = true;
            return;
        }
        legendEl.hidden = false;
        let html = '<h3>Population Density</h3><div class="legend-scale">';
        
        const { breaks } = densityRange;
        
        // Create legend items for each bucket
        for (let i = 0; i < breaks.length; i++) {
            const color = colorScale[i];
            const minValue = i === 0 ? 0 : breaks[i - 1];
            const maxValue = breaks[i];
            
            html += `
                <div class="legend-item">
                    <div class="legend-color" style="background-color: ${color}"></div>
                    <span class="legend-label">${formatNumber(minValue)} - ${formatNumber(maxValue)} people/km²</span>
                </div>
            `;
        }
        
        html += '</div>';
        legendEl.innerHTML = html;
    }
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = UIManager;
}
