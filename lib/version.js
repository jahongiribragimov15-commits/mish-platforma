// Иловадаги расмий версия: package.json'даги «1.2.0» → «v1.2», «1.2.1» → «v1.2.1» (профил ва бош саҳифа пастида кўринади).
import pkg from '../package.json'

const [major, minor, patch] = String(pkg.version || '1.2.0').split('.')
export const APP_VERSION = 'v' + major + '.' + (minor || '0') + (patch && patch !== '0' ? '.' + patch : '')
