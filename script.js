
/* =========================================
   ELEMENTOS HTML
========================================= */

const $ = id => document.getElementById(id);

const money = $("money");
const stars = $("stars");
const speed = $("speed");
const vip = $("vip");
const world = $("world");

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

const reserved = {};
const names = NAMED.slice();
const byName = {};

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
    const text = String(input).replace(/\s+/g, "");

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

        let tier = byName[suffix];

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
    80n,
    300n,
    2500n,
    12500n,
    50000n,
    200000n,
    1150000n,
    5000000n
];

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
const VIP_MULTIPLIERS = [4n, 3n];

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
        tabs: ["⏳ Quanto tempo dura", "🎯 Quanto eu preciso", "📊 Comparar mundos"],

        money: "💸 Dinheiro disponível",
        stars: "⭐ Estrelas por abertura",
        speed: "⚡ Velocidade",
        vip: "👑 Gamepass VIP",
        world: "🌎 Mundo / Custo por estrela",
        worldPrefix: "Mundo",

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

        footer: "Gacha Time Calculator • Cálculo automático",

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

        invalid: "Valor inválido. Use números e sufixos como K, M, B, T, Qa... ou aa, ab...",

        scale: "Escala: K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc... Vg, aa, ab... sem limite.",

        readAs: "Interpretado como",
        moneyPlaceholder: "Ex.: 100K, 10M, 1B, 1T"
    },

    en: {
        subtitle: "Calculate how long your money will last while rolling.",
        tabs: ["⏳ How long it lasts", "🎯 How much I need", "📊 Compare worlds"],

        money: "💸 Available money",
        stars: "⭐ Stars per opening",
        speed: "⚡ Speed",
        vip: "👑 VIP Gamepass",
        world: "🌎 World / Cost per star",
        worldPrefix: "World",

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

        footer: "Gacha Time Calculator • Automatic calculation",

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

        invalid: "Invalid value. Use numbers and suffixes such as K, M, B, T, Qa... or aa, ab...",

        scale: "Scale: K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc... Vg, aa, ab... no limit.",

        readAs: "Interpreted as",
        moneyPlaceholder: "e.g. 100K, 10M, 1B, 1T"
    },

    es: {
        subtitle: "Calcula cuánto tiempo durará tu dinero al hacer tiradas.",
        tabs: ["⏳ Cuánto dura", "🎯 Cuánto necesito", "📊 Comparar mundos"],

        money: "💸 Dinero disponible",
        stars: "⭐ Estrellas por apertura",
        speed: "⚡ Velocidad",
        vip: "👑 Gamepass VIP",
        world: "🌎 Mundo / Costo por estrella",
        worldPrefix: "Mundo",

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

        footer: "Gacha Time Calculator • Cálculo automático",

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

        invalid: "Valor inválido. Usa números y sufijos como K, M, B, T, Qa... o aa, ab...",

        scale: "Escala: K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc... Vg, aa, ab... sin límite.",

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

function buildSelects() {
    const t = TEXT[LANG];

    const speedValue = speed.value || "0";
    const vipValue = vip.value || "0";
    const worldValue = world.value || "0";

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

    // Mantém os valores selecionados
    speed.value = speedValue;
    vip.value = vipValue;
    world.value = worldValue;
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
    $("footer").textContent = t.footer;

    // Placeholder
    money.placeholder = t.moneyPlaceholder;

    // Unidade de tempo
    reverseUnit.innerHTML = t.units
        .map((label, index) => {
            return `<option value="${index}">${label}</option>`;
        })
        .join("");

    buildSelects();
    updateTabs();
    calculate();
}

/* =========================================
   NAVEGAÇÃO ENTRE ABAS
========================================= */

function updateTabs() {
    const t = TEXT[LANG];

    [1, 2, 3].forEach(number => {
        const tab = $("tab" + number);

        tab.textContent = t.tabs[number - 1];

        tab.setAttribute(
            "aria-selected",
            currentTab === number ? "true" : "false"
        );
    });

    // Campos
    $("moneyField").hidden = currentTab === 2;
    $("reverseInputs").hidden = currentTab !== 2;

    // Resultados
    $("timeResult").hidden = currentTab !== 1;
    $("reverseResult").hidden = currentTab !== 2;
    $("compareResult").hidden = currentTab !== 3;

    // Mundo não é necessário na comparação
    $("worldField").hidden = currentTab === 3;
}

function setTab(number) {
    currentTab = number;

    updateTabs();
    calculate();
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
    const worldIndex = Number(world.value);

    const costPerStar = WORLDS[worldIndex];

    // Avisos dos campos
    showHint(money, $("moneyHint"), availableMoney);
    showHint(stars, $("starsHint"), starsPerOpening);

    // Validação
    const valid =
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

    // Custo da abertura multiplicado por quatro
    const costPerOpeningTimesFour =
        starsPerOpening * costPerStar * vipMultiplier;

    // Quantidade de aberturas possíveis
    const totalOpenings =
        (availableMoney * 4n) / costPerOpeningTimesFour;

    // Dinheiro utilizado
    const totalCost =
        totalOpenings * costPerOpeningTimesFour / 4n;

    // Dinheiro restante
    const remainingMoney =
        availableMoney - totalCost;

    // Tempo total
    const totalMilliseconds =
        totalOpenings *
        BASE_MS *
        speedMultiplier[1] /
        speedMultiplier[0];

    // Exibição dos resultados
    $("time").textContent = formatTime(totalMilliseconds);

    $("openings").textContent =
        formatMoney(totalOpenings);

    $("totalStars").textContent =
        formatMoney(totalOpenings * starsPerOpening);

    $("used").textContent =
        formatMoney(totalCost);

    $("left").textContent =
        formatMoney(remainingMoney);

    // Executa os cálculos adicionais
    calculateRequiredMoney(
        costPerOpeningTimesFour,
        speedMultiplier
    );

    compareWorlds(
        availableMoney,
        starsPerOpening,
        speedMultiplier,
        vipMultiplier,
        worldIndex
    );
}

/* =========================================
   QUANTO EU PRECISO
   TEMPO DESEJADO -> DINHEIRO NECESSÁRIO
========================================= */

function calculateRequiredMoney(costPerOpeningTimesFour, speedMultiplier) {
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
    const requiredMoney =
        (
            requiredOpenings * costPerOpeningTimesFour + 3n
        ) / 4n;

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
    selectedWorld
) {
    const t = TEXT[LANG];

    let rows = "";
    const longWorlds = [];

    WORLDS.forEach((worldCost, index) => {
        // Custo de abertura no mundo atual
        const unitCost =
            starsPerOpening * worldCost * vipMultiplier;

        // Aberturas possíveis
        const worldOpenings =
            (availableMoney * 4n) / unitCost;

        // Tempo disponível
        const worldMilliseconds =
            worldOpenings *
            BASE_MS *
            speedMultiplier[1] /
            speedMultiplier[0];

        // Mundos com duração de um ano ou mais
        if (worldMilliseconds >= YEAR_MS) {
            longWorlds.push(index + 1);
            return;
        }

        // Linha da tabela
        rows += `
            <tr${selectedWorld === index ? ' class="selected"' : ""}>
                <td>${t.worldPrefix} ${index + 1}</td>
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

function buildCopyText() {
    const lines = [
        "🎰 Gacha Calculator",
        "⭐ " + stars.value +
        " • ⚡ " + selectedText(speed) +
        " • 👑 " + selectedText(vip),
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

translate();
updateThemeIcon();
