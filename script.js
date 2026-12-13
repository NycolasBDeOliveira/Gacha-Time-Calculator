
/* =========================================
   ELEMENTOS HTML
========================================= */

const $ = id => document.getElementById(id);

const money = $("money");
const stars = $("stars");
const speed = $("speed");
const vip = $("vip");
const world = $("world");
const customWorld = $("customWorld");
const autoSell = $("autoSell");

const reverseTime = $("reverseTime");
const reverseUnit = $("reverseUnit");

const resetButton = $("resetButton");
const copyButton = $("copyButton");
const themeButton = $("themeButton");

/* =========================================
   ABREVIAÇÕES NUMÉRICAS
   K, M, B, T, Qa, Qi... aa, ab...
========================================= */

const NAMED = [
    "", "K", "M", "B", "T", "Qa", "Qi", "Sx",
    "Sp", "Oc", "No", "Dc", "UDc", "DDc", "TDc",
    "QaDc", "QiDc", "SxDc", "SpDc", "OcDc", "NoDc", "Vg"
];

const reserved = Object.create(null);
const names = NAMED.slice();
const byName = Object.create(null);

let genLen = 2;
let genK = 0;

const MAX_TIER = 10000;
const MAX_EXP = MAX_TIER * 3;

NAMED.forEach((name, index) => {
    reserved[name.toLowerCase()] = true;

    if (index) {
        byName[name.toLowerCase()] = index;
    }
});

/* =========================================
   APELIDOS DE ABREVIAÇÃO (SÓ PARA DIGITAR)
   bi, bil, bilhão, tr, tri, trilhão, mil...
   O resultado continua saindo como K, M, B, T...
========================================= */

const ALIASES = Object.create(null);

function addAlias(alias, tier) {
    // O primeiro que chegar fica com o apelido
    if (alias in ALIASES) return;

    // As abreviações oficiais (K, M, B, T...) nunca são trocadas
    if (byName[alias] !== undefined && byName[alias] !== tier) return;

    ALIASES[alias] = tier;

    // Impede que o gerador (aa, ab...) crie um nome igual
    reserved[alias] = true;
}

// Cada palavra vira todos os começos possíveis dela
function addAliases(tier, words, minLength, extras) {
    words.forEach(word => {
        for (let i = minLength; i <= word.length; i++) {
            addAlias(word.slice(0, i), tier);
        }
    });

    (extras || []).forEach(alias => addAlias(alias, tier));
}

addAliases(1, ["mil"], 3, ["k"]);
addAliases(1, ["thousand", "thousands"], 2);

addAliases(2, ["milhao", "milhoes", "million", "millions", "millon", "millones"], 4, ["m", "mi", "mio"]);
addAliases(3, ["bilhao", "bilhoes", "billion", "billions"], 1, ["bn", "bln"]);
addAliases(4, ["trilhao", "trilhoes", "trillion", "trillions"], 1, ["tn"]);

addAliases(5, ["quadrilhao", "quadrilhoes", "quadrillion", "quatrilhao", "quatrilhoes"], 3);
addAliases(6, ["quintilhao", "quintilhoes", "quintillion"], 3);
addAliases(7, ["sextilhao", "sextilhoes", "sextillion"], 3);
addAliases(8, ["septilhao", "septilhoes", "septillion"], 3);
addAliases(9, ["octilhao", "octilhoes", "octillion"], 3);
addAliases(10, ["nonilhao", "nonilhoes", "nonillion"], 3);
addAliases(11, ["decilhao", "decilhoes", "decillion"], 3);

function genName(length, k) {
    let result = "";

    for (let i = 0; i < length; i++) {
        result = String.fromCharCode(97 + (k % 26)) + result;
        k = Math.floor(k / 26);
    }

    return result;
}

function extendNames() {
    for (;;) {
        if (genK >= Math.pow(26, genLen)) {
            genLen++;
            genK = 0;
            continue;
        }

        const name = genName(genLen, genK++);

        if (reserved[name]) continue;

        names.push(name);
        byName[name] = names.length - 1;

        return;
    }
}

function ensureTier(tier) {
    while (names.length <= tier) {
        extendNames();
    }
}

/* =========================================
   FORMATAÇÃO E CONVERSÃO DE VALORES
========================================= */

let LANG = "pt";
let SEP = ",";

// Formata números grandes com abreviações
function formatMoney(value, decimals = 2) {
    if (value < 1000n) {
        return value.toString();
    }

    const str = value.toString();
    let tier = Math.floor((str.length - 1) / 3);

    ensureTier(tier);

    let power = 10n ** BigInt(tier * 3);
    const scale = 10n ** BigInt(decimals);

    let rounded = (value * scale + power / 2n) / power;

    if (rounded >= 1000n * scale) {
        tier++;
        ensureTier(tier);

        power *= 1000n;
        rounded = (value * scale + power / 2n) / power;
    }

    const fraction = (rounded % scale)
        .toString()
        .padStart(decimals, "0")
        .replace(/0+$/, "");

    return (
        (rounded / scale).toString() +
        (fraction ? SEP + fraction : "") +
        names[tier]
    );
}

// Adiciona separadores de milhares
function group(value) {
    return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// Converte valores como K, M, B, T, Qa e Qi
function parseAmount(input) {
    // Remove espaços e acentos (bilhão -> bilhao) e o ponto final (bil.)
    const text = String(input)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, "")
        .replace(/([a-z])\.$/i, "$1");

    if (!text) return 0n;

    const match = text.match(/^([0-9.,]*)(?:e([+-]?\d+))?([a-z]*)$/i);

    if (!match || !match[1]) return null;

    let number = match[1];

    // Reconhece separadores de milhares
    if (/^\d{1,3}([.,]\d{3})+$/.test(number)) {
        number = number.replace(/[.,]/g, "");
    } else {
        number = number.replace(",", ".");

        if ((number.match(/\./g) || []).length > 1) {
            return null;
        }
    }

    const parts = number.split(".");
    const integer = parts[0] || "0";
    const fraction = parts[1] || "";

    let exponent = match[2] ? parseInt(match[2], 10) : 0;

    // Identifica o sufixo numérico
    if (match[3]) {
        const suffix = match[3].toLowerCase();

        let tier = ALIASES[suffix];

        if (tier === undefined) tier = byName[suffix];

        while (tier === undefined && names.length < MAX_TIER) {
            extendNames();
            tier = byName[suffix];
        }

        if (tier === undefined) return null;

        exponent += tier * 3;
    }

    const finalExponent = exponent - fraction.length;

    if (exponent > MAX_EXP || finalExponent < -100000) {
        return null;
    }

    const digits = BigInt(integer + fraction);

    return finalExponent >= 0
        ? digits * (10n ** BigInt(finalExponent))
        : digits / (10n ** BigInt(-finalExponent));
}

/* =========================================
   CONFIGURAÇÕES DO JOGO
========================================= */

// Custo por estrela em cada mundo
const WORLDS = [
    10n,       // Mundo 1 - Namek
    50n,       // Mundo 2 - Naruto
    500n,      // Mundo 3 - AoT
    5000n,     // Mundo 4 - Bleach
    25000n,    // Mundo 5 - Demon Slayer
    125000n,   // Mundo 6 - HxH
    750000n,   // Mundo 7 - Tokyo Ghoul
    4000000n   // Mundo 8 - Jojo
];

// Auto Sell: dinheiro devolvido por estrela aberta em cada mundo
// (valores guardados em centésimos: 267n = 2,67)
// Personagens comuns
const AUTO_SELL_COMMON = [
    100n,
    367n,
    3733n,
    38000n,
    194000n,
    987000n,
    6041000n,
    32858000n
];

// Personagens raros
const AUTO_SELL_RARE = [
    200n,
    733n,
    7000n,
    70000n,
    350000n,
    1750000n,
    10500000n,
    56000000n
];

// Personagens épicos
const AUTO_SELL_EPIC = [
    267n,
    1033n,
    10000n,
    97667n,
    478000n,
    2338000n,
    13726000n,
    71667000n
];

// Personagens lendários
const AUTO_SELL_LEGENDARY = [
    1200n,
    1500n,
    14933n,
    147000n,
    725000n,
    3566000n,
    21056000n,
    110000000n
];

// Tipos de personagem do Auto Sell (na ordem em que aparecem na aba)
const RARITIES = [
    { key: "common", sell: AUTO_SELL_COMMON, kind: "kindCommon", one: "kindCommonOne" },
    { key: "rare", sell: AUTO_SELL_RARE, kind: "kindRare", one: "kindRareOne" },
    { key: "epic", sell: AUTO_SELL_EPIC, kind: "kindEpic", one: "kindEpicOne" },
    { key: "legendary", sell: AUTO_SELL_LEGENDARY, kind: "kindLegendary", one: "kindLegendaryOne" }
];

// O que está ligado na aba Auto Sell e a % de cada tipo
const autoSellState = {
    common: { on: false, rate: "0" },
    rare: { on: false, rate: "0" },
    epic: { on: false, rate: "0" },
    legendary: { on: false, rate: "0" }
};

// Multiplicadores de velocidade
const SPEEDS = [
    [1n, 1n],
    [2n, 1n],
    [5n, 4n],
    [5n, 2n]
];

// Multiplicadores VIP
// Sem VIP = 100%
// Com VIP = 75%
// Os valores do cálculo são guardados multiplicados por SCALE (400),
// assim o desconto do VIP (x0,75) e os centavos do Auto Sell não perdem precisão
const SCALE = 400n;

const VIP_MULTIPLIERS = [SCALE, SCALE * 3n / 4n];

// Tempo base de abertura
const BASE_MS = 5150n;

// Conversão de horas e dias para milissegundos
const RUNITS = [
    3600000n,
    86400000n
];

// Considera um ano de 360 dias
const YEAR_MS = 360n * 86400n * 1000n;

/* =========================================
   TRADUÇÕES
========================================= */

const TEXT = {
    pt: {
        subtitle: "Calcule por quanto tempo seu dinheiro será suficiente para roletar.",
        tabs: ["⏳ Quanto tempo dura", "🎯 Quanto eu preciso", "📊 Comparar mundos", "♻️ Auto Sell"],

        money: "💸 Dinheiro disponível",
        stars: "⭐ Estrelas por abertura",
        speed: "⚡ Velocidade",
        vip: "👑 Gamepass VIP",
        world: "🌎 Mundo / Custo por estrela",
        worldPrefix: "Mundo",
        worldCustom: "✏️ Personalizado",
        customWorldLabel: "✏️ Custo por estrela (mundo personalizado)",
        customWorldHint: "Digite quanto custa cada estrela nesse mundo. Pode usar K, M, B, bi, tri...",
        autoSellCustom: "Mundo personalizado: o Auto Sell não é contado, porque não há valores de venda para esse mundo.",

        result: "⏳ RESULTADO DO CÁLCULO",
        openings: "🎰 Total de aberturas",
        totalStars: "🌟 Total de estrelas",
        used: "💰 Dinheiro utilizado",
        left: "🪙 Dinheiro restante",

        reverseTitle: "🎯 Para jogar esse tempo, você precisa de",
        time: "Tempo desejado",
        unit: "Unidade",
        units: ["Horas", "Dias"],
        neededMoney: "💸 Dinheiro necessário",
        neededOpenings: "🎰 Aberturas necessárias",

        compareTitle: "📊 Seu dinheiro em cada mundo",
        compareHeads: ["Mundo", "Custo/estrela", "Aberturas", "Tempo"],

        reset: "🔄 Restaurar configurações",
        copy: "📋 Copiar resultado",
        copied: "✅ Copiado!",

        footer: "Desenvolvido por: Nycolxs e Zenox",

        speeds: [
            "Normal (1x)",
            "Fast Open (2x)",
            "25% (1,25x)",
            "Fast Open + 25% (2,5x)"
        ],

        vips: [
            "Desativado",
            "Ativado (25% de desconto)"
        ],

        years: "anos",
        longMany: "Do Mundo {n} para baixo você roleta por 1 ano ou mais",
        longOne: "No Mundo {n} você roleta por 1 ano ou mais",

        invalid: "Valor inválido. Use números e sufixos como K, M, B/bi, T/tri, Qa... ou aa, ab...",

        scale: "Escala: K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc... Vg, aa, ab... sem limite.",

        autoSell: "♻️ Com Auto Sell, a calculadora conta a venda automática dos personagens {plural} de todos os mundos: cada personagem {singular} vendido devolve dinheiro, e a porcentagem de {plural} ajusta quantos dos personagens abertos realmente são vendidos. É apenas uma estimativa, o resultado real pode variar. \"Dinheiro utilizado\" é o gasto líquido (já descontando o que voltou).",
        autoSellOff: "♻️ Sem Auto Sell: nenhum dinheiro volta das vendas, o cálculo usa só o custo cheio de cada abertura.",
        compareNoSell: "♻️ Esta comparação não conta o Auto Sell.",
        autoSellShort: "♻️ Com Auto Sell ({kind}) — estimativa",
        autoSellShortOff: "♻️ Sem Auto Sell",
        autoSellLabel: "♻️ Auto Sell",
        autoSellOptions: ["Com Auto Sell (estimativa)", "Sem Auto Sell"],
        invalidRateSum: "A soma das porcentagens não pode passar de 100%.",
        infoButton: "ℹ️ Como funciona o Auto Sell?",
        autoSellSelectHint: "Escolha os tipos e as % na aba Auto Sell.",
        autoSellSelectHintBad: "Confira as % na aba Auto Sell.",
        autoSellPanelTitle: "Auto-Sell",
        autoSellPanelHint: "Digite a % de cada tipo entre os personagens abertos (a soma não pode passar de 100%). Só vale com “Com Auto Sell” nas outras abas.",
        autoSellNone: "Nenhum tipo está ligado no Auto Sell, então nada é devolvido. Ligue os tipos na aba Auto Sell.",
        autoSellInfinite: "Com essas %, o Auto Sell devolve pelo menos o que a abertura custa neste mundo, então o dinheiro nunca acaba (∞). Confira as %.",
        exampleButton: "💡 Exemplo de como preencher as %",
        exampleMythical: "Mítico",
        exampleAlt: "Tela de chances do jogo: Common 41,17% (duas vezes), Rare 12,03%, Epic 4,38%, Legendary 1,18% e Mythical 0,07%",
        exampleIntro: "No jogo, cada personagem mostra a sua chance de sair, como na imagem e nos quadradinhos acima. A % do Auto Sell é a soma das chances de todos os personagens do mesmo tipo. Aqui o Comum aparece duas vezes: 41,17% + 41,17% = 82,34%.",
        exampleFill: "Então, nesta aba, ligue Comum, Raro, Épico e Lendário e digite 82,34, 12,03, 4,38 e 1,18. O Mítico não tem Auto Sell na calculadora, então fica de fora. A soma (99,93%) não passa de 100%, está certo.",
        exampleMean: "Na prática, a cada 100 estrelas abertas, cerca de 82 são comuns, 12 raras, 4 épicas e 1 lendária, e cada uma devolve o valor de venda do seu tipo.",
        rarityNames: ["Comum", "Raro", "Épico", "Lendário"],
        kindEpic: "épicos",
        kindEpicOne: "épico",
        kindLegendary: "lendários",
        kindLegendaryOne: "lendário",
        kindCommon: "comuns",
        kindRare: "raros",
        kindCommonOne: "comum",
        kindRareOne: "raro",
        kindAnd: "e",
        kindOr: "ou",
        invalidRate: "Use um valor de 0 a 100.",

        readAs: "Interpretado como",
        moneyPlaceholder: "Ex.: 100K, 10M, 1bi, 1tri"
    },

    en: {
        subtitle: "Calculate how long your money will last while rolling.",
        tabs: ["⏳ How long it lasts", "🎯 How much I need", "📊 Compare worlds", "♻️ Auto Sell"],

        money: "💸 Available money",
        stars: "⭐ Stars per opening",
        speed: "⚡ Speed",
        vip: "👑 VIP Gamepass",
        world: "🌎 World / Cost per star",
        worldPrefix: "World",
        worldCustom: "✏️ Custom",
        customWorldLabel: "✏️ Cost per star (custom world)",
        customWorldHint: "Type how much each star costs in this world. You can use K, M, B, bil, tril...",
        autoSellCustom: "Custom world: Auto Sell is not counted, because there are no sell values for this world.",

        result: "⏳ CALCULATION RESULTS",
        openings: "🎰 Total openings",
        totalStars: "🌟 Total stars",
        used: "💰 Money spent",
        left: "🪙 Remaining money",

        reverseTitle: "🎯 To play for this long, you need",
        time: "Desired time",
        unit: "Unit",
        units: ["Hours", "Days"],
        neededMoney: "💸 Money needed",
        neededOpenings: "🎰 Openings needed",

        compareTitle: "📊 Your money in each world",
        compareHeads: ["World", "Cost/star", "Openings", "Time"],

        reset: "🔄 Reset settings",
        copy: "📋 Copy result",
        copied: "✅ Copied!",

        footer: "Developed by: Nycolxs and Zenox",

        speeds: [
            "Normal (1x)",
            "Fast Open (2x)",
            "25% (1.25x)",
            "Fast Open + 25% (2.5x)"
        ],

        vips: [
            "Disabled",
            "Enabled (25% discount)"
        ],

        years: "years",
        longMany: "From World {n} and below you can roll for 1 year or more",
        longOne: "In World {n} you can roll for 1 year or more",

        invalid: "Invalid value. Use numbers and suffixes such as K, M, B/bil, T/tril, Qa... or aa, ab...",

        scale: "Scale: K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc... Vg, aa, ab... no limit.",

        autoSell: "♻️ With Auto Sell, the calculator counts the automatic sale of {plural} characters from every world: each {singular} character sold returns money, and the percentage you set adjusts how many of the opened characters are actually sold. This is only an estimate, real results may vary. \"Money spent\" is the net cost (what came back is already subtracted).",
        autoSellOff: "♻️ Without Auto Sell: no money comes back from sales, the calculation uses only the full cost of each opening.",
        compareNoSell: "♻️ This comparison does not include Auto Sell.",
        autoSellShort: "♻️ With Auto Sell ({kind}) — estimate",
        autoSellShortOff: "♻️ Without Auto Sell",
        autoSellLabel: "♻️ Auto Sell",
        autoSellOptions: ["With Auto Sell (estimate)", "Without Auto Sell"],
        invalidRateSum: "The percentages together cannot exceed 100%.",
        infoButton: "ℹ️ How does Auto Sell work?",
        autoSellSelectHint: "Choose the types and % in the Auto Sell tab.",
        autoSellSelectHintBad: "Check the % in the Auto Sell tab.",
        autoSellPanelTitle: "Auto-Sell",
        autoSellPanelHint: "Enter the % of each type among the opened characters (the total cannot exceed 100%). Only applies with “With Auto Sell” in the other tabs.",
        autoSellNone: "No type is turned on in Auto Sell, so nothing is returned. Turn types on in the Auto Sell tab.",
        autoSellInfinite: "With these %, Auto Sell returns at least what an opening costs in this world, so the money never runs out (∞). Check the %.",
        exampleButton: "💡 Example of how to fill in the %",
        exampleMythical: "Mythical",
        exampleAlt: "Game drop chances screen: Common 41.17% (twice), Rare 12.03%, Epic 4.38%, Legendary 1.18% and Mythical 0.07%",
        exampleIntro: "In the game, each character shows its drop chance, as in the image and the little squares above. The Auto Sell % is the sum of the chances of all characters of the same type. Here Common appears twice: 41.17% + 41.17% = 82.34%.",
        exampleFill: "So, in this tab, turn on Common, Rare, Epic and Legendary and type 82.34, 12.03, 4.38 and 1.18. Mythical has no Auto Sell in the calculator, so it is left out. The total (99.93%) does not exceed 100%, which is fine.",
        exampleMean: "In practice, out of every 100 stars opened, about 82 are common, 12 rare, 4 epic and 1 legendary, and each one returns the sell value of its type.",
        rarityNames: ["Common", "Rare", "Epic", "Legendary"],
        kindEpic: "epic",
        kindEpicOne: "epic",
        kindLegendary: "legendary",
        kindLegendaryOne: "legendary",
        kindCommon: "common",
        kindRare: "rare",
        kindCommonOne: "common",
        kindRareOne: "rare",
        kindAnd: "and",
        kindOr: "or",
        invalidRate: "Use a value from 0 to 100.",

        readAs: "Interpreted as",
        moneyPlaceholder: "e.g. 100K, 10M, 1B, 1T"
    },

    es: {
        subtitle: "Calcula cuánto tiempo durará tu dinero al hacer tiradas.",
        tabs: ["⏳ Cuánto dura", "🎯 Cuánto necesito", "📊 Comparar mundos", "♻️ Auto Sell"],

        money: "💸 Dinero disponible",
        stars: "⭐ Estrellas por apertura",
        speed: "⚡ Velocidad",
        vip: "👑 Gamepass VIP",
        world: "🌎 Mundo / Costo por estrella",
        worldPrefix: "Mundo",
        worldCustom: "✏️ Personalizado",
        customWorldLabel: "✏️ Costo por estrella (mundo personalizado)",
        customWorldHint: "Escribe cuánto cuesta cada estrella en este mundo. Puedes usar K, M, B, bi, tri...",
        autoSellCustom: "Mundo personalizado: el Auto Sell no se cuenta, porque no hay valores de venta para este mundo.",

        result: "⏳ RESULTADO DEL CÁLCULO",
        openings: "🎰 Total de aperturas",
        totalStars: "🌟 Total de estrellas",
        used: "💰 Dinero utilizado",
        left: "🪙 Dinero restante",

        reverseTitle: "🎯 Para jugar ese tiempo, necesitas",
        time: "Tiempo deseado",
        unit: "Unidad",
        units: ["Horas", "Días"],
        neededMoney: "💸 Dinero necesario",
        neededOpenings: "🎰 Aperturas necesarias",

        compareTitle: "📊 Tu dinero en cada mundo",
        compareHeads: ["Mundo", "Costo/estrella", "Aperturas", "Tiempo"],

        reset: "🔄 Restaurar configuración",
        copy: "📋 Copiar resultado",
        copied: "✅ ¡Copiado!",

        footer: "Desarrollado por: Nycolxs y Zenox",

        speeds: [
            "Normal (1x)",
            "Apertura rápida (2x)",
            "25% (1,25x)",
            "Apertura rápida + 25% (2,5x)"
        ],

        vips: [
            "Desactivado",
            "Activado (25% de descuento)"
        ],

        years: "años",
        longMany: "Desde el Mundo {n} hacia abajo puedes girar durante 1 año o más",
        longOne: "En el Mundo {n} puedes girar durante 1 año o más",

        invalid: "Valor inválido. Usa números y sufijos como K, M, B/bi, T/tri, Qa... o aa, ab...",

        scale: "Escala: K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc... Vg, aa, ab... sin límite.",

        autoSell: "♻️ Con Auto Sell, la calculadora cuenta la venta automática de los personajes {plural} de todos los mundos: cada personaje {singular} vendido devuelve dinero, y el porcentaje ajusta cuántos de los personajes abiertos realmente se venden. Es solo una estimación, el resultado real puede variar. \"Dinero utilizado\" es el gasto neto (ya descontando lo que volvió).",
        autoSellOff: "♻️ Sin Auto Sell: no vuelve dinero de las ventas, el cálculo usa solo el costo completo de cada apertura.",
        compareNoSell: "♻️ Esta comparación no cuenta el Auto Sell.",
        autoSellShort: "♻️ Con Auto Sell ({kind}) — estimación",
        autoSellShortOff: "♻️ Sin Auto Sell",
        autoSellLabel: "♻️ Auto Sell",
        autoSellOptions: ["Con Auto Sell (estimación)", "Sin Auto Sell"],
        invalidRateSum: "La suma de los porcentajes no puede pasar de 100%.",
        infoButton: "ℹ️ ¿Cómo funciona el Auto Sell?",
        autoSellSelectHint: "Elige los tipos y los % en la pestaña Auto Sell.",
        autoSellSelectHintBad: "Revisa los % en la pestaña Auto Sell.",
        autoSellPanelTitle: "Auto-Sell",
        autoSellPanelHint: "Escribe el % de cada tipo entre los personajes abiertos (la suma no puede pasar de 100%). Solo vale con “Con Auto Sell” en las otras pestañas.",
        autoSellNone: "Ningún tipo está activado en Auto Sell, así que no se devuelve nada. Activa los tipos en la pestaña Auto Sell.",
        autoSellInfinite: "Con estos %, el Auto Sell devuelve al menos lo que cuesta cada apertura en este mundo, así que el dinero nunca se acaba (∞). Revisa los %.",
        exampleButton: "💡 Ejemplo de cómo llenar los %",
        exampleMythical: "Mítico",
        exampleAlt: "Pantalla de probabilidades del juego: Common 41,17% (dos veces), Rare 12,03%, Epic 4,38%, Legendary 1,18% y Mythical 0,07%",
        exampleIntro: "En el juego, cada personaje muestra su probabilidad de salir, como en la imagen y en los cuadritos de arriba. El % del Auto Sell es la suma de las probabilidades de todos los personajes del mismo tipo. Aquí el Común aparece dos veces: 41,17% + 41,17% = 82,34%.",
        exampleFill: "Entonces, en esta pestaña, activa Común, Raro, Épico y Legendario y escribe 82,34, 12,03, 4,38 y 1,18. El Mítico no tiene Auto Sell en la calculadora, así que se deja fuera. La suma (99,93%) no pasa de 100%, está bien.",
        exampleMean: "En la práctica, de cada 100 estrellas abiertas, unas 82 son comunes, 12 raras, 4 épicas y 1 legendaria, y cada una devuelve el valor de venta de su tipo.",
        rarityNames: ["Común", "Raro", "Épico", "Legendario"],
        kindEpic: "épicos",
        kindEpicOne: "épico",
        kindLegendary: "legendarios",
        kindLegendaryOne: "legendario",
        kindCommon: "comunes",
        kindRare: "raros",
        kindCommonOne: "común",
        kindRareOne: "raro",
        kindAnd: "y",
        kindOr: "o",
        invalidRate: "Usa un valor de 0 a 100.",

        readAs: "Interpretado como",
        moneyPlaceholder: "Ej.: 100K, 10M, 1B, 1T"
    }
};

/* =========================================
   ESTADO DA CALCULADORA
========================================= */

let currentTab = 1;

const elements = {
    money,
    stars,
    speed,
    vip,
    world,
    customWorld,
    autoSell,
    reverseTime,
    reverseUnit
};

/* =========================================
   FORMATAÇÃO DE TEMPO
========================================= */

function pad(value) {
    const text = value.toString();

    return text.length < 2
        ? "0" + text
        : text;
}

// Converte milissegundos em dias, horas, minutos e segundos
function formatTime(milliseconds) {
    const seconds = milliseconds / 1000n;

    const day = 86400n;
    const year = 360n * day;

    // Resultados acima de um ano
    if (seconds >= year) {
        const years = seconds / year;
        const days = (seconds % year) / day;

        let label = TEXT[LANG].years;

        if (years === 1n && label.endsWith("s")) {
            label = label.slice(0, -1);
        }

        return (
            formatMoney(years) +
            " " +
            label +
            (years < 1000n && days > 0n ? " " + days + "d" : "")
        );
    }

    const daysTotal = seconds / day;
    const remainder = seconds % day;

    const hours = remainder / 3600n;
    const minutes = (remainder % 3600n) / 60n;
    const remainingSeconds = remainder % 60n;

    return (
        (daysTotal > 0n ? daysTotal + "d " + pad(hours) : hours.toString()) +
        "h " +
        pad(minutes) +
        "min " +
        pad(remainingSeconds) +
        "s"
    );
}

/* =========================================
   VALIDAÇÃO E AVISOS DOS CAMPOS
========================================= */

function showHint(input, hintElement, value) {
    const t = TEXT[LANG];

    if (value === null) {
        input.classList.add("err");

        hintElement.className = "hint err";
        hintElement.textContent = t.invalid;

    } else {
        input.classList.remove("err");

        hintElement.className = "hint";

        hintElement.textContent =
            input.value.trim() && value >= 1000n
                ? t.readAs +
                  ": " +
                  formatMoney(value) +
                  " = " +
                  (
                      value.toString().length > 40
                          ? "10^" + (value.toString().length - 1) +
                            " (" + value.toString().length + " dígitos)"
                          : group(value)
                  )
                : "";
    }
}

/* =========================================
   CONSTRUÇÃO DOS SELECTS
========================================= */

// Tipos ligados na aba Auto Sell
function activeRarities() {
    return RARITIES.filter(r => autoSellState[r.key].on);
}

// Nomes dos tipos de personagem escolhidos (ex.: "comuns, raros e épicos")
function kindNames(t, singular) {
    const names = activeRarities().map(r => singular ? t[r.one] : t[r.kind]);
    const join = singular ? t.kindOr : t.kindAnd;

    if (names.length < 2) return names.join("");

    return names.slice(0, -1).join(", ") + " " + join + " " + names[names.length - 1];
}

// Botão que abre/fecha a explicação do Auto Sell (abas 1, 2 e Auto Sell)
function updateAutoSellNote() {
    const t = TEXT[LANG];
    const active = activeRarities();

    const explanation = t.autoSell
        .replace(/\{plural\}/g, kindNames(t, false))
        .replace(/\{singular\}/g, kindNames(t, true));

    document.querySelectorAll(".ladder:not(#compareNote)").forEach(element => {
        element.textContent = "";

        // Na aba Auto Sell o botão sempre aparece; nas outras, só com Auto Sell ligado
        const always = element.dataset.always === "true";

        if (!always && !autoSellOn()) {
            element.textContent = t.autoSellOff;
            return;
        }

        // Nenhum tipo ligado: só um aviso curto, sem botão
        if (active.length === 0) {
            element.textContent = t.autoSellNone;
            return;
        }

        const button = document.createElement("button");
        const box = document.createElement("div");

        button.type = "button";
        button.className = "info-button";
        button.textContent = t.infoButton;
        button.setAttribute("aria-expanded", "false");

        box.className = "info-text";
        box.hidden = true;
        box.textContent = explanation;

        button.addEventListener("click", () => {
            box.hidden = !box.hidden;
            button.setAttribute("aria-expanded", String(!box.hidden));
        });

        element.append(button, box);
    });

    // Comparar mundos nunca conta o Auto Sell
    $("compareNote").textContent = t.compareNoSell;
}

/* =========================================
   ABA AUTO SELL (liga/desliga cada tipo e a %)
========================================= */

function buildAutoSellPanel() {
    const rows = $("autoSellRows");

    rows.textContent = "";

    RARITIES.forEach(r => {
        const row = document.createElement("div");
        const name = document.createElement("span");
        const rateBox = document.createElement("label");
        const input = document.createElement("input");
        const percent = document.createElement("span");
        const toggle = document.createElement("button");

        row.className = "auto-row";
        row.id = "autoRow_" + r.key;

        name.className = "auto-name rarity-" + r.key;
        name.id = "autoName_" + r.key;

        rateBox.className = "auto-rate-box";

        input.type = "text";
        input.id = "autoRate_" + r.key;
        input.className = "auto-rate";
        input.inputMode = "decimal";
        input.autocomplete = "off";
        input.spellcheck = false;
        input.value = autoSellState[r.key].rate;

        percent.textContent = "%";

        toggle.type = "button";
        toggle.id = "autoSwitch_" + r.key;
        toggle.className = "auto-switch";
        toggle.setAttribute("role", "switch");

        // Digitar a %
        input.addEventListener("input", () => {
            autoSellState[r.key].rate = input.value;
            updateAutoSellNote();
            calculate();
        });

        // Ligar/desligar o tipo
        toggle.addEventListener("click", () => {
            autoSellState[r.key].on = !autoSellState[r.key].on;
            syncAutoSellRows();
            updateAutoSellNote();
            calculate();
        });

        rateBox.append(input, percent);
        row.append(name, rateBox, toggle);
        rows.append(row);
    });

    syncAutoSellRows();
}

// Deixa o visual de cada linha igual ao que está guardado
function syncAutoSellRows() {
    RARITIES.forEach(r => {
        const state = autoSellState[r.key];
        const toggle = $("autoSwitch_" + r.key);
        const input = $("autoRate_" + r.key);

        toggle.setAttribute("aria-checked", String(state.on));
        toggle.textContent = state.on ? "On" : "Off";

        input.disabled = !state.on;
        input.value = state.rate;

        $("autoRow_" + r.key).className = state.on ? "auto-row" : "auto-row off";
    });
}

// Exemplo de como preencher as % (igual à tela de chances do jogo)
const EXAMPLE_TILES = [
    { type: "common", index: 0, percent: "41.17" },
    { type: "common", index: 0, percent: "41.17" },
    { type: "rare", index: 1, percent: "12.03" },
    { type: "epic", index: 2, percent: "4.38" },
    { type: "legendary", index: 3, percent: "1.18" },
    { type: "mythical", index: -1, percent: "0.07" }
];

function updateAutoSellExample() {
    const t = TEXT[LANG];
    const wrap = $("autoSellExample");

    wrap.textContent = "";

    const button = document.createElement("button");
    const box = document.createElement("div");
    const grid = document.createElement("div");
    const image = document.createElement("img");

    image.className = "example-image";
    image.src = "images/exemplo-auto-sell.png";
    image.alt = t.exampleAlt;
    image.loading = "lazy";

    button.type = "button";
    button.className = "info-button";
    button.textContent = t.exampleButton;
    button.setAttribute("aria-expanded", "false");

    box.className = "info-text";
    box.hidden = true;

    grid.className = "example-grid";

    EXAMPLE_TILES.forEach(tile => {
        const card = document.createElement("div");
        const name = document.createElement("b");
        const value = document.createElement("span");

        card.className = "example-tile tile-" + tile.type;

        name.className = "rarity-" + tile.type;
        name.textContent = tile.index >= 0 ? t.rarityNames[tile.index] : t.exampleMythical;

        value.textContent = tile.percent.replace(".", SEP) + "%";

        card.append(name, value);
        grid.append(card);
    });

    box.append(image, grid);

    [t.exampleIntro, t.exampleFill, t.exampleMean].forEach(text => {
        const paragraph = document.createElement("p");

        paragraph.textContent = text;
        box.append(paragraph);
    });

    button.addEventListener("click", () => {
        box.hidden = !box.hidden;
        button.setAttribute("aria-expanded", String(!box.hidden));
    });

    wrap.append(button, box);
}

// Textos da aba (título e nomes dos tipos)
function updateAutoSellPanel() {
    const t = TEXT[LANG];

    $("autoSellTitle").textContent = t.autoSellPanelTitle;

    RARITIES.forEach((r, index) => {
        const label = t.rarityNames[index];

        $("autoName_" + r.key).textContent = label;
        $("autoRate_" + r.key).setAttribute("aria-label", label + " %");
        $("autoSwitch_" + r.key).setAttribute("aria-label", "Auto Sell " + label);
    });
}

function buildSelects() {
    const t = TEXT[LANG];

    const speedValue = speed.value || "0";
    const vipValue = vip.value || "0";
    const worldValue = world.value || "0";
    // Ao entrar no site, o Auto Sell começa desativado ("1" = sem Auto Sell)
    const autoSellValue = autoSell.value || "1";

    // Velocidades
    speed.innerHTML = t.speeds
        .map((label, index) => {
            return `<option value="${index}">${label}</option>`;
        })
        .join("");

    // VIP
    vip.innerHTML = t.vips
        .map((label, index) => {
            return `<option value="${index}">${label}</option>`;
        })
        .join("");

    // Auto Sell
    autoSell.innerHTML = t.autoSellOptions
        .map((label, index) => {
            return `<option value="${index}">${label}</option>`;
        })
        .join("");

    // Mundos
    world.innerHTML = WORLDS
        .map((cost, index) => {
            return (
                `<option value="${index}">` +
                `${t.worldPrefix} ${index + 1} — ${formatMoney(cost)}` +
                `</option>`
            );
        })
        .join("");

    // Mundo personalizado (a pessoa digita o custo por estrela)
    world.innerHTML += `<option value="custom">${t.worldCustom}</option>`;

    // Mantém os valores selecionados
    speed.value = speedValue;
    vip.value = vipValue;
    world.value = worldValue;
    autoSell.value = autoSellValue;
}

/* =========================================
   SISTEMA DE IDIOMAS
========================================= */

function translate() {
    const t = TEXT[LANG];

    SEP = LANG === "en" ? "." : ",";

    document.documentElement.lang =
        LANG === "pt" ? "pt-BR" : LANG;

    // Botões de idioma
    document.querySelectorAll(".language-btn").forEach(button => {
        const active = button.dataset.lang === LANG;

        button.classList.toggle("active", active);

        button.setAttribute(
            "aria-pressed",
            active ? "true" : "false"
        );
    });

    // Textos principais
    $("subtitle").textContent = t.subtitle;

    $("moneyLabel").textContent = t.money;
    $("starsLabel").textContent = t.stars;
    $("speedLabel").textContent = t.speed;
    $("vipLabel").textContent = t.vip;
    $("worldLabel").textContent = t.world;
    $("customWorldLabel").textContent = t.customWorldLabel;
    $("autoSellLabel").textContent = t.autoSellLabel;

    // Resultado principal
    $("resultTitle").textContent = t.result;

    $("openLabel").textContent = t.openings;
    $("totalStarsLabel").textContent = t.totalStars;
    $("usedLabel").textContent = t.used;
    $("leftLabel").textContent = t.left;

    // Quanto eu preciso
    $("reverseResultTitle").textContent = t.reverseTitle;
    $("reverseTimeLabel").textContent = t.time;
    $("reverseUnitLabel").textContent = t.unit;

    $("requiredMoneyLabel").textContent = t.neededMoney;
    $("requiredOpeningsLabel").textContent = t.neededOpenings;

    // Comparar mundos
    $("compareTitle").textContent = t.compareTitle;

    $("compareWorldHead").textContent = t.compareHeads[0];
    $("compareCostHead").textContent = t.compareHeads[1];
    $("compareOpenHead").textContent = t.compareHeads[2];
    $("compareTimeHead").textContent = t.compareHeads[3];

    // Botões e rodapé
    resetButton.textContent = t.reset;
    copyButton.textContent = t.copy;
    document.querySelector("footer p").textContent = t.footer;

    // Placeholder
    money.placeholder = t.moneyPlaceholder;

    // Unidade de tempo
    reverseUnit.innerHTML = t.units
        .map((label, index) => {
            return `<option value="${index}">${label}</option>`;
        })
        .join("");

    buildSelects();
    updateAutoSellPanel();
    updateAutoSellExample();
    updateAutoSellNote();
    updateTabs();
    calculate();
}

/* =========================================
   NAVEGAÇÃO ENTRE ABAS
========================================= */

function updateTabs() {
    const t = TEXT[LANG];

    [1, 2, 3, 4].forEach(number => {
        const tab = $("tab" + number);

        tab.textContent = t.tabs[number - 1];

        tab.setAttribute(
            "aria-selected",
            currentTab === number ? "true" : "false"
        );
    });

    // Na aba Auto Sell só aparece o painel dos tipos
    $("mainInputs").hidden = currentTab === 4;
    $("autoSellTab").hidden = currentTab !== 4;
    copyButton.hidden = currentTab === 4;

    // Campos
    $("moneyField").hidden = currentTab === 2;
    $("reverseInputs").hidden = currentTab !== 2;

    // Resultados
    $("timeResult").hidden = currentTab !== 1;
    $("reverseResult").hidden = currentTab !== 2;
    $("compareResult").hidden = currentTab !== 3;

    // Mundo e Auto Sell não são usados na comparação
    $("worldField").hidden = currentTab === 3;
    $("autoSellField").hidden = currentTab === 3;
}

function setTab(number) {
    currentTab = number;

    updateTabs();
    calculate();
}

/* =========================================
   CUSTO COM AUTO SELL
   (valores multiplicados por 4 para evitar frações do VIP)
========================================= */

// Lê a porcentagem (0 a 100) e devolve em centésimos de %: 100% = 10000n
function parseRate(input) {
    const text = String(input)
        .replace(/\s+/g, "")
        .replace("%", "")
        .replace(",", ".");

    if (!/^\d+(\.\d+)?$/.test(text)) return null;

    const number = Number(text);

    if (number > 100) return null;

    return BigInt(Math.round(number * 100));
}

// Mostra a porcentagem como texto (ex.: 62,5)
function rateText(value) {
    const rate = parseRate(value);

    return rate === null
        ? "—"
        : (Number(rate) / 100).toString().replace(".", SEP);
}

// Opções do Auto Sell nas abas principais: 0 = com Auto Sell, 1 = sem Auto Sell
function autoSellOn() {
    return autoSell.value !== "1";
}

// Confere as % da aba Auto Sell (só os tipos ligados contam)
function autoSellConfig() {
    const bad = {};
    let sum = 0n;
    let valid = true;

    activeRarities().forEach(r => {
        const rate = parseRate(autoSellState[r.key].rate);

        if (rate === null) {
            bad[r.key] = true;
            valid = false;
        } else {
            sum += rate;
        }
    });

    // Os tipos juntos não passam de 100%
    const sumOk = !valid || sum <= 10000n;

    return { bad, sumOk, valid: valid && sumOk };
}

// Dinheiro devolvido por estrela, em centésimos de % (cada tipo ligado com sua porcentagem)
function sellPerStar(worldIndex) {
    let total = 0n;

    activeRarities().forEach(r => {
        total += r.sell[worldIndex] * (parseRate(autoSellState[r.key].rate) ?? 0n);
    });

    return total;
}

// Mundo personalizado: o índice é -1 e o custo por estrela é o que a pessoa digitou
const CUSTOM_WORLD = -1;

function isCustomWorld() {
    return world.value === "custom";
}

function worldCostOf(worldIndex) {
    return worldIndex === CUSTOM_WORLD
        ? parseAmount(customWorld.value)
        : WORLDS[worldIndex];
}

function costs(starsPerOpening, worldIndex, vipMultiplier, useSell = autoSellOn()) {
    // Custo de uma abertura
    const cost = starsPerOpening * (worldCostOf(worldIndex) ?? 0n) * vipMultiplier;

    // Dinheiro que volta com o Auto Sell (mundo personalizado não tem valores de venda)
    const sell = useSell && worldIndex !== CUSTOM_WORLD
        ? (starsPerOpening * SCALE * sellPerStar(worldIndex) + 500000n) / 1000000n
        : 0n;

    return {
        cost,
        sell,
        net: cost - sell
    };
}

// Você só abre se tiver o custo cheio na mão; depois de cada abertura o Auto Sell devolve parte
function countOpenings(availableMoney, money4) {
    const available4 = availableMoney * SCALE;

    if (available4 < money4.cost) {
        return 0n;
    }

    // Se o Auto Sell devolve pelo menos o que a abertura custa, o dinheiro nunca acaba (null = infinito)
    if (money4.net <= 0n) {
        return null;
    }

    return (available4 - money4.cost) / money4.net + 1n;
}

/* =========================================
   CÁLCULO PRINCIPAL
   QUANTO TEMPO DURA
========================================= */

function calculate() {
    const t = TEXT[LANG];

    const availableMoney = parseAmount(money.value);
    const starsPerOpening = parseAmount(stars.value);

    const speedIndex = Number(speed.value);
    const vipIndex = Number(vip.value);
    const worldIndex = isCustomWorld() ? CUSTOM_WORLD : Number(world.value);

    // Mundo personalizado: custo por estrela digitado (precisa ser maior que zero)
    const customCost = isCustomWorld() ? parseAmount(customWorld.value) : null;

    const costPerStar = worldIndex === CUSTOM_WORLD
        ? (customCost !== null && customCost > 0n ? customCost : undefined)
        : WORLDS[worldIndex];

    // Avisos dos campos
    showHint(money, $("moneyHint"), availableMoney);
    showHint(stars, $("starsHint"), starsPerOpening);

    // Campo do mundo personalizado (só aparece quando "Personalizado" está escolhido)
    $("customWorldField").hidden = currentTab === 3 || !isCustomWorld();

    if (isCustomWorld()) {
        showHint(customWorld, $("customWorldHint"), customCost);

        if (customCost === 0n) {
            $("customWorldHint").textContent = t.customWorldHint;
        }
    }

    // Auto Sell: confere as % da aba Auto Sell
    const config = autoSellConfig();
    const panelHint = $("autoSellPanelHint");

    panelHint.className = config.valid ? "hint" : "hint err";
    panelHint.textContent = config.valid
        ? t.autoSellPanelHint
        : (config.sumOk ? t.invalidRate : t.invalidRateSum);

    RARITIES.forEach(r => {
        const hasError =
            Boolean(config.bad[r.key]) ||
            (!config.sumOk && autoSellState[r.key].on);

        $("autoRate_" + r.key).classList.toggle("err", hasError);
    });

    // Aviso embaixo da opção das abas principais
    const rateOk = currentTab === 3 || !autoSellOn() || isCustomWorld() || config.valid;
    const selectHint = $("autoSellHint");

    selectHint.className = rateOk ? "hint" : "hint err";
    selectHint.textContent = rateOk ? t.autoSellSelectHint : t.autoSellSelectHintBad;

    // Mundo personalizado não tem valores de Auto Sell
    if (currentTab !== 3 && autoSellOn() && isCustomWorld()) {
        selectHint.className = "hint err";
        selectHint.textContent = t.autoSellCustom;
    }

    // Validação
    const valid =
        rateOk &&
        availableMoney !== null &&
        starsPerOpening !== null &&
        starsPerOpening > 0n &&
        Number.isInteger(Number(stars.value)) &&
        costPerStar !== undefined &&
        SPEEDS[speedIndex] &&
        VIP_MULTIPLIERS[vipIndex];

    if (!valid) {
        [
            "time",
            "openings",
            "totalStars",
            "used",
            "left",
            "requiredMoney",
            "requiredOpenings"
        ].forEach(id => {
            $(id).textContent = "--";
        });

        $("compareBody").innerHTML =
            `<tr><td colspan="4">${t.invalid}</td></tr>`;

        return;
    }

    // Velocidade selecionada
    const speedMultiplier = SPEEDS[speedIndex];

    // Desconto VIP
    const vipMultiplier = VIP_MULTIPLIERS[vipIndex];

    // Custo, retorno do Auto Sell e custo líquido (tudo multiplicado por quatro)
    const money4 = costs(starsPerOpening, worldIndex, vipMultiplier);

    // Quantidade de aberturas possíveis
    const totalOpenings =
        countOpenings(availableMoney, money4);

    const infinite = totalOpenings === null;

    // Aviso quando o Auto Sell devolve pelo menos o custo da abertura (só nas abas 1 e 2)
    if (currentTab !== 3 && money4.net <= 0n) {
        const selectHint = $("autoSellHint");

        selectHint.className = "hint err";
        selectHint.textContent = t.autoSellInfinite;
    }

    // Dinheiro utilizado (líquido, já descontando o Auto Sell)
    const totalCost = infinite
        ? 0n
        : totalOpenings * money4.net / SCALE;

    // Dinheiro restante
    const remainingMoney =
        availableMoney - totalCost;

    // Tempo total
    const totalMilliseconds = infinite
        ? 0n
        : totalOpenings *
          BASE_MS *
          speedMultiplier[1] /
          speedMultiplier[0];

    // Exibição dos resultados (∞ quando o dinheiro nunca acaba)
    $("time").textContent = infinite ? "∞" : formatTime(totalMilliseconds);

    $("openings").textContent =
        infinite ? "∞" : formatMoney(totalOpenings);

    $("totalStars").textContent =
        infinite ? "∞" : formatMoney(totalOpenings * starsPerOpening);

    $("used").textContent =
        formatMoney(totalCost);

    $("left").textContent =
        infinite ? "∞" : formatMoney(remainingMoney);

    // Executa os cálculos adicionais
    calculateRequiredMoney(
        money4,
        speedMultiplier
    );

    compareWorlds(
        availableMoney,
        starsPerOpening,
        speedMultiplier,
        vipMultiplier,
        worldIndex,
        customCost
    );
}

/* =========================================
   QUANTO EU PRECISO
   TEMPO DESEJADO -> DINHEIRO NECESSÁRIO
========================================= */

function calculateRequiredMoney(money4, speedMultiplier) {
    const desiredTime = parseAmount(reverseTime.value);

    showHint(
        reverseTime,
        $("reverseTimeHint"),
        desiredTime
    );

    if (
        desiredTime === null ||
        !Number.isInteger(Number(reverseUnit.value)) ||
        !RUNITS[Number(reverseUnit.value)]
    ) {
        $("requiredMoney").textContent = "--";
        $("requiredOpenings").textContent = "--";

        return;
    }

    // Converte horas ou dias para milissegundos
    const desiredMilliseconds =
        desiredTime * RUNITS[Number(reverseUnit.value)];

    // Calcula as aberturas necessárias, arredondando para cima
    const denominator =
        BASE_MS * speedMultiplier[1];

    const requiredOpenings =
        (
            desiredMilliseconds * speedMultiplier[0] +
            denominator - 1n
        ) / denominator;

    // Dinheiro necessário, arredondado para cima
    // (a última abertura precisa do custo cheio; as anteriores saem líquidas)
    // Se o Auto Sell devolve pelo menos o custo, basta ter o custo cheio de uma abertura
    const requiredMoney =
        requiredOpenings === 0n
            ? 0n
            : (
                (money4.net > 0n
                    ? requiredOpenings * money4.net + money4.sell
                    : money4.cost) + SCALE - 1n
            ) / SCALE;

    $("requiredMoney").textContent =
        formatMoney(requiredMoney);

    $("requiredOpenings").textContent =
        formatMoney(requiredOpenings);
}

/* =========================================
   COMPARAR MUNDOS
========================================= */

function compareWorlds(
    availableMoney,
    starsPerOpening,
    speedMultiplier,
    vipMultiplier,
    selectedWorld,
    customCost
) {
    const t = TEXT[LANG];

    let rows = "";
    const longWorlds = [];

    // Mundos do jogo + o mundo personalizado (quando está escolhido)
    const entries = WORLDS.map((cost, index) => ({
        cost,
        index,
        label: `${t.worldPrefix} ${index + 1}`
    }));

    if (selectedWorld === CUSTOM_WORLD && customCost) {
        entries.push({ cost: customCost, index: CUSTOM_WORLD, label: t.worldCustom });
    }

    entries.forEach(({ cost: worldCost, index, label }) => {
        // Custo e Auto Sell da abertura nesse mundo
        const worldMoney4 =
            costs(starsPerOpening, index, vipMultiplier, false);

        // Aberturas possíveis
        const worldOpenings =
            countOpenings(availableMoney, worldMoney4);

        // Tempo disponível
        const worldMilliseconds =
            worldOpenings *
            BASE_MS *
            speedMultiplier[1] /
            speedMultiplier[0];

        // Mundos com duração de um ano ou mais
        if (worldMilliseconds >= YEAR_MS && index !== CUSTOM_WORLD) {
            longWorlds.push(index + 1);
            return;
        }

        // Linha da tabela
        rows += `
            <tr${selectedWorld === index ? ' class="selected"' : ""}>
                <td>${label}</td>
                <td>${formatMoney(worldCost)}</td>
                <td>${formatMoney(worldOpenings)}</td>
                <td>${formatTime(worldMilliseconds)}</td>
            </tr>
        `;
    });

    // Aviso de mundos com duração muito longa
    if (longWorlds.length) {
        const lastWorld = longWorlds[longWorlds.length - 1];

        const message = (
            longWorlds.length > 1
                ? t.longMany
                : t.longOne
        ).replace("{n}", String(lastWorld));

        rows =
            `<tr class="long">
                <td colspan="4">⏳ ${message}</td>
            </tr>` + rows;
    }

    $("compareBody").innerHTML =
        rows || '<tr><td colspan="4">—</td></tr>';
}

/* =========================================
   COPIAR RESULTADOS
========================================= */

function selectedText(select) {
    return select.options[select.selectedIndex].textContent;
}

// Ex.: "comuns 70% + raros 30%"
function copyKinds() {
    const t = TEXT[LANG];

    return activeRarities()
        .map(r => t[r.kind] + " " + rateText(autoSellState[r.key].rate) + "%")
        .join(" + ");
}

function buildCopyText() {
    const lines = [
        "🎰 Gacha Calculator",
        "⭐ " + stars.value +
        " • ⚡ " + selectedText(speed) +
        " • 👑 " + selectedText(vip),
        currentTab !== 3 && autoSellOn() && !isCustomWorld() && activeRarities().length > 0
            ? TEXT[LANG].autoSellShort.replace("{kind}", copyKinds())
            : TEXT[LANG].autoSellShortOff,
        ""
    ];

    // Aba: Quanto tempo dura
    if (currentTab === 1) {
        lines.push(
            $("resultTitle").textContent +
            ": " +
            $("time").textContent
        );

        lines.push(
            $("openLabel").textContent +
            ": " +
            $("openings").textContent
        );

        lines.push(
            $("totalStarsLabel").textContent +
            ": " +
            $("totalStars").textContent
        );

        lines.push(
            $("usedLabel").textContent +
            ": " +
            $("used").textContent
        );

        lines.push(
            $("leftLabel").textContent +
            ": " +
            $("left").textContent
        );

    // Aba: Quanto eu preciso
    } else if (currentTab === 2) {
        lines.push(
            $("reverseResultTitle").textContent
        );

        lines.push(
            $("requiredMoneyLabel").textContent +
            ": " +
            $("requiredMoney").textContent
        );

        lines.push(
            $("requiredOpeningsLabel").textContent +
            ": " +
            $("requiredOpenings").textContent
        );

    // Aba: Comparar mundos
    } else {
        Array.prototype.forEach.call(
            $("compareBody").rows,
            row => {
                lines.push(
                    Array.prototype.map.call(
                        row.cells,
                        cell => cell.textContent
                    ).join(" | ")
                );
            }
        );
    }

    return lines.join("\n");
}

// Copia o texto para a área de transferência
function copyText(text, done) {
    function fallback() {
        const area = document.createElement("textarea");

        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";

        document.body.appendChild(area);

        area.select();

        try {
            document.execCommand("copy");
        } catch (error) {}

        document.body.removeChild(area);

        done();
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fallback);
    } else {
        fallback();
    }
}

function copyResults() {
    copyText(buildCopyText(), () => {
        copyButton.textContent = TEXT[LANG].copied;

        window.setTimeout(() => {
            copyButton.textContent = TEXT[LANG].copy;
        }, 1400);
    });
}

/* =========================================
   TEMA CLARO E ESCURO
========================================= */

// Identifica o tema atual
function effectiveTheme() {
    return (
        document.documentElement.getAttribute("data-theme") ||
        "dark"
    );
}

// Atualiza o ícone do botão
function updateThemeIcon() {
    const dark = effectiveTheme() === "dark";

    themeButton.textContent = dark ? "☀️" : "🌙";

    themeButton.title = dark
        ? (
            LANG === "en"
                ? "Switch to light theme"
                : LANG === "es"
                    ? "Cambiar al tema claro"
                    : "Mudar para tema claro"
        )
        : (
            LANG === "en"
                ? "Switch to dark theme"
                : LANG === "es"
                    ? "Cambiar al tema oscuro"
                    : "Mudar para tema escuro"
        );
}

// Aplica e salva o tema
function applyTheme(theme) {
    document.documentElement.setAttribute(
        "data-theme",
        theme
    );

    try {
        localStorage.setItem("gacha-theme", theme);
    } catch (error) {}

    updateThemeIcon();
}

// Alterna entre claro e escuro
function toggleTheme() {
    const newTheme =
        effectiveTheme() === "dark"
            ? "light"
            : "dark";

    applyTheme(newTheme);
}

/* =========================================
   RESTAURAR CONFIGURAÇÕES
========================================= */

function resetCalculator() {
    money.value = "0";
    stars.value = "1";

    speed.value = "0";
    vip.value = "0";
    world.value = "0";
    customWorld.value = "0";
    autoSell.value = "1";

    autoSellState.common = { on: false, rate: "0" };
    autoSellState.rare = { on: false, rate: "0" };
    autoSellState.epic = { on: false, rate: "0" };
    autoSellState.legendary = { on: false, rate: "0" };

    syncAutoSellRows();

    updateAutoSellNote();

    reverseTime.value = "10";
    reverseUnit.value = "0";

    calculate();
}

/* =========================================
   EVENTOS E INICIALIZAÇÃO
========================================= */

// Navegação entre abas
$("tab1").addEventListener("click", () => setTab(1));
$("tab2").addEventListener("click", () => setTab(2));
$("tab3").addEventListener("click", () => setTab(3));
$("tab4").addEventListener("click", () => setTab(4));

// Troca de idioma
document.querySelectorAll(".language-btn").forEach(button => {
    button.addEventListener("click", () => {
        LANG = button.dataset.lang;

        try {
            localStorage.setItem("gachaLanguage", LANG);
        } catch (error) {}

        translate();
    });
});

// Atualização automática dos cálculos
Object.values(elements).forEach(input => {
    input.addEventListener("input", calculate);
    input.addEventListener("change", calculate);
});

// Troca a explicação ao ligar/desligar o Auto Sell
autoSell.addEventListener("change", updateAutoSellNote);

// Restaurar configurações
resetButton.addEventListener("click", resetCalculator);

// Copiar resultados
copyButton.addEventListener("click", copyResults);

// Alternar tema
themeButton.addEventListener("click", toggleTheme);

/* =========================================
   CARREGAR PREFERÊNCIAS SALVAS
========================================= */

try {
    const savedLanguage = localStorage.getItem("gachaLanguage");
    const savedTheme = localStorage.getItem("gacha-theme");

    if (savedLanguage && TEXT[savedLanguage]) {
        LANG = savedLanguage;
    }

    if (savedTheme === "light" || savedTheme === "dark") {
        document.documentElement.setAttribute(
            "data-theme",
            savedTheme
        );
    }
} catch (error) {}

/* =========================================
   INICIALIZAÇÃO DO SITE
========================================= */

buildAutoSellPanel();
translate();
updateThemeIcon();
