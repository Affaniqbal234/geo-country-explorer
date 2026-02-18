# 🌍 Geo Country Explorer

An interactive web application for exploring countries worldwide. Search, filter, visualize population density, and discover detailed country information.

[![Live Demo](https://img.shields.io/badge/demo-live-success)](https://affaniqbal234.github.io/geo-country-explorer)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

![Screenshot1](assets/screenshots/1.png)

## Features

- Interactive world map with 200+ countries
- Smart search with autocomplete
- Filter by region (Africa, Americas, Asia, Europe, Oceania)
- Population density visualization
- Capital city markers with clustering
- Detailed country information
- CSV export
- Shareable country links
- Fully responsive
- Works offline (PWA)

## Getting Started

### Prerequisites

- Python 3 (or Python 2, Node.js, or PHP)
- Modern web browser

### Installation & Running

1. **Clone the repository**
   ```bash
   git clone https://github.com/Affaniqbal234/geo-country-explorer.git
   cd geo-country-explorer
   ```

2. **Start a local server**
   
   **Important:** You must use a local server. Opening `index.html` directly will cause CORS errors.

   ```bash
   # Python 3 (recommended)
   python -m http.server 8000
   
   # Python 2
   python -m SimpleHTTPServer 8000
   
   # Node.js
   npx serve
   
   # PHP
   php -S localhost:8000
   ```

3. **Open in browser**
   
   Navigate to `http://localhost:8000`

That's it! No build step, no configuration needed.

## Usage

- **Search**: Type country name in the search box
- **Filter**: Select a region from the dropdown
- **Choropleth**: Click "Population Density" to visualize data
- **Country Info**: Click any country on the map
- **Export**: Click "Export CSV" to download data
- **Share**: Copy URL to share specific country view

![Screenshot2](assets/screenshots/2.png)
![Screenshot3](assets/screenshots/3.png)

## Built With

- Vanilla JavaScript (ES6+)
- [Leaflet.js](https://leafletjs.com/) - Interactive maps
- [OpenStreetMap](https://www.openstreetmap.org/) - Map tiles
- [Natural Earth](https://www.naturalearthdata.com/) - Country data
- [REST Countries API](https://restcountries.com/) - Additional data

## Troubleshooting

**Map doesn't load?**
- Use a local server (not file://)
- Check internet connection
- Try a different browser

**Data doesn't load?**
- Verify `data/countries.geojson` exists
- Check browser console for errors
- Clear browser cache

**Port already in use?**
```bash
python -m http.server 3000  # Use different port
```

## License

MIT License - see [LICENSE](LICENSE) file.

## Contributions

Feel free to contribute to this project and help me improve this project