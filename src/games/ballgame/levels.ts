import type { Level } from "./physics";

// Çizgiyle Top'un 12 bölümü (kullanıcı kararı 2026-12-26: mürekkep sınırı, 12 bölüm). Kolaydan zora: tek rampa, öbür
// yön, duvar, yasak alan, zikzak, üstü kapalı sepet, U çizgisi, dar ağız, uçuş... Her bölümün çözülebildiğini
// `tests/ball-game.test.cjs` örnek çözümüyle denetler (mürekkep de yeter).

const cup = (x: number, y: number, width = 150, height = 80) => ({ x, y, width, height });

export const LEVELS: readonly Level[] = [
    {
        name: "İlk Rampa",
        ball: { x: 180, y: 120 },
        cup: cup(800, 930),
        ink: 1000,
        stars: [{ x: 330, y: 380 }, { x: 500, y: 540 }, { x: 650, y: 690 }]
    },
    {
        name: "Öbür Yana",
        ball: { x: 820, y: 120 },
        cup: cup(200, 930),
        ink: 1000,
        stars: [{ x: 670, y: 380 }, { x: 500, y: 540 }, { x: 350, y: 690 }]
    },
    {
        name: "Kısa Mürekkep",
        ball: { x: 500, y: 100 },
        cup: cup(840, 930),
        ink: 400,
        stars: [{ x: 600, y: 300 }, { x: 722, y: 492 }, { x: 800, y: 700 }]
    },
    {
        name: "Duvar",
        ball: { x: 180, y: 100 },
        cup: cup(810, 930),
        ink: 800,
        walls: [[{ x: 500, y: 430 }, { x: 500, y: 1000 }]],
        stars: [{ x: 330, y: 280 }, { x: 600, y: 385 }, { x: 760, y: 640 }]
    },
    {
        name: "Yasak Bölge",
        ball: { x: 150, y: 100 },
        cup: cup(840, 930),
        ink: 1500,
        zones: [{ x: 280, y: 330, width: 440, height: 420 }],
        stars: [{ x: 330, y: 240 }, { x: 870, y: 330 }, { x: 840, y: 650 }]
    },
    {
        name: "Zikzak",
        ball: { x: 150, y: 90 },
        cup: cup(170, 940),
        ink: 1500,
        walls: [[{ x: 60, y: 470 }, { x: 420, y: 470 }]],
        stars: [{ x: 400, y: 320 }, { x: 760, y: 520 }, { x: 420, y: 760 }]
    },
    {
        name: "Çatı",
        ball: { x: 500, y: 90 },
        cup: cup(500, 940),
        ink: 1050,
        walls: [[{ x: 330, y: 700 }, { x: 670, y: 700 }]],
        stars: [{ x: 270, y: 410 }, { x: 130, y: 650 }, { x: 330, y: 775 }]
    },
    {
        name: "U Dönüşü",
        ball: { x: 880, y: 90 },
        cup: cup(100, 690, 170, 80),
        ink: 1050,
        walls: [[{ x: 500, y: 150 }, { x: 500, y: 600 }]],
        zones: [{ x: 0, y: 700, width: 1000, height: 300 }],
        stars: [{ x: 760, y: 420 }, { x: 500, y: 660 }, { x: 300, y: 560 }]
    },
    {
        name: "Dar Ağız",
        ball: { x: 150, y: 100 },
        cup: cup(780, 930, 70, 90),
        ink: 850,
        stars: [{ x: 300, y: 360 }, { x: 520, y: 560 }, { x: 700, y: 740 }]
    },
    {
        name: "Kanal",
        ball: { x: 820, y: 90 },
        cup: cup(180, 930),
        ink: 1100,
        walls: [
            [{ x: 380, y: 0 }, { x: 380, y: 700 }],
            [{ x: 620, y: 0 }, { x: 620, y: 540 }]
        ],
        stars: [{ x: 700, y: 520 }, { x: 500, y: 700 }, { x: 290, y: 820 }]
    },
    {
        name: "Uçuş",
        ball: { x: 120, y: 90 },
        cup: cup(840, 760),
        ink: 700,
        walls: [[{ x: 765, y: 760 }, { x: 765, y: 1000 }], [{ x: 915, y: 760 }, { x: 915, y: 1000 }]],
        zones: [{ x: 560, y: 0, width: 440, height: 1000 }],
        stars: [{ x: 250, y: 300 }, { x: 430, y: 400 }, { x: 680, y: 540 }]
    },
    {
        name: "Son Bölüm",
        ball: { x: 860, y: 90 },
        cup: cup(170, 940, 120, 80),
        ink: 1250,
        walls: [[{ x: 640, y: 0 }, { x: 640, y: 560 }], [{ x: 300, y: 730 }, { x: 300, y: 1000 }]],
        zones: [{ x: 0, y: 0, width: 600, height: 520 }],
        stars: [{ x: 720, y: 480 }, { x: 420, y: 625 }, { x: 160, y: 710 }]
    }
];
