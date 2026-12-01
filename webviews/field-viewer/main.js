(function () {
  const t = window.jasperLocalize;
  const vscode = acquireVsCodeApi();

  const reportTitleEl = document.getElementById('reportTitle');
  const connectionBadgeEl = document.getElementById('connectionBadge');
  const connDotEl = document.getElementById('connDot');
  const connectionLabelEl = document.getElementById('connectionLabel');
  const searchInputEl = document.getElementById('searchInput');
  const btnRefreshStaticEl = document.getElementById('btnRefreshStatic');
  const btnInspectDbEl = document.getElementById('btnInspectDb');
  const statusBannerEl = document.getElementById('statusBanner');
  const statusBannerTextEl = document.getElementById('statusBannerText');
  const btnOpenLogEl = document.getElementById('btnOpenLog');
  const toastBannerEl = document.getElementById('toastBanner');
  const fieldCountLabelEl = document.getElementById('fieldCountLabel');
  const validationSummaryBadgeEl = document.getElementById('validationSummaryBadge');
  const inspectionBadgeEl = document.getElementById('inspectionBadge');
  const fieldsTableBodyEl = document.getElementById('fieldsTableBody');
  const queryCodeEl = document.getElementById('queryCode');

  let allFields = [];
  let validationEnabled = true;
  let toastTimeout = null;

  function updateConnectionUi(connectionName) {
    if (connectionName) {
      connDotEl.classList.add('active');
      connectionLabelEl.textContent = connectionName;
    } else {
      connDotEl.classList.remove('active');
      connectionLabelEl.textContent = t('No Connection');
    }
  }

  function showStatus(message, type, showLogBtn) {
    if (!message) {
      statusBannerEl.className = 'status-banner hidden';
      return;
    }
    statusBannerTextEl.textContent = message;
    statusBannerEl.className = 'status-banner status-' + (type || 'info');
    if (showLogBtn) {
      btnOpenLogEl.classList.remove('hidden');
    } else {
      btnOpenLogEl.classList.add('hidden');
    }
  }

  function showToast(text) {
    if (toastTimeout) {
      clearTimeout(toastTimeout);
    }
    toastBannerEl.textContent = t('Copied to the clipboard: ') + text;
    toastBannerEl.classList.remove('hidden');
    toastTimeout = setTimeout(function () {
      toastBannerEl.classList.add('hidden');
    }, 2500);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function validationLabel(status) {
    if (status === 'Obrigatório') return t('Required');
    if (status === 'Tipo incompatível') return t('Type mismatch');
    return status;
  }

  function renderValidationBadge(field) {
    if (!validationEnabled) {
      return '<span class="validation-badge validation-disabled" title="' +
        escapeHtml(t('Validation disabled in settings')) + '">—</span>';
    }
    const status = field.validationStatus || 'OK';
    const severity = field.validationSeverity || (status === 'OK' ? 'ok' : status === 'Obrigatório' ? 'warning' : 'error');
    const message = field.validationMessage || validationLabel(status);

    let cssClass = 'validation-ok';
    if (severity === 'error' || status === 'Tipo incompatível') {
      cssClass = 'validation-error';
    } else if (severity === 'warning' || status === 'Obrigatório') {
      cssClass = 'validation-warning';
    }

    return (
      '<span class="validation-badge ' +
      cssClass +
      '" title="' +
      escapeHtml(message) +
      '">' +
      escapeHtml(validationLabel(status)) +
      '</span>'
    );
  }

  function updateValidationSummary() {
    if (!validationSummaryBadgeEl) {
      return;
    }
    if (!validationEnabled || allFields.length === 0) {
      validationSummaryBadgeEl.classList.add('hidden');
      return;
    }

    let errors = 0;
    let warnings = 0;
    allFields.forEach(function (f) {
      const status = f.validationStatus || 'OK';
      const severity = f.validationSeverity || (status === 'OK' ? 'ok' : status === 'Obrigatório' ? 'warning' : 'error');
      if (severity === 'error' || status === 'Tipo incompatível') {
        errors += 1;
      } else if (severity === 'warning' || status === 'Obrigatório') {
        warnings += 1;
      }
    });

    validationSummaryBadgeEl.classList.remove('hidden', 'tag-error', 'tag-warning', 'tag-ok');
    if (errors > 0 || warnings > 0) {
      const parts = [];
      if (errors > 0) {
        parts.push(errors + (errors === 1 ? t(' incompatible') : t(' incompatible fields')));
      }
      if (warnings > 0) {
        parts.push(warnings + (warnings === 1 ? t(' required') : t(' required fields')));
      }
      validationSummaryBadgeEl.textContent = '⚠ ' + parts.join(', ');
      validationSummaryBadgeEl.classList.add(errors > 0 ? 'tag-error' : 'tag-warning');
    } else {
      validationSummaryBadgeEl.textContent = t('✓ Validation: OK');
      validationSummaryBadgeEl.classList.add('tag-ok');
    }
  }

  function renderTable() {
    const query = (searchInputEl.value || '').trim().toLowerCase();
    const filtered = allFields.filter(function (f) {
      if (!query) {
        return true;
      }
      return (
        f.name.toLowerCase().includes(query) ||
        (f.javaClass && f.javaClass.toLowerCase().includes(query)) ||
        (f.jdbcType && f.jdbcType.toLowerCase().includes(query)) ||
        (f.description && f.description.toLowerCase().includes(query)) ||
        (f.validationStatus && (f.validationStatus.toLowerCase().includes(query) ||
          validationLabel(f.validationStatus).toLowerCase().includes(query)))
      );
    });

    fieldCountLabelEl.textContent =
      filtered.length === allFields.length
        ? t('{0} field(s)', allFields.length)
        : t('{0} of {1} field(s)', filtered.length, allFields.length);

    updateValidationSummary();

    if (filtered.length === 0) {
      fieldsTableBodyEl.innerHTML =
        '<tr><td colspan="6" class="empty-state">' + escapeHtml(t('No fields found.')) + '</td></tr>';
      return;
    }

    fieldsTableBodyEl.innerHTML = filtered
      .map(function (f) {
        const reference = '$F{' + f.name + '}';
        const sourceBadge =
          f.source === 'jdbc'
            ? '<span class="badge-source" title="' +
              escapeHtml(t('Database column not declared in the .jrxml file')) + '">' +
              escapeHtml(t('New in SQL')) + '</span>'
            : '';
        const descHtml = f.description
          ? '<span class="field-desc">' + escapeHtml(f.description) + '</span>'
          : '';

        return (
          '<tr class="field-row" data-field="' +
          escapeHtml(f.name) +
          '" title="' +
          escapeHtml(t('Click to copy {0}', reference)) +
          '">' +
          '<td class="field-name-cell">' +
          escapeHtml(f.name) +
          sourceBadge +
          descHtml +
          '</td>' +
          '<td class="mono-cell">' +
          escapeHtml(f.javaClass) +
          '</td>' +
          '<td class="mono-cell">' +
          escapeHtml(f.jdbcType || '-') +
          '</td>' +
          '<td class="mono-cell">' +
          escapeHtml(f.nullable || '-') +
          '</td>' +
          '<td class="validation-cell">' +
          renderValidationBadge(f) +
          '</td>' +
          '<td class="col-actions">' +
          '<button type="button" class="btn-small btn-copy-expr" data-field="' +
          escapeHtml(f.name) +
          '" title="' +
          escapeHtml(t('Copy {0}', reference)) +
          '">$F{}</button> ' +
          '<button type="button" class="btn-small btn-copy-xml" data-field="' +
          escapeHtml(f.name) +
          '" data-class="' +
          escapeHtml(f.javaClass) +
          '" title="' + escapeHtml(t('Copy the <field> XML tag')) + '">&lt;field&gt;</button>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  fieldsTableBodyEl.addEventListener('click', function (event) {
    const target = event.target;
    if (target && target.classList) {
      if (target.classList.contains('btn-copy-xml')) {
        event.stopPropagation();
        vscode.postMessage({
          command: 'copyFieldXml',
          fieldName: target.getAttribute('data-field'),
          javaClass: target.getAttribute('data-class')
        });
        return;
      }
      if (target.classList.contains('btn-copy-expr')) {
        event.stopPropagation();
        vscode.postMessage({
          command: 'copyExpression',
          fieldName: target.getAttribute('data-field')
        });
        return;
      }
    }

    const row = target && target.closest ? target.closest('tr.field-row') : null;
    if (row) {
      vscode.postMessage({
        command: 'copyExpression',
        fieldName: row.getAttribute('data-field')
      });
    }
  });

  searchInputEl.addEventListener('input', function () {
    renderTable();
  });

  btnRefreshStaticEl.addEventListener('click', function () {
    showStatus('', 'info', false);
    vscode.postMessage({ command: 'refreshStatic' });
  });

  btnInspectDbEl.addEventListener('click', function () {
    showStatus('', 'info', false);
    vscode.postMessage({ command: 'inspectDatabase' });
  });

  connectionBadgeEl.addEventListener('click', function () {
    vscode.postMessage({ command: 'selectConnection' });
  });

  btnOpenLogEl.addEventListener('click', function () {
    vscode.postMessage({ command: 'openLog' });
  });

  window.addEventListener('message', function (event) {
    const message = event.data;
    if (!message || !message.command) {
      return;
    }

    switch (message.command) {
      case 'renderFields': {
        const data = message.data || {};
        reportTitleEl.textContent = 'Fields: ' + (data.reportName || '');
        updateConnectionUi(data.connectionName);
        allFields = Array.isArray(data.fields) ? data.fields : [];
        validationEnabled = data.validationEnabled !== false;

        if (data.inspectedWithDb) {
          inspectionBadgeEl.textContent =
            'Origem: XML + Metadados JDBC (' + (data.executionTimeMs || 0) + 'ms)';
        } else {
          inspectionBadgeEl.textContent = t('Source: Static XML');
        }

        queryCodeEl.textContent =
          data.queryString && data.queryString.trim().length > 0
            ? data.queryString
            : t('This report has no SQL query (<queryString>).');

        showStatus('', 'info', false);
        renderTable();
        break;
      }

      case 'updateConnectionStatus': {
        updateConnectionUi(message.connectionName);
        break;
      }

      case 'setLoading': {
        btnInspectDbEl.disabled = Boolean(message.loading);
        btnRefreshStaticEl.disabled = Boolean(message.loading);
        if (message.loading && message.message) {
          showStatus(message.message, 'info', false);
        }
        break;
      }

      case 'showError': {
        showStatus(message.message || t('Could not analyze fields.'), 'error', true);
        break;
      }

      case 'copiedToast': {
        showToast(message.text || '');
        break;
      }
    }
  });

  vscode.postMessage({ command: 'ready' });
})();
