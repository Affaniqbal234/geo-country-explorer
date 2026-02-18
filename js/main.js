(function() {
    'use strict';

    const modules = {
        eventBus: null,
        dataManager: null,
        mapManager: null,
        uiManager: null,
        urlManager: null
    };

    const CONFIG = {
        dataUrl: 'data/countries.geojson?v=5',
        mapContainerId: 'map',
        mapDefaults: {
            center: [20, 0],
            zoom: 2,
            minZoom: 2,
            maxZoom: 18
        },
        errorTimeout: 5000,
        serviceWorkerUrl: 'sw.js'
    };

    const elements = {
        loading: null,
        errorContainer: null
    };

    async function initApp() {
        try {
            cacheDOMElements();
            modules.eventBus = new EventBus();
            initializeModules();
            initializeMap();
            initializeUI();
            initializeURLManager();
            setupEventSubscriptions();
            await loadApplicationData();
        } catch (error) {
            handleInitializationError(error);
        }
    }

    function cacheDOMElements() {
        elements.loading = document.getElementById('loading');
        elements.errorContainer = document.getElementById('error-container');
    }

    function initializeModules() {
        const { eventBus } = modules;
        
        modules.dataManager = new DataManager(eventBus);
        modules.mapManager = new MapManager(eventBus, CONFIG.mapContainerId);
        modules.uiManager = new UIManager(eventBus);
        modules.urlManager = new URLManager(eventBus, modules.dataManager);
    }

    function initializeMap() {
        modules.mapManager.initMap(CONFIG.mapDefaults);
    }

    function initializeUI() {
        modules.uiManager.initUI();
    }

    function initializeURLManager() {
        modules.urlManager.init();
    }

    function setupEventSubscriptions() {
        const { eventBus } = modules;
        eventBus.on('data:loaded', handleDataLoaded);
        eventBus.on('error:occurred', handleError);
    }

    async function loadApplicationData() {
        showLoading(true);
        await modules.dataManager.loadData(CONFIG.dataUrl);
    }

    function handleDataLoaded() {
        showLoading(false);
    }

    function handleError(data) {
        showError(data.message);
    }

    function handleInitializationError(error) {
        console.error('Failed to initialize application:', error);
        showError('Failed to load application. Please refresh the page.');
    }

    function showLoading(show) {
        if (!elements.loading) return;

        if (show) {
            elements.loading.classList.remove('hidden');
        } else {
            elements.loading.classList.add('hidden');
        }
    }

    function showError(message) {
        if (!elements.errorContainer) return;

        elements.errorContainer.textContent = message;
        elements.errorContainer.hidden = false;
        setTimeout(() => {
            elements.errorContainer.hidden = true;
        }, CONFIG.errorTimeout);
        showLoading(false);
    }

    function registerServiceWorker() {
        if (!('serviceWorker' in navigator)) return;
        window.addEventListener('load', handleServiceWorkerRegistration);
    }

    function handleServiceWorkerRegistration() {
        // Service Worker temporarily disabled
    }

    function startApplication() {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', handleDOMReady);
        } else {
            handleDOMReady();
        }
    }

    function handleDOMReady() {
        initApp();
        registerServiceWorker();
    }

    // Debug API - accessible via window.app in console
    window.app = {
        eventBus: () => modules.eventBus,
        dataManager: () => modules.dataManager,
        mapManager: () => modules.mapManager,
        uiManager: () => modules.uiManager,
        urlManager: () => modules.urlManager,
        config: CONFIG
    };

    startApplication();
})();
