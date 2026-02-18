// MapManager - Handles map rendering and interactions
class MapManager {
    constructor(eventBus, containerId) {
        this.eventBus = eventBus;
        this.containerId = containerId;
        this.map = null;
        this.countriesLayer = null;
        this.selectedLayer = null;
        this.hoveredLayer = null;
        this.tooltip = null;
        this.choroplethEnabled = false;
        this.currentFilter = 'All';
        this.visibleCountries = [];
        this.markerClusterGroup = null;
        
        // Colorblind-safe color scale for choropleth (5 buckets)
        this.colorScale = [
            '#ffffcc',
            '#a1dab4',
            '#41b6c4',
            '#2c7fb8',
            '#253494'
        ];
        this.defaultStyle = {
            color: '#3388ff',
            weight: 2,
            opacity: 1,
            fillColor: '#3388ff',
            fillOpacity: 0.2
        };
        
        this.hoverStyle = {
            weight: 3,
            fillOpacity: 0.4
        };
        
        this.selectedStyle = {
            color: '#ff7800',
            weight: 3,
            fillOpacity: 0.5
        };
    }
    initMap(options = {}) {
        const defaults = {
            center: [20, 0],
            zoom: 2,
            minZoom: 2,
            maxZoom: 18,
            zoomControl: true
        };
        
        const config = { ...defaults, ...options };
        this.map = L.map(this.containerId, {
            center: config.center,
            zoom: config.zoom,
            minZoom: config.minZoom,
            maxZoom: config.maxZoom,
            zoomControl: config.zoomControl
        });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        }).addTo(this.map);
        this.tooltip = L.tooltip({
            permanent: false,
            direction: 'top',
            className: 'country-tooltip'
        });
        this.eventBus.on('data:loaded', (data) => {
            this.renderCountries({ type: 'FeatureCollection', features: data.countries });
            this.renderCapitals(data.countries);
        });
        this.eventBus.on('map:zoom-to-country', (data) => {
            this.zoomToCountry(data.iso2);
        });
        this.eventBus.on('filter:changed', (data) => {
            this.applyRegionFilter(data.region);
        });
        this.eventBus.on('choropleth:toggled', (data) => {
            this.setChoroplethMode(data.enabled);
        });
    }
    renderCountries(geojson) {
        if (!this.map) {
            console.error('Map not initialized');
            return;
        }
        
        if (!geojson || !geojson.features) {
            console.error('Invalid GeoJSON data');
            return;
        }
        if (this.countriesLayer) {
            this.map.removeLayer(this.countriesLayer);
        }
        this.countriesLayer = L.geoJSON(geojson, {
            style: (feature) => this.defaultStyle,
            onEachFeature: (feature, layer) => this.setupFeatureInteractions(feature, layer)
        });
        this.countriesLayer.addTo(this.map);
        const bounds = this.countriesLayer.getBounds();
        if (bounds.isValid()) {
            this.map.fitBounds(bounds, { padding: [20, 20] });
        }
    }
    setupFeatureInteractions(feature, layer) {
        const countryName = feature.properties.name;
        const iso2 = feature.properties.iso2;
        layer.on('mouseover', (e) => {
            const layer = e.target;
            layer.setStyle(this.hoverStyle);
            layer.bringToFront();
            this.tooltip
                .setLatLng(e.latlng)
                .setContent(`<strong>${countryName}</strong>`)
                .addTo(this.map);
            this.map.getContainer().style.cursor = 'pointer';
            this.hoveredLayer = layer;
            this.eventBus.emit('country:hovered', { iso2, country: feature });
        });
        layer.on('mouseout', (e) => {
            const layer = e.target;
            if (this.selectedLayer !== layer) {
                this.countriesLayer.resetStyle(layer);
            }
            this.map.closeTooltip(this.tooltip);
            this.map.getContainer().style.cursor = '';
            this.hoveredLayer = null;
        });
        layer.on('mousemove', (e) => {
            this.tooltip.setLatLng(e.latlng);
        });
        layer.on('click', (e) => {
            this.selectCountry(iso2, layer, feature);
        });
    }
    selectCountry(iso2, layer, feature) {
        if (this.selectedLayer && this.selectedLayer !== layer) {
            this.countriesLayer.resetStyle(this.selectedLayer);
        }
        layer.setStyle(this.selectedStyle);
        layer.bringToFront();
        this.selectedLayer = layer;
        const bounds = layer.getBounds();
        this.map.fitBounds(bounds, { padding: [50, 50], maxZoom: 6 });
        this.eventBus.emit('country:selected', { iso2, country: feature });
    }
    renderCapitals(countries) {
        if (!this.map) {
            console.error('Map not initialized');
            return;
        }
        if (this.markerClusterGroup) {
            this.map.removeLayer(this.markerClusterGroup);
        }
        this.markerClusterGroup = L.markerClusterGroup({
            maxClusterRadius: 80,
            spiderfyOnMaxZoom: true,
            showCoverageOnHover: false,
            zoomToBoundsOnClick: true,
            iconCreateFunction: (cluster) => {
                const count = cluster.getChildCount();
                let size = 'small';
                
                if (count > 5) {
                    size = 'large';
                } else if (count > 2) {
                    size = 'medium';
                }
                
                return L.divIcon({
                    html: `<div><span>${count}</span></div>`,
                    className: `marker-cluster marker-cluster-${size}`,
                    iconSize: L.point(40, 40)
                });
            }
        });
        countries.forEach(country => {
            const props = country.properties;
            if (!props.capital_lat || !props.capital_lng) {
                console.warn(`Missing capital coordinates for ${props.name}`);
                return;
            }
            const marker = L.marker([props.capital_lat, props.capital_lng], {
                title: `${props.capital}, ${props.name}`,
                alt: `Capital marker for ${props.name}`
            });
            const popupContent = `
                <div class="capital-popup">
                    <h3>${props.capital}</h3>
                    <p class="capital-country">${props.name}</p>
                    <button class="btn btn-primary capital-info-btn" data-iso2="${props.iso2}">
                        View Country Info
                    </button>
                </div>
            `;
            
            marker.bindPopup(popupContent);
            marker.on('click', () => {
                this.eventBus.emit('country:selected', {
                    iso2: props.iso2,
                    country: country
                });
            });
            this.markerClusterGroup.addLayer(marker);
        });
        this.map.addLayer(this.markerClusterGroup);
    }
    setChoroplethMode(enabled) {
        this.choroplethEnabled = enabled;
        
        if (enabled) {
            this.updateChoropleth();
        } else {
            this.countriesLayer.eachLayer((layer) => {
                const isVisible = this.currentFilter === 'All' || 
                                 this.visibleCountries.some(c => c.properties.iso2 === layer.feature.properties.iso2);
                
                if (isVisible) {
                    layer.setStyle({
                        ...this.defaultStyle,
                        opacity: 1,
                        fillOpacity: 0.2
                    });
                }
            });
            this.eventBus.emit('choropleth:legend-update', {
                densityRange: null,
                colorScale: this.colorScale,
                enabled: false
            });
        }
    }
    updateChoropleth() {
        const dataManager = window.app.dataManager();
        if (!dataManager) {
            console.error('DataManager not available for choropleth');
            return;
        }
        const countries = this.visibleCountries.length > 0 ? 
                         this.visibleCountries : 
                         dataManager.getAllCountries();
        const densities = countries.map(c => {
            const density = dataManager.getPopulationDensity(c);
            return density;
        }).filter(d => d > 0);
        
        if (densities.length === 0) {
            console.error('No countries with valid density - check area calculations');
            alert('Choropleth cannot be displayed: No valid population density data. Areas may not be calculated correctly.');
            return;
        }
        const sortedDensities = [...densities].sort((a, b) => a - b);
        
        const min = sortedDensities[0];
        const max = sortedDensities[sortedDensities.length - 1];
        const breaks = [];
        for (let i = 1; i <= 5; i++) {
            const index = Math.floor((sortedDensities.length * i) / 5) - 1;
            const value = sortedDensities[Math.max(0, Math.min(index, sortedDensities.length - 1))];
            breaks.push(Math.round(value));
        }
        const uniqueBreaks = [...new Set(breaks)].sort((a, b) => a - b);
        while (uniqueBreaks.length < 5) {
            uniqueBreaks.push(max);
        }
        let coloredCount = 0;
        this.countriesLayer.eachLayer((layer) => {
            const iso2 = layer.feature.properties.iso2;
            const country = countries.find(c => c.properties.iso2 === iso2);
            
            if (!country) {
                layer.setStyle({
                    fillOpacity: 0,
                    opacity: 0
                });
                return;
            }
            
            const density = dataManager.getPopulationDensity(country);
            const color = this.getDensityColor(density, uniqueBreaks);
            
            layer.setStyle({
                fillColor: color,
                fillOpacity: 0.7,
                color: '#ffffff',
                weight: 1,
                opacity: 1
            });
            
            coloredCount++;
        });
        this.eventBus.emit('choropleth:legend-update', {
            densityRange: { min, max, breaks: uniqueBreaks },
            colorScale: this.colorScale,
            enabled: true
        });
    }
    getDensityColor(density, breaks) {
        for (let i = 0; i < breaks.length; i++) {
            if (density <= breaks[i]) {
                return this.colorScale[i];
            }
        }
        return this.colorScale[this.colorScale.length - 1];
    }
    applyRegionFilter(region) {
        if (!this.countriesLayer) return;
        
        this.currentFilter = region;
        const dataManager = window.app.dataManager();
        if (!dataManager) return;
        const filteredCountries = dataManager.getCountriesByRegion(region);
        this.visibleCountries = filteredCountries;
        this.countriesLayer.eachLayer((layer) => {
            const iso2 = layer.feature.properties.iso2;
            const isVisible = filteredCountries.some(c => c.properties.iso2 === iso2);
            
            if (isVisible) {
                layer.setStyle({ opacity: 1, fillOpacity: this.choroplethEnabled ? 0.7 : 0.2 });
            } else {
                layer.setStyle({ opacity: 0, fillOpacity: 0 });
            }
        });
        
        if (this.markerClusterGroup) {
            this.markerClusterGroup.clearLayers();
            filteredCountries.forEach(country => {
                const props = country.properties;
                
                if (!props.capital_lat || !props.capital_lng) return;
                
                const marker = L.marker([props.capital_lat, props.capital_lng], {
                    title: `${props.capital}, ${props.name}`,
                    alt: `Capital marker for ${props.name}`
                });
                
                const popupContent = `
                    <div class="capital-popup">
                        <h3>${props.capital}</h3>
                        <p class="capital-country">${props.name}</p>
                        <button class="btn btn-primary capital-info-btn" data-iso2="${props.iso2}">
                            View Country Info
                        </button>
                    </div>
                `;
                
                marker.bindPopup(popupContent);
                
                marker.on('click', () => {
                    this.eventBus.emit('country:selected', {
                        iso2: props.iso2,
                        country: country
                    });
                });
                
                this.markerClusterGroup.addLayer(marker);
            });
        }
        if (filteredCountries.length > 0) {
            const bounds = L.latLngBounds();
            filteredCountries.forEach(country => {
                this.countriesLayer.eachLayer((layer) => {
                    if (layer.feature.properties.iso2 === country.properties.iso2) {
                        bounds.extend(layer.getBounds());
                    }
                });
            });
            
            if (bounds.isValid()) {
                this.map.fitBounds(bounds, { padding: [20, 20] });
            }
        }
        if (this.choroplethEnabled) {
            this.updateChoropleth();
        }
    }
    highlightCountry(iso2) {
        if (!this.countriesLayer) return;
        
        this.countriesLayer.eachLayer((layer) => {
            if (layer.feature.properties.iso2 === iso2) {
                this.selectCountry(iso2, layer, layer.feature);
            }
        });
    }
    clearHighlight() {
        if (this.selectedLayer) {
            this.countriesLayer.resetStyle(this.selectedLayer);
            this.selectedLayer = null;
        }
    }
    zoomToCountry(iso2) {
        if (!this.countriesLayer) return;
        
        this.countriesLayer.eachLayer((layer) => {
            if (layer.feature.properties.iso2 === iso2) {
                const bounds = layer.getBounds();
                this.map.fitBounds(bounds, { padding: [50, 50], maxZoom: 6 });
            }
        });
    }
    getMap() {
        return this.map;
    }
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MapManager;
}
