document.addEventListener('DOMContentLoaded', function() {
    const themeSwitch = document.querySelector('.theme_switch input[type="checkbox"]');
    const themeSwitchMovil = document.querySelector('.theme_switch_movil input[type="checkbox"]');
    const root = document.documentElement;

    function changeColors(isDarkTheme) {
        const properties = isDarkTheme ? {
            '--primary': '#FB9409',
            '--secondary': '#B45A23',
            '--base1': '#1D1D1F',
            '--base2': '#333333',
            '--content-bg': '#272729',
            '--text1': '#F5F5F7',
            '--text2': '#CCCCCC',
            '--text3': '#444444',
            '--gray': '#AAAAAA',
            '--glass-text': '#F5F5F7',
            '--glass-edge': '#FFFFFF14',
            '--glass-fill': 'linear-gradient(180deg, #3E3E438C, #1C1C1E80 55%, #28282C8C)',
            '--glass-solid': '#2A2A2DF5',
            '--glass-light': '0.68',
            '--glass-bevel': '0.9',
            '--glass-glint': '#FFFFFFA6',
            '--glass-glint-low': '#FFFFFF4D',
            '--glass-inner': '#FFFFFF1A',
            '--glass-line': '#00000066',
            '--glass-shadow': '#000000A6',
            '--footer': '#111111',
            '--footer-text': '#444444',
            '--primary_transparent': '#3183FFAA',
            '--secondary_transparent': '#B45A23AA',
            '--primary-glow': '#FB94094D',
            '--shadow-color': '#00000066',
            '--particle-rgb': '251, 148, 9'
        } : {
            '--primary': '#3183FF',
            '--secondary': '#2566C8',
            '--base1': '#F5F5F7',
            '--base2': '#FFFFFF',
            '--content-bg': '#EBEBED',
            '--text1': '#1D1D1F',
            '--text2': '#666666',
            '--text3': '#BBBBBB',
            '--gray': '#AAAAAA',
            '--glass-text': '#1D1D1F',
            '--glass-edge': '#FFFFFF2E',
            '--glass-fill': 'linear-gradient(180deg, #FFFFFFA6, #FFFFFF85 55%, #FFFFFF99)',
            '--glass-solid': '#FAFAFCF2',
            '--glass-light': '1',
            '--glass-bevel': '0.94',
            '--glass-glint': '#FFFFFF',
            '--glass-glint-low': '#FFFFFFB3',
            '--glass-inner': '#1E3A6E40',
            '--glass-line': '#16346B3D',
            '--glass-shadow': '#16346B4D',
            '--footer': '#CCCCCC',
            '--footer-text': '#1D1D1F',
            '--primary_transparent': '#3183FFAA',
            '--secondary_transparent': '#2566C8AA',
            '--primary-glow': '#3183FF4D',
            '--shadow-color': '#16346B33',
            '--particle-rgb': '90, 130, 200'
        };

        for (const [key, value] of Object.entries(properties)) {
            root.style.setProperty(key, value);
        }
    }

    function saveThemeState(isDarkTheme) {
        localStorage.setItem('isDarkTheme', isDarkTheme);
    }

    function loadThemeState() {
        const savedState = localStorage.getItem('isDarkTheme');
        if (savedState !== null) {
            const isDarkTheme = savedState === 'true';
            changeColors(isDarkTheme);
            themeSwitch.checked = isDarkTheme;
            themeSwitchMovil.checked = isDarkTheme;
        }
    }

    function handleThemeChange() {
        const isDarkTheme = this.checked;
        changeColors(isDarkTheme);
        saveThemeState(isDarkTheme);
    }

    themeSwitch.addEventListener('change', handleThemeChange);
    themeSwitchMovil.addEventListener('change', handleThemeChange);

    loadThemeState();
});
