/* Pure Settings presentation. The parent owns all policy writes, verified
 * save boundaries and delegated input handlers. No listeners, clocks or timers. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./feature-power-r168') : root.BOFeaturePower,
    node ? require('./interest-settings') : root.BOInterestSettings, root);
  if (node) module.exports = api;
  else root.BOPowerSettingsUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (FP, IS, root) {
  'use strict';
  const ID = 'power-settings-controls';
  const EN = Object.freeze({
    title: 'Interest and feature power',
    featureTitle: 'Feature power · Level 20',
    featureLocked: 'Feature switches unlock at Level 20. Saved choices are retained while locked.',
    featureHelp: 'Checked means enabled in your saved choices. Saving and recovery are not affected.',
    featureInterest: 'Compound Interest',
    featurePassiveMoney: 'Passive Money',
    featurePassiveXp: 'Passive XP',
    featureUsername: 'Username display',
    featureCardGames: 'Card games',
    featureStatistics: 'Statistics',
    featureSurveys: 'Surveys',
    featureMarket: 'Market',
  });
  const FEATURES = Object.freeze({
    interest: 'featureInterest', passiveMoney: 'featurePassiveMoney', passiveXp: 'featurePassiveXp',
    username: 'featureUsername', cardGames: 'featureCardGames', statistics: 'featureStatistics',
    surveys: 'featureSurveys', market: 'featureMarket'
  });
  const esc = value => String(value ?? '').replace(/[&<>"']/g,
    char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
  function label(key, params = {}) {
    const full = 'powerSettings.' + key;
    const translated = root.BOTranslation?.t?.(full, params);
    const source = typeof translated === 'string' && translated && translated !== full ? translated : EN[key];
    return source.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,
      (all, name) => Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : all);
  }
  function binding(key, params) {
    return ' data-i18n="powerSettings.' + key + '"' +
      (params ? ' data-i18n-params="' + esc(JSON.stringify(params)) + '"' : '');
  }
 function message(tag, key, params, attrs = '') {
    return '<' + tag + attrs + binding(key, params) + '>' + esc(label(key, params)) + '</' + tag + '>';
  }
  function project(profile, prefs) {
    // The helpers inspect only known own data fields; unrelated prefs,
    // XP, usernames and autosave revisions are neither serialized nor read.
    const level = FP.level(profile), power = FP.settings(prefs), choice = IS.read(prefs);
    const policy = [power, choice];
    return {level, power,
      policySignature: JSON.stringify(policy), signature: JSON.stringify([level, policy])};
  }
  function stamp(view) {
    return ' data-player-level="' + view.level + '" data-power-signature="' + esc(view.policySignature) + '"';
  }
  function featureSwitches(view) {
    return FP.KEYS.map(key => {
      const id = 'power-feature-' + key, checked = !view.power.disabled.includes(key);
      return '<label class="power-feature-row" for="' + id + '">' +
        '<input id="' + id + '" type="checkbox" data-feature-power="' + key + '"' + stamp(view) +
        ' aria-describedby="power-feature-help"' +
        (checked ? ' checked' : '') + (view.level < FP.POLICY_LEVEL ? ' disabled' : '') + '>' +
        message('span', FEATURES[key]) + '</label>';
    }).join('');
  }
  function contents(view) {
    return message('h3', 'title', undefined, ' id="power-settings-title"') +
      '<fieldset class="power-feature-settings">' + message('legend', 'featureTitle') +
      (view.level < FP.POLICY_LEVEL ? message('p', 'featureLocked') : '') +
      message('p', 'featureHelp', undefined, ' id="power-feature-help"') +
      '<div class="power-feature-rows">' + featureSwitches(view) + '</div></fieldset>';
  }
  function render(profile, prefs) {
    const view = project(profile, prefs);
    return '<section id="' + ID + '" class="power-settings-controls" aria-labelledby="power-settings-title"' +
      ' data-power-ui-signature="' + esc(view.signature) + '">' + contents(view) + '</section>';
  }
  function paint(container, profile, prefs) {
    const view = project(profile, prefs);
    const section = container?.id === ID ? container : container?.querySelector?.('#' + ID);
    // Parent inserts render() into Settings; never replace an unrelated surface.
    if (!section || section.getAttribute('data-power-ui-signature') === view.signature) return false;
    const html = contents(view);
    section.innerHTML = html;
    section.setAttribute('data-power-ui-signature', view.signature);
    return true;
  }
  return Object.freeze({render, paint, EN, label});
});
