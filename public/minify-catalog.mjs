export const minifyRevision = 'd24d638b88724213cff06c2c51df4e926bbc05ef';
// Metadata based on upstream directory names and descriptions; descriptions independently paraphrased.
export const minifyMods = Object.freeze([
  {
    "id": "mute-ambient",
    "name": "Mute Ambient Sounds",
    "title": "Отключить фоновые звуки",
    "group": "sound",
    "status": "partial",
    "description": "Убирает перечисленные в Minify фоновые звуки карты, сохраняя звуки способностей.",
    "descriptionEn": "Mutes the listed map ambience while preserving ability sounds.",
    "icon": "wave"
  },
  {
    "id": "mute-announcer",
    "name": "Mute Default Announcer",
    "title": "Отключить стандартного диктора",
    "group": "sound",
    "status": "active",
    "description": "Приглушает стандартные голосовые объявления. Пользовательская озвучка остаётся.",
    "descriptionEn": "Mutes stock announcer audio. Custom announcers stay unchanged.",
    "icon": "speaker"
  },
  {
    "id": "mute-kill-spree",
    "name": "Mute Default Kill Spree Sounds",
    "title": "Отключить объявление серий",
    "group": "sound",
    "status": "active",
    "description": "Убирает стандартные реплики о сериях убийств, не заменяя пользовательские.",
    "descriptionEn": "Mutes stock killstreak announcements, but not custom announcers.",
    "icon": "badge"
  },
  {
    "id": "mute-taunts",
    "name": "Mute Taunt Sounds",
    "title": "Отключить звуки насмешек",
    "group": "sound",
    "status": "active",
    "description": "Отключает звуковые ресурсы, помеченные как насмешки.",
    "descriptionEn": "Mutes audio resources explicitly labeled as taunts.",
    "icon": "taunt"
  },
  {
    "id": "mute-voice-lines",
    "name": "Mute Voice Line Sounds",
    "title": "Отключить реплики колеса чата",
    "group": "sound",
    "status": "partial",
    "description": "Приглушает звуковые панели и реплики болельщиков/комментаторов. Обычные реплики героев и сигналы матча сохранены.",
    "descriptionEn": "Mutes soundboard and fan/talent clips; normal hero lines and match cues stay intact.",
    "icon": "bubble"
  },
  {
    "id": "remove-sprays",
    "name": "Remove Sprays",
    "title": "Скрыть спреи",
    "group": "visual",
    "status": "active",
    "description": "Скрывает декоративные спреи и звук их нанесения.",
    "descriptionEn": "Hides cosmetic sprays and their playback sound.",
    "icon": "spray"
  },
  {
    "id": "remove-weather",
    "name": "Remove Weather Effects",
    "title": "Скрыть декоративную погоду",
    "group": "visual",
    "status": "partial",
    "description": "Отключает косметические погодные эффекты и сопутствующий гром. Игровые эффекты и карта не меняются.",
    "descriptionEn": "Disables cosmetic weather effects and associated thunder, not gameplay effects or map geometry.",
    "icon": "weather"
  },
  {
    "id": "background-image",
    "name": "Custom Background Image",
    "title": "Изображение на фоне меню",
    "group": "minify",
    "status": "external",
    "description": "Подставляет пользовательское изображение на фон главного меню.",
    "descriptionEn": "Uses a custom still image in the main menu.",
    "icon": "image",
    "preview": "/minify-preview/background-image.jpg"
  },
  {
    "id": "background-video",
    "name": "Custom Background Video",
    "title": "Видео на фоне меню",
    "group": "minify",
    "status": "external",
    "description": "Использует пользовательское видео как фон меню.",
    "descriptionEn": "Uses a custom video as the dashboard background.",
    "icon": "play",
    "preview": "/minify-preview/background-video.jpg"
  },
  {
    "id": "custom-fonts",
    "name": "Custom Fonts",
    "title": "Свои шрифты",
    "group": "minify",
    "status": "external",
    "description": "Меняет шрифты интерфейса на выбранный пользователем.",
    "descriptionEn": "Replaces the game interface fonts with a chosen font.",
    "icon": "font",
    "preview": "/minify-preview/custom-fonts.jpg"
  },
  {
    "id": "custom-grids",
    "name": "Custom Hero Grids",
    "title": "Свои сетки героев",
    "group": "minify",
    "status": "external",
    "description": "Импортирует дополнительные варианты сетки героев без замены собственных.",
    "descriptionEn": "Imports additional hero grids without replacing the user's layouts.",
    "icon": "grid"
  },
  {
    "id": "remove-hero-renders",
    "name": "Remove Hero Renders",
    "title": "Скрыть 3D-превью героев",
    "group": "interface",
    "status": "active",
    "description": "Убирает тяжёлые рендеры героев из меню.",
    "descriptionEn": "Hides hero model previews from the game menus.",
    "icon": "hero",
    "preview": "/minify-preview/remove-hero-renders.jpg"
  },
  {
    "id": "remove-menu-background",
    "name": "Remove Main Menu Background",
    "title": "Скрыть фон главного меню",
    "group": "interface",
    "status": "active",
    "description": "Отключает фон основного меню.",
    "descriptionEn": "Hides the main menu background.",
    "icon": "image",
    "preview": "/minify-preview/remove-menu-background.jpg"
  },
  {
    "id": "remove-showcases",
    "name": "Remove Showcases",
    "title": "Скрыть витрины профиля",
    "group": "interface",
    "status": "active",
    "description": "Убирает витрины и анимации профиля.",
    "descriptionEn": "Hides profile showcases and animation.",
    "icon": "grid",
    "preview": "/minify-preview/remove-showcases.jpg"
  },
  {
    "id": "hero-grid-layout",
    "name": "Revamp Hero Grid Layout",
    "title": "Увеличить карточки героев",
    "group": "interface",
    "status": "partial",
    "description": "Увеличивает карточки и упрощает оформление сетки.",
    "descriptionEn": "Enlarges cards and simplifies the hero grid.",
    "icon": "grid",
    "preview": "/minify-preview/hero-grid-layout.jpg"
  },
  {
    "id": "hud-position",
    "name": "Reposition & Rescale HUD",
    "title": "Масштаб и положение HUD",
    "group": "interface",
    "status": "active",
    "description": "Настраивает размеры и положение элементов HUD.",
    "descriptionEn": "Adjusts the position and scale of HUD elements.",
    "icon": "layout",
    "preview": "/minify-preview/hud-position.jpg"
  },
  {
    "id": "transparent-hud",
    "name": "Transparent HUD",
    "title": "Прозрачный HUD",
    "group": "interface",
    "status": "active",
    "description": "Делает элементы HUD прозрачнее; совместимость зависит от темы.",
    "descriptionEn": "Makes HUD elements more transparent; compatibility depends on HUD skin.",
    "icon": "layout",
    "preview": "/minify-preview/transparent-hud.jpg"
  },
  {
    "id": "stat-site-buttons",
    "name": "Stat Site Buttons",
    "title": "Кнопки сайтов статистики",
    "group": "minify",
    "status": "external",
    "description": "Добавляет ссылки на сайты статистики в профили и меню.",
    "descriptionEn": "Adds statistics-site links to profiles and menus.",
    "icon": "link",
    "preview": "/minify-preview/stat-site-buttons.jpg"
  },
  {
    "id": "opendota-guides",
    "name": "OpenDotaGuides Guides",
    "title": "Гайды OpenDotaGuides",
    "group": "minify",
    "status": "external",
    "description": "Подставляет альтернативные гайды вместо стандартных.",
    "descriptionEn": "Uses alternative guides in place of stock guides.",
    "icon": "book",
    "preview": "/minify-preview/opendota-guides.jpg"
  },
  {
    "id": "revert-ping-sounds",
    "name": "Revert Ping Sounds",
    "title": "Старые звуки сигналов",
    "group": "minify",
    "status": "external",
    "description": "Старые звуки сигналов. Настройки и сборка через Dota2-Minify.",
    "descriptionEn": "Revert Ping Sounds. Configured and built by Dota2-Minify.",
    "icon": "sliders"
  },
  {
    "id": "remove-pings",
    "name": "Remove Pings",
    "title": "Скрыть сигналы",
    "group": "sound",
    "status": "active",
    "description": "Отключает звуки и визуальные сигналы пингов.",
    "descriptionEn": "Mutes ping sounds and hides ping particles.",
    "icon": "bubble"
  },
  {
    "id": "random-tweaks",
    "name": "Random Tweaks",
    "title": "Разные настройки",
    "group": "minify",
    "status": "external",
    "description": "Разные настройки. Настройки и сборка через Dota2-Minify.",
    "descriptionEn": "Random Tweaks. Configured and built by Dota2-Minify.",
    "icon": "sliders"
  },
  {
    "id": "auto-accept",
    "name": "Auto Accept Match",
    "title": "Автопринятие матча",
    "group": "minify",
    "status": "external",
    "description": "Автопринятие матча. Настройки и сборка через Dota2-Minify.",
    "descriptionEn": "Auto Accept Match. Configured and built by Dota2-Minify.",
    "icon": "sliders"
  },
  {
    "id": "dark-terrain",
    "name": "Dark Terrain",
    "title": "Тёмный ландшафт",
    "group": "minify",
    "status": "external",
    "description": "Тёмный ландшафт. Настройки и сборка через Dota2-Minify.",
    "descriptionEn": "Dark Terrain. Configured and built by Dota2-Minify.",
    "icon": "sliders"
  },
  {
    "id": "minify-attacks",
    "name": "Minify Base Attacks",
    "title": "Упрощение атак",
    "group": "visual",
    "status": "active",
    "description": "Упрощает эффекты обычных атак по списку Minify.",
    "descriptionEn": "Reduces base attack effects listed by Minify.",
    "icon": "weather"
  },
  {
    "id": "minify-spells",
    "name": "Minify Spells & Items",
    "title": "Упрощение способностей и предметов",
    "group": "visual",
    "status": "active",
    "description": "Скрывает часть эффектов способностей и предметов. Может убрать важные подсказки.",
    "descriptionEn": "Reduces spell and item effects. May hide important cues.",
    "icon": "weather"
  },
  {
    "id": "misc-optimization",
    "name": "Misc Optimization",
    "title": "Разная оптимизация",
    "group": "visual",
    "status": "partial",
    "description": "Убирает часть декоративных частиц карты и статуй. Эффекты курьеров сохранены.",
    "descriptionEn": "Reduces map and effigy particles. Courier effects are preserved.",
    "icon": "weather"
  },
  {
    "id": "remove-foliage",
    "name": "Remove Foliage",
    "title": "Скрыть растительность",
    "group": "visual",
    "status": "partial",
    "description": "Скрывает декоративные модели и материалы растительности. Не меняет лестницы.",
    "descriptionEn": "Hides decorative foliage models and materials. Keeps stairs.",
    "icon": "weather"
  },
  {
    "id": "remove-river",
    "name": "Remove River",
    "title": "Скрыть реку",
    "group": "visual",
    "status": "active",
    "description": "Убирает указанные в Minify эффекты воды, водопадов и лавы.",
    "descriptionEn": "Hides water, waterfall and lava effects listed by Minify.",
    "icon": "weather"
  },
  {
    "id": "repopulate-query-hud",
    "name": "Repopulate Unit Query HUD",
    "title": "Панель информации о юните",
    "group": "minify",
    "status": "external",
    "description": "Панель информации о юните. Настройки и сборка через Dota2-Minify.",
    "descriptionEn": "Repopulate Unit Query HUD. Configured and built by Dota2-Minify.",
    "icon": "sliders"
  },
  {
    "id": "show-networth",
    "name": "Show NetWorth",
    "title": "Показать Net Worth",
    "group": "minify",
    "status": "external",
    "description": "Показать Net Worth. Настройки и сборка через Dota2-Minify.",
    "descriptionEn": "Show NetWorth. Configured and built by Dota2-Minify.",
    "icon": "sliders"
  },
  {
    "id": "tree-mod",
    "name": "Tree Mod",
    "title": "Заменить деревья",
    "group": "minify",
    "status": "external",
    "description": "Заменить деревья. Настройки и сборка через Dota2-Minify.",
    "descriptionEn": "Tree Mod. Configured and built by Dota2-Minify.",
    "icon": "sliders"
  }
]);
export const minifyBuildIds = new Set(minifyMods.filter(m => ['active','partial'].includes(m.status)).map(m=>m.id));
export function normalizedTweaks(value) { return [...new Set((Array.isArray(value)?value:[]).filter(v=>typeof v==='string' && minifyBuildIds.has(v)))]; }
