// DataManager - Handles data loading, validation, and queries
class DataManager {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.countries = [];
        this.regionsCache = new Set();
        this.densityCache = new Map();
        
        this.eventBus.on('search:query', (data) => {
            const results = this.searchCountries(data.query);
            this.eventBus.emit('search:results', { results });
        });
    }

    async loadData(url) {
        try {
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const geojson = await response.json();
            
            // Transform Natural Earth properties to app schema
            geojson.features = geojson.features
                .filter(feature => {
                    const iso2 = feature.properties.ISO_A2 || feature.properties.iso2;
                    return iso2 && iso2 !== '-99' && iso2.length === 2;
                })
                .map(feature => {
                    const props = feature.properties;
                    let area_km2 = props.AREA || props.area_km2 || 0;
                    
                    if (!area_km2 || area_km2 === 0) {
                        area_km2 = this.calculateAreaFromGeometry(feature.geometry);
                    }
                    
                    const capital = props.CAPITAL || props.capital || props.ADMIN || 'N/A';
                    
                    return {
                        type: feature.type,
                        geometry: feature.geometry,
                        properties: {
                            name: props.NAME || props.ADMIN || props.name || 'Unknown',
                            iso2: props.ISO_A2 || props.iso2,
                            region: props.CONTINENT || props.region || 'Unknown',
                            capital: capital,
                            population: props.POP_EST || props.population || 0,
                            area_km2: Math.round(area_km2),
                            currency: props.currency || 'USD',
                            capital_lat: props.LABEL_Y || props.capital_lat || 0,
                            capital_lng: props.LABEL_X || props.capital_lng || 0
                        }
                    };
                });
            
            await this.enrichWithRESTCountries(geojson);
            
            const validation = this.validateData(geojson);
            if (!validation.valid) {
                console.error('Validation errors:', validation.errors);
                throw new Error(`Invalid GeoJSON: ${validation.errors.join(', ')}`);
            }
            
            this.countries = geojson.features;
            this.regionsCache = new Set(this.countries.map(c => c.properties.region));
            
            this.countries.forEach(country => {
                const density = this.getPopulationDensity(country);
                this.densityCache.set(country.properties.iso2, density);
            });
            
            this.eventBus.emit('data:loaded', {
                countries: this.countries,
                regions: Array.from(this.regionsCache)
            });
            
        } catch (error) {
            console.error('Failed to load data:', error);
            this.eventBus.emit('error:occurred', {
                message: 'Failed to load country data. Please check your connection and try again.',
                error
            });
            throw error;
        }
    }

    async enrichWithRESTCountries(geojson) {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);
            
            const response = await fetch('https://restcountries.com/v3.1/all', {
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            
            if (response.ok) {
                const apiData = await response.json();
                this.applyEnrichment(geojson, apiData);
                return;
            }
        } catch (error) {
            // Silently fall through to local fallback
        }
        try {
            const response = await fetch('data/capitals.json?v=5');
            if (!response.ok) return;
            
            const capitalsData = await response.json();
            
            geojson.features.forEach(feature => {
                const iso2 = feature.properties.iso2;
                const capitalInfo = capitalsData[iso2];
                
                if (capitalInfo) {
                    feature.properties.capital = capitalInfo.capital;
                    feature.properties.capital_lat = capitalInfo.lat;
                    feature.properties.capital_lng = capitalInfo.lng;
                    feature.properties.currency = capitalInfo.currency;
                }
            });
        } catch (error) {
            console.error('Failed to load capitals data:', error);
        }
    }
    
    applyEnrichment(geojson, apiData) {
        const lookup = {};
        apiData.forEach(country => {
            const iso2 = country.cca2;
            if (iso2) {
                lookup[iso2] = {
                    capital: country.capital?.[0] || null,
                    capitalLat: country.capitalInfo?.latlng?.[0] || null,
                    capitalLng: country.capitalInfo?.latlng?.[1] || null,
                    currency: Object.keys(country.currencies || {})[0] || null
                };
            }
        });
        
        geojson.features.forEach(feature => {
            const iso2 = feature.properties.iso2;
            const apiCountry = lookup[iso2];
            
            if (apiCountry) {
                if (apiCountry.capital) feature.properties.capital = apiCountry.capital;
                if (apiCountry.capitalLat && apiCountry.capitalLng) {
                    feature.properties.capital_lat = apiCountry.capitalLat;
                    feature.properties.capital_lng = apiCountry.capitalLng;
                }
                if (apiCountry.currency) feature.properties.currency = apiCountry.currency;
            }
        });
    }

    calculateAreaFromGeometry(geometry) {
        if (!geometry || !geometry.coordinates) return 0;
        
        try {
            let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
            
            const processCoords = (coords) => {
                if (typeof coords[0] === 'number') {
                    const [lng, lat] = coords;
                    minLat = Math.min(minLat, lat);
                    maxLat = Math.max(maxLat, lat);
                    minLng = Math.min(minLng, lng);
                    maxLng = Math.max(maxLng, lng);
                } else {
                    coords.forEach(processCoords);
                }
            };
            
            processCoords(geometry.coordinates);
            
            const latHeight = (maxLat - minLat) * 111;
            const avgLat = (minLat + maxLat) / 2;
            const lngWidth = (maxLng - minLng) * 111 * Math.cos(avgLat * Math.PI / 180);
            
            return Math.abs(latHeight * lngWidth * 0.7);
        } catch (error) {
            return 0;
        }
    }

    validateData(geojson) {
        const errors = [];
        
        if (!geojson || typeof geojson !== 'object') {
            errors.push('Invalid GeoJSON: not an object');
            return { valid: false, errors };
        }
        
        if (geojson.type !== 'FeatureCollection') {
            errors.push('Invalid GeoJSON: type must be FeatureCollection');
        }
        
        if (!Array.isArray(geojson.features)) {
            errors.push('Invalid GeoJSON: features must be an array');
            return { valid: false, errors };
        }
        
        const requiredProps = ['name', 'iso2', 'region', 'capital', 'population', 'area_km2', 'currency', 'capital_lat', 'capital_lng'];
        
        geojson.features.forEach((feature, index) => {
            if (!feature.properties) {
                errors.push(`Feature ${index}: missing properties`);
                return;
            }
            
            const props = feature.properties;
            
            requiredProps.forEach(prop => {
                if (props[prop] === undefined || props[prop] === null) {
                    errors.push(`Feature ${index}: missing ${prop}`);
                }
            });
            
            if (props.iso2 && !isValidISO2(props.iso2)) {
                errors.push(`Feature ${index}: invalid ISO2 code "${props.iso2}"`);
            }
        });
        
        return { valid: errors.length === 0, errors };
    }

    getAllCountries() {
        return this.countries;
    }

    getCountryByISO2(iso2) {
        return this.countries.find(c => c.properties.iso2 === iso2) || null;
    }

    getCountriesByRegion(region) {
        if (region === 'All') return this.countries;
        return this.countries.filter(c => c.properties.region === region);
    }

    getRegions() {
        return Array.from(this.regionsCache);
    }

    // Fuzzy search: exact match > starts with > contains
    searchCountries(query) {
        if (!query || query.trim() === '') return [];
        
        const lowerQuery = query.toLowerCase().trim();
        
        const matches = this.countries
            .map(country => {
                const name = country.properties.name.toLowerCase();
                
                if (name === lowerQuery) return { country, score: 100 };
                if (name.startsWith(lowerQuery)) return { country, score: 90 };
                
                const index = name.indexOf(lowerQuery);
                if (index !== -1) {
                    const score = 80 - (index * 5);
                    return { country, score: Math.max(score, 50) };
                }
                
                return null;
            })
            .filter(match => match !== null);
        
        matches.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return a.country.properties.name.localeCompare(b.country.properties.name);
        });
        
        return matches.slice(0, 5).map(match => match.country);
    }

    getPopulationDensity(country) {
        const props = country.properties;
        return calculateDensity(props.population, props.area_km2);
    }

    getDensityRange() {
        const densities = Array.from(this.densityCache.values()).filter(d => d > 0);
        
        if (densities.length === 0) {
            return { min: 0, max: 100, breaks: [20, 40, 60, 80, 100] };
        }
        
        const min = Math.min(...densities);
        const max = Math.max(...densities);
        const range = max - min;
        
        const breaks = [];
        for (let i = 1; i <= 5; i++) {
            breaks.push(Math.round(min + (range * i / 5)));
        }
        
        return { min, max, breaks };
    }

    exportToCSV(countries = null) {
        const data = (countries || this.countries).map(country => {
            const props = country.properties;
            return {
                name: props.name,
                iso2: props.iso2,
                region: props.region,
                capital: props.capital,
                population: props.population,
                area_km2: props.area_km2,
                currency: props.currency,
                population_density: this.getPopulationDensity(country)
            };
        });
        
        const headers = ['name', 'iso2', 'region', 'capital', 'population', 'area_km2', 'currency', 'population_density'];
        const csv = arrayToCSV(data, headers);
        
        const filename = `countries-export-${getCurrentDate()}.csv`;
        downloadFile(csv, filename, 'text/csv');
    }
}
