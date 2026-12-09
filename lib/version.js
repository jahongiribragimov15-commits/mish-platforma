// Иловадаги расмий версия: package.json'даги «1.2.0» → «v1.2» (профил ва бош саҳифа пастида кўринади).
import pkg from '../package.json'

export const APP_VERSION = 'v' + String(pkg.version || '1.2.0').split('.').slice(0, 2).join('.')
