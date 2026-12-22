(function () {
  const bundle = JSON.parse(document.querySelector('meta[name="jasper-l10n"]').content);

  window.jasperLocalize = function (message, ...args) {
    const template = Object.prototype.hasOwnProperty.call(bundle, message) ? bundle[message] : message;
    return args.length ? template.replace(/\{(\d+)\}/g, (token, index) => {
      return Number(index) < args.length ? String(args[Number(index)]) : token;
    }) : template;
  };
})();
