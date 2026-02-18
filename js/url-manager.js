// URLManager - Handles URL deep linking and browser history
class URLManager {
    constructor(eventBus, dataManager) {
        this.eventBus = eventBus;
        this.dataManager = dataManager;
        this.isInitialized = false;
        
        console.log('URLManager: Initialized');
    }
    init() {
        window.addEventListener('hashchange', () => {
            this.handleHashChange();
        });
        
        this.eventBus.on('country:selected', (data) => {
            this.setCountry(data.iso2);
        });
        
        this.isInitialized = true;
        this.handleHashChange();
        
        console.log('✓ URL manager initialized');
    }
    handleHashChange() {
        const iso2 = this.getCurrentCountry();
        
        if (iso2 && this.isInitialized) {
            const country = this.dataManager.getCountryByISO2(iso2);
            
            if (country) {
                this.eventBus.emit('country:selected', {
                    iso2: iso2,
                    country: country,
                    fromURL: true
                });
                
                console.log(`✓ Loaded country from URL: ${country.properties.name}`);
            } else {
                console.warn(`Country not found for ISO2: ${iso2}`);
                this.clear();
            }
        }
    }

    setCountry(iso2) {
        if (!iso2) return;
        
        const newHash = `#country=${iso2}`;
        if (window.location.hash !== newHash) {
            window.location.hash = newHash;
        }
    }

    getCurrentCountry() {
        const hash = window.location.hash;
        const match = hash.match(/^#country=([A-Z]{2})$/i);
        if (match) {
            return match[1].toUpperCase();
        }
        
        return null;
    }

    clear() {
        if (window.location.hash) {
            history.pushState('', document.title, window.location.pathname + window.location.search);
        }
    }
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = URLManager;
}
