(function () {
  'use strict';

  var CAR = {
    essence:    { label: 'Thermique essence', costKm: 0.235, co2: 210 },
    diesel:     { label: 'Thermique diesel',  costKm: 0.213, co2: 200 },
    hybride:    { label: 'Hybride',           costKm: 0.194, co2: 160 },
    electrique: { label: 'Électrique',        costKm: 0.105, co2: 55 }
  };

  var MODES = [
    { id: 'voiture',  icon: '🚗', label: 'Voiture',             speed: { urbain: 22, periurbain: 45 }, overheadMin: 6, co2: 0,  kcal: 0,  annualCost: 0 },
    { id: 'tc',       icon: '🚌', label: 'Transports en commun', speed: { urbain: 18, periurbain: 25 }, overheadMin: 8, co2: 35, kcal: 0,  annualCost: 0 },
    { id: 'velo',     icon: '🚲', label: 'Vélo',                 speed: { urbain: 15, periurbain: 16 }, overheadMin: 2, co2: 0,  kcal: 30, annualCost: 150 },
    { id: 'veloElec', icon: '⚡', label: 'Vélo électrique',      speed: { urbain: 18, periurbain: 19 }, overheadMin: 2, co2: 5,  kcal: 25, annualCost: 330 },
    { id: 'marche',   icon: '🚶', label: 'Marche',               speed: { urbain: 4.8, periurbain: 4.8 }, overheadMin: 0, co2: 0, kcal: 55, annualCost: 0 }
  ];

  var DEFAULTS = {
    distance: 8, context: 'urbain', days: 5, telework: 0,
    roundTrip: true, weeks: 46, vehicle: 'essence', pass: 85, extras: 0
  };

  var PARAM_MAP = {
    d: 'distance', j: 'days', tw: 'telework', w: 'weeks',
    ctx: 'context', car: 'vehicle', sub: 'pass', fx: 'extras', rt: 'roundTrip'
  };

  var els = {};
  var toastTimer = null;

  function $(id) { return document.getElementById(id); }

  function init() {
    els.form = $('sim-form');
    els.results = $('results');
    els.error = $('form-error');
    els.reset = $('reset-btn');
    els.share = $('share-btn');
    els.toast = $('toast');
    if (!els.form || !els.results) { return; }

    applyFromUrlOrStorage();
    els.form.addEventListener('submit', onSubmit);
    els.form.addEventListener('input', onLiveChange);
    els.form.addEventListener('change', onLiveChange);
    els.reset.addEventListener('click', resetAll);
    els.share.addEventListener('click', shareLink);

    // Premier rendu si des paramètres valides sont déjà présents.
    var inputs = readInputs();
    if (inputs.errors.length === 0) { render(compute(inputs)); }
  }

  /* ---------- Lecture et validation des entrées ---------- */

  function readInputs() {
    var errors = [];
    var inputs = {
      distance: parseFloat(els.form.distance.value.replace(',', '.')),
      context: getRadioValue('context'),
      days: parseInt(els.form.days.value, 10),
      telework: parseInt(els.form.telework.value, 10),
      roundTrip: els.form.roundTrip.checked,
      weeks: parseInt(els.form.weeks.value, 10),
      vehicle: els.form.vehicle.value,
      pass: parseFloat(els.form.pass.value.replace(',', '.')),
      extras: parseFloat(els.form.extras.value.replace(',', '.'))
    };

    if (!(inputs.distance > 0) || inputs.distance > 1000) {
      errors.push('La distance aller simple doit être comprise entre 0,1 et 1 000 km.');
    }
    if (isNaN(inputs.days) || inputs.days < 0 || inputs.days > 7) {
      errors.push('Les jours de trajet par semaine doivent être compris entre 0 et 7.');
    }
    if (isNaN(inputs.telework) || inputs.telework < 0 || inputs.telework > 7) {
      errors.push('Les jours sans trajet doivent être compris entre 0 et 7.');
    }
    if (!isNaN(inputs.days) && !isNaN(inputs.telework) && inputs.telework > inputs.days) {
      errors.push('Les jours sans trajet ne peuvent pas dépasser les jours de trajet par semaine.');
    }
    if (!(inputs.weeks >= 1) || inputs.weeks > 52) {
      errors.push('Les semaines de trajet par an doivent être comprises entre 1 et 52.');
    }
    if (isNaN(inputs.pass) || inputs.pass < 0 || inputs.pass > 500) {
      errors.push("L'abonnement mensuel doit être compris entre 0 et 500 €.");
    }
    if (isNaN(inputs.extras) || inputs.extras < 0 || inputs.extras > 100) {
      errors.push('Les frais par trajet doivent être compris entre 0 et 100 €.');
    }
    if (!CAR[inputs.vehicle]) {
      errors.push('Type de voiture inconnu.');
    }
    if (!inputs.context || (inputs.context !== 'urbain' && inputs.context !== 'periurbain')) {
      errors.push('Choisissez un contexte de trajet.');
    }

    inputs.errors = errors;
    return inputs;
  }

  function getRadioValue(name) {
    var checked = els.form.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : null;
  }

  function showError(messages) {
    els.error.hidden = false;
    els.error.textContent = messages.join(' ');
    els.results.innerHTML = '';
    els.results.appendChild(emptyState());
  }

  /* ---------- Moteur de calcul ---------- */

  function compute(inputs) {
    var daysPerWeek = Math.max(0, inputs.days - inputs.telework);
    var oneWayTrips = daysPerWeek * inputs.weeks;
    var legs = oneWayTrips * (inputs.roundTrip ? 2 : 1);
    var kmYear = legs * inputs.distance;
    var ctx = inputs.context === 'periurbain' ? 'periurbain' : 'urbain';
    var car = CAR[inputs.vehicle];

    var results = MODES.map(function (mode) {
      var speed = mode.speed[ctx];
      // Temps porte-à-porte : déplacement plus temps d'accès fixe (stationnement, attente à l'arrêt…)
      var timePerTrip = inputs.distance / speed + (mode.overheadMin || 0) / 60; // heures
      var co2PerKm = mode.id === 'voiture' ? car.co2 : mode.co2;
      var costYear;
      var note = '';

      if (mode.id === 'voiture') {
        costYear = car.costKm * kmYear + inputs.extras * oneWayTrips;
        note = 'Coût complet : énergie, entretien, assurance, usure et décote. Conduite seule.';
      } else if (mode.id === 'tc') {
        costYear = inputs.pass * 12;
        if (inputs.pass === 0) {
          note = 'Aucun abonnement renseigné : le coût affiché est nul, pensez à ajouter le vôtre.';
        }
      } else {
        costYear = mode.annualCost;
        if (mode.id === 'marche') { note = 'Aucun coût direct.'; }
      }

      return {
        id: mode.id,
        icon: mode.icon,
        label: mode.label,
        detail: mode.id === 'voiture' ? car.label : '',
        costYear: costYear,
        costPerTrip: legs > 0 ? costYear / legs : 0,
        timeYear: timePerTrip * legs,
        timePerTrip: timePerTrip,
        co2Year: co2PerKm * kmYear / 1000, // kg
        kcalYear: mode.kcal * kmYear,
        note: note
      };
    });

    return {
      modes: results,
      kmYear: kmYear,
      oneWayTrips: oneWayTrips,
      daysPerWeek: daysPerWeek
    };
  }

  /* ---------- Rendu ---------- */

  function render(computed) {
    els.error.hidden = true;
    els.results.innerHTML = '';
    var modes = computed.modes;

    var summary = document.createElement('section');
    summary.className = 'card summary-card';
    var distanceFmt = formatNumber(Math.round(computed.kmYear));
    summary.innerHTML = '<h3>Votre année de trajets</h3>' +
      '<p><strong>' + distanceFmt + ' km</strong> par an, soit <strong>' +
      formatNumber(computed.oneWayTrips) + '</strong> trajets aller simple' +
      (computed.daysPerWeek === 0 ? ' (aucun jour de trajet hebdomadaire : vérifiez vos jours)' : '') +
      '.</p>';
    els.results.appendChild(summary);

    els.results.appendChild(buildVerdicts(modes));

    els.results.appendChild(buildMetricPanel('💶 Coût annuel', modes, 'costYear',
      function (m) { return formatEuros(m.costYear) + ' / an'; },
      { ascending: true, formatValue: formatEuros }));

    els.results.appendChild(buildMetricPanel('⏱️ Temps de trajet par an', modes, 'timeYear',
      function (m) { return formatHours(m.timeYear); },
      { ascending: true, formatValue: formatHours }));

    els.results.appendChild(buildMetricPanel('🌍 CO2 par an', modes, 'co2Year',
      function (m) { return formatKg(m.co2Year); },
      { ascending: true, formatValue: formatKg }));

    els.results.appendChild(buildMetricPanel('💪 Calories par an', modes, 'kcalYear',
      function (m) { return formatNumber(Math.round(m.kcalYear)) + ' kcal'; },
      { ascending: false, formatValue: function (v) { return formatNumber(Math.round(v)); } }));
  }

  function buildVerdicts(modes) {
    var cheapest = minBy(modes, 'costYear');
    var fastest = minBy(modes, 'timePerTrip');
    var greenest = minBy(modes, 'co2Year');
    var mostActive = maxBy(modes, 'kcalYear');

    var wrap = document.createElement('section');
    wrap.className = 'verdict-grid';
    wrap.innerHTML =
      verdict('💰', 'Le moins cher', cheapest) +
      verdict('⚡', 'Le plus rapide', fastest) +
      verdict('🌱', 'Le plus sobre', greenest) +
      verdict('💪', 'Le plus actif', mostActive);
    return wrap;
  }

  function verdict(icon, label, mode) {
    var value;
    if (label === 'Le moins cher') { value = formatEuros(mode.costYear) + ' / an'; }
    else if (label === 'Le plus rapide') { value = formatMinutes(mode.timePerTrip) + ' par trajet'; }
    else if (label === 'Le plus sobre') { value = formatKg(mode.co2Year) + ' / an'; }
    else { value = formatNumber(Math.round(mode.kcalYear)) + ' kcal / an'; }
    return '<div class="verdict"><span class="v-icon">' + icon + '</span>' +
      '<span class="v-label">' + label + '</span>' +
      '<span class="v-mode">' + mode.icon + ' ' + escapeHtml(mode.label) + '</span>' +
      '<span class="v-value">' + value + '</span></div>';
  }

  function buildMetricPanel(title, modes, key, valueFn, options) {
    var panel = document.createElement('section');
    panel.className = 'card metric-panel';
    var heading = document.createElement('h3');
    heading.textContent = title;
    panel.appendChild(heading);

    var sorted = modes.slice().sort(function (a, b) {
      return options.ascending ? a[key] - b[key] : b[key] - a[key];
    });
    var max = Math.max.apply(null, sorted.map(function (m) { return m[key]; }));

    sorted.forEach(function (m, index) {
      var pct = max > 0 ? Math.max(2, Math.round(m[key] / max * 100)) : 2;
      var row = document.createElement('div');
      row.className = 'metric-row';
      var barClass = 'metric-bar';
      if (m[key] === max && max > 0 && options.ascending) { barClass += ' is-worst'; }
      if (index === 0 && m[key] > 0) { barClass += ' is-best'; }

      var name = m.icon + ' ' + escapeHtml(m.label) + (m.detail ? ' (' + escapeHtml(m.detail) + ')' : '');
      row.innerHTML =
        '<div class="metric-top"><span class="metric-name">' + name + '</span>' +
        '<span class="metric-value">' + valueFn(m[key]) + '</span></div>' +
        '<div class="metric-bar-track" role="img" aria-label="' + escapeHtml(name) + ' : ' + valueFn(m[key]) + '">' +
        '<div class="' + barClass + '" style="width:' + pct + '%"></div></div>';

      if (m.note) {
        var note = document.createElement('p');
        note.className = 'metric-note';
        note.textContent = m.note;
        row.appendChild(note);
      }
      panel.appendChild(row);
    });
    return panel;
  }

  function emptyState() {
    var div = document.createElement('div');
    div.className = 'results-empty';
    div.textContent = 'Renseignez votre trajet puis cliquez sur Calculer : la comparaison complète apparaîtra ici.';
    return div;
  }

  /* ---------- Formatage ---------- */

  function formatNumber(n) {
    return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n);
  }
  function formatEuros(n) {
    return formatNumber(Math.round(n)) + ' €';
  }
  function formatKg(n) {
    return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n) + ' kg';
  }
  function formatHours(h) {
    var hours = Math.round(h);
    var days = Math.round(h / 24);
    return formatNumber(hours) + ' h (≈ ' + days + ' j)';
  }
  function formatMinutes(h) {
    var minutes = Math.round(h * 60);
    if (minutes < 60) { return minutes + ' min'; }
    var hh = Math.floor(minutes / 60);
    var mm = minutes % 60;
    return hh + ' h' + (mm > 0 ? ' ' + (mm < 10 ? '0' + mm : mm) : '');
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function minBy(arr, key) { return arr.reduce(function (a, b) { return b[key] < a[key] ? b : a; }); }
  function maxBy(arr, key) { return arr.reduce(function (a, b) { return b[key] > a[key] ? b : a; }); }

  /* ---------- Événements ---------- */

  function onSubmit(e) {
    e.preventDefault();
    var inputs = readInputs();
    if (inputs.errors.length > 0) { showError(inputs.errors); return; }
    persist(inputs);
    render(compute(inputs));
  }

  function onLiveChange() {
    // Recalcul en direct uniquement si le formulaire est valide.
    var inputs = readInputs();
    if (inputs.errors.length > 0) { return; }
    persist(inputs);
    render(compute(inputs));
  }

  function resetAll() {
    els.form.distance.value = DEFAULTS.distance;
    els.form.days.value = DEFAULTS.days;
    els.form.telework.value = DEFAULTS.telework;
    els.form.weeks.value = DEFAULTS.weeks;
    els.form.vehicle.value = DEFAULTS.vehicle;
    els.form.pass.value = DEFAULTS.pass;
    els.form.extras.value = DEFAULTS.extras;
    els.form.roundTrip.checked = DEFAULTS.roundTrip;
    var urbain = els.form.querySelector('input[name="context"][value="' + DEFAULTS.context + '"]');
    if (urbain) { urbain.checked = true; }
    try { localStorage.removeItem('ecotrajet.inputs'); } catch (e) { /* stockage indisponible */ }
    els.error.hidden = true;
    els.results.innerHTML = '';
    els.results.appendChild(emptyState());
  }

  function shareLink() {
    var inputs = readInputs();
    if (inputs.errors.length > 0) { showError(inputs.errors); return; }
    var params = new URLSearchParams();
    params.set('d', inputs.distance);
    params.set('rt', inputs.roundTrip ? '1' : '0');
    params.set('j', inputs.days);
    params.set('tw', inputs.telework);
    params.set('w', inputs.weeks);
    params.set('ctx', inputs.context);
    params.set('car', inputs.vehicle);
    params.set('sub', inputs.pass);
    params.set('fx', inputs.extras);
    var url = location.origin + location.pathname + '?' + params.toString();

    copyToClipboard(url).then(function () {
      showToast('Lien copié : envoyez-le pour partager cette comparaison.');
    }, function () {
      window.prompt('Copiez ce lien pour partager la comparaison :', url);
    });
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      try {
        if (document.execCommand('copy')) { resolve(); } else { reject(); }
      } catch (e) {
        reject(e);
      } finally {
        document.body.removeChild(area);
      }
    });
  }

  function showToast(message) {
    if (!els.toast) { return; }
    els.toast.textContent = message;
    els.toast.hidden = false;
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 3200);
  }

  /* ---------- Persistance ---------- */

  function persist(inputs) {
    try {
      localStorage.setItem('ecotrajet.inputs', JSON.stringify(inputs));
    } catch (e) { /* stockage indisponible : le site reste fonctionnel */ }
  }

  function applyFromUrlOrStorage() {
    var params = new URLSearchParams(location.search);
    var hasUrlParams = params.get('d') !== null;
    var stored = null;
    if (!hasUrlParams) {
      try {
        var raw = localStorage.getItem('ecotrajet.inputs');
        if (raw) { stored = JSON.parse(raw); }
      } catch (e) { stored = null; }
    }
    var source = hasUrlParams ? paramToInputs(params) : stored;
    if (!source) { return; }

    if (typeof source.distance !== 'undefined' && source.distance !== null) { els.form.distance.value = source.distance; }
    if (typeof source.days !== 'undefined' && source.days !== null) { els.form.days.value = source.days; }
    if (typeof source.telework !== 'undefined' && source.telework !== null) { els.form.telework.value = source.telework; }
    if (typeof source.weeks !== 'undefined' && source.weeks !== null) { els.form.weeks.value = source.weeks; }
    if (source.vehicle && CAR[source.vehicle]) { els.form.vehicle.value = source.vehicle; }
    if (typeof source.pass !== 'undefined' && source.pass !== null) { els.form.pass.value = source.pass; }
    if (typeof source.extras !== 'undefined' && source.extras !== null) { els.form.extras.value = source.extras; }
    if (typeof source.roundTrip !== 'undefined' && source.roundTrip !== null) {
      els.form.roundTrip.checked = source.roundTrip === true || source.roundTrip === '1' || source.roundTrip === 'true';
    }
    if (source.context === 'urbain' || source.context === 'periurbain') {
      var radio = els.form.querySelector('input[name="context"][value="' + source.context + '"]');
      if (radio) { radio.checked = true; }
    }
  }

  function paramToInputs(params) {
    var inputs = {};
    var d = parseFloat(params.get('d'));
    if (!isNaN(d)) { inputs.distance = d; }
    var j = parseInt(params.get('j'), 10);
    if (!isNaN(j)) { inputs.days = j; }
    var tw = parseInt(params.get('tw'), 10);
    if (!isNaN(tw)) { inputs.telework = tw; }
    var w = parseInt(params.get('w'), 10);
    if (!isNaN(w)) { inputs.weeks = w; }
    var sub = parseFloat(params.get('sub'));
    if (!isNaN(sub)) { inputs.pass = sub; }
    var fx = parseFloat(params.get('fx'));
    if (!isNaN(fx)) { inputs.extras = fx; }
    var rt = params.get('rt');
    if (rt !== null) { inputs.roundTrip = rt === '1'; }
    var ctx = params.get('ctx');
    if (ctx === 'urbain' || ctx === 'periurbain') { inputs.context = ctx; }
    var car = params.get('car');
    if (car && CAR[car]) { inputs.vehicle = car; }
    return inputs;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
