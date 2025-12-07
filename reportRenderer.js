export function renderReport(container, parsed, options = {}) {
  container.innerHTML = "";
  const premium = !!options.premium;

  const headerHtml = `
    <div class="small">Website: <span class="key">${escape(parsed.header?.website || '—')}</span></div>
    <div class="small">Email: <span class="key">${escape(parsed.header?.email || '—')}</span></div>
    <hr/>
  `;
  container.insertAdjacentHTML('beforeend', headerHtml);

  if (premium && parsed.suspicious && parsed.suspicious.length) {
    container.insertAdjacentHTML('beforeend', `<div class="bad">Suspicious flags: ${parsed.suspicious.join('; ')}</div>`);
  }

  if (!parsed.products || parsed.products.length === 0) {
    container.insertAdjacentHTML('beforeend', `<div class="bad">No products detected.</div>`);
  } else {
    parsed.products.forEach(p => {
      const prodHtml = `
        <div class="product-card">
          <div class="key">${escape(p.title || p.title)}</div>
          ${premium ? `<div class="small">min: ${escape(p.min||'—')} max: ${escape(p.max||'—')}</div>
                       <div class="small">FOB: ${escape(p.fob||'—')} CIF: ${escape(p.cif||'—')}</div>
                       <div class="small">net: ${escape(p.net||'—')} commission: ${escape(p.commission||'—')}</div>` : ''}
          <pre class="small">${escape(p.raw || '')}</pre>
        </div>
      `;
      container.insertAdjacentHTML('beforeend', prodHtml);
    });
  }

  const footer = `<hr/><div class="small">Products: ${parsed.products ? parsed.products.length : 0} • Procedures: ${parsed.procedures ? parsed.procedures.length : 0}</div>`;
  container.insertAdjacentHTML('beforeend', footer);
}

export function clearReport(container) { container.innerHTML = ""; }

function escape(s){ if (!s && s !== 0) return ''; return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
