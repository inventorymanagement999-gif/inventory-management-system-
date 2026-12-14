
'use strict';

const seed = [
  {id:1,name:'Wireless Mouse',category:'Electronics',supplier:'Tech Supply',warehouse:'London',qty:42,price:18},
  {id:2,name:'USB-C Cable',category:'Accessories',supplier:'Tech Supply',warehouse:'London',qty:8,price:9},
  {id:3,name:'Office Chair',category:'Furniture',supplier:'Office Direct',warehouse:'Slough',qty:16,price:120},
  {id:4,name:'Keyboard',category:'Electronics',supplier:'Office Direct',warehouse:'Slough',qty:4,price:35}
];

const $ = id => document.getElementById(id);

let products = JSON.parse(localStorage.getItem('ims-products') || 'null') || seed;
let transactions = JSON.parse(localStorage.getItem('ims-transactions') || '[]');
let page = 'Dashboard', pendingAdjustment = null, toastTimer;

const pages = [
  'Dashboard',
  'Products',
  'Suppliers',
  'Warehouses',
  'Categories',
  'Low-stock alerts',
  'Transactions',
  'Reports'
];

const descriptions = {
  Dashboard:'Monitor stock levels, inventory value and products that need attention.',
  Products:'Browse your inventory and manage incoming and outgoing stock.',
  Suppliers:'View supplier relationships and the stock associated with each supplier.',
  Warehouses:'See how stock is distributed across your warehouse locations.',
  Categories:'Review the products and stock units in each category.',
  'Low-stock alerts':'Identify products with fewer than 10 units remaining.',
  Transactions:'Review the history of stock movements in your workspace.',
  Reports:'Review inventory totals and the distribution of stock by product.'
};

const icons = {
  Dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  Products:'<path d="m12 3 9 5v8l-9 5-9-5V8l9-5ZM3 8l9 5 9-5m-9 5v8M7.5 5.5l9 5"/>',
  Suppliers:'<path d="M3 5h12v13H3zm12 5h3l3 4v4h-6"/><circle cx="7" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>',
  Warehouses:'<path d="m3 10 9-7 9 7v11H3zM7 21V12h10v9M7 15h10M7 18h10"/>',
  Categories:'<path d="M3 4h8l10 10-7 7L3 10z"/><circle cx="7.5" cy="8.5" r="1"/>',
  'Low-stock alerts':'<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 3h.01"/>',
  Transactions:'<path d="M3 7h17l-4-4m4 14H3l4 4M20 7l-4 4M3 17l4-4"/>',
  Reports:'<path d="M4 3v17h17M8 16v-4m5 4V7m5 9V4"/>',
  Stock:'<path d="M4 9h16v11H4zM3 4h18v5H3zM9 13h6"/>',
  Value:'<circle cx="12" cy="12" r="9"/><path d="M15 8h-3a3 3 0 0 0-3 3v5m-2 0h8M7 12h7"/>',
  Search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  Arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>'
};

const icon = id => `
  <svg aria-hidden="true"
       viewBox="0 0 24 24"
       fill="none"
       stroke="currentColor"
       stroke-width="1.7"
       stroke-linecap="round"
       stroke-linejoin="round">
       ${icons[id] || icons.Products}
  </svg>
`;

const esc = s => String(s).replace(/[&<>"']/g,c=>({
  '&':'&amp;',
  '<':'&lt;',
  '>':'&gt;',
  '"':'&quot;',
  "'":'&#39;'
}[c]));

const money = n => Number(n).toLocaleString('en-GB',{
  style:'currency',
  currency:'GBP'
});

const number = n => Number(n).toLocaleString('en-GB');

const isLow = p => p.qty < 10;

// Save inventory data

function save(){
  localStorage.setItem('ims-products',JSON.stringify(products));
  localStorage.setItem('ims-transactions',JSON.stringify(transactions));
}

// Notification messages

function toast(message){
  const el = $('toast');

  el.textContent = message;
  el.hidden = false;

  clearTimeout(toastTimer);

  toastTimer = setTimeout(()=>{
    el.hidden = true;
  },3500);
}

// Generate tables

function table(headers,rows){
  return `
    <div class="table-scroll overflow-x-auto"
         tabindex="0"
         role="region"
         aria-label="Data table">

      <table class="w-full">

        <thead>
          <tr>
            ${headers.map(h=>`
              <th scope="col">${esc(h)}</th>
            `).join('')}
          </tr>
        </thead>

        <tbody>
          ${rows.map(r=>`
            <tr>
              ${r.map(c=>`<td>${c}</td>`).join('')}
            </tr>
          `).join('') || `
            <tr>
              <td class="empty-state" colspan="${headers.length}">
                No records to display.
              </td>
            </tr>
          `}
        </tbody>

      </table>
    </div>
  `;
}

// Product stock status

function status(p){

  const kind = p.qty === 0
    ? 'out'
    : isLow(p) ? 'low' : 'healthy';

  const label = p.qty === 0
    ? 'Out of stock'
    : isLow(p) ? 'Low stock' : 'In stock';

  return `
    <span class="status-pill ${kind}">
      <i></i>${label}
    </span>
  `;
}

// Product inventory table

function productTable(list){

  return table(
    [
      'Product',
      'Category',
      'Supplier',
      'Warehouse',
      'Stock',
      'Unit price',
      'Status',
      'Actions'
    ],

    list.map(p=>[

      `<div class="product-cell">
        <span class="product-icon">
          ${icon('Products')}
        </span>
        <strong>${esc(p.name)}</strong>
      </div>`,

      esc(p.category),
      esc(p.supplier),
      esc(p.warehouse),

      `<span class="stock-count ${isLow(p)?'stock-warning':''}">
        ${number(p.qty)}
      </span>`,

      money(p.price),

      status(p),

      `<div class="flex gap-2">
        <button class="action-btn"
          data-adjust="1"
          data-id="${esc(p.id)}"
          aria-label="Stock in: ${esc(p.name)}">
          + In
        </button>

        <button class="action-btn"
          data-adjust="-1"
          data-id="${esc(p.id)}"
          aria-label="Stock out: ${esc(p.name)}">
          − Out
        </button>
      </div>`
    ])
  );
}

// Dashboard statistics

function statCards(low){

  const stats = [
    [
      'Total products',
      number(products.length),
      'Products',
      'Distinct products',
      'teal'
    ],
    [
      'Stock units',
      number(products.reduce((a,p)=>a+p.qty,0)),
      'Stock',
      'Across all warehouses',
      'blue'
    ],
    [
      'Low-stock items',
      number(low.length),
      'Low-stock alerts',
      'Below 10 units',
      'amber'
    ],
    [
      'Inventory value',
      money(products.reduce((a,p)=>a+p.qty*p.price,0)),
      'Value',
      'Current stock × unit price',
      'violet'
    ]
  ];

  return `
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">

      ${stats.map(([k,v,i,h,c])=>`

        <section class="metric panel">

          <div class="flex items-center justify-between gap-2">

            <p class="metric-label">${k}</p>

            <span class="metric-icon ${c}">
              ${icon(i)}
            </span>

          </div>

          <p class="metric-value">${v}</p>
          <p class="metric-hint">${h}</p>

        </section>

      `).join('')}

    </div>
  `;
}

// Stock chart

function stockChart(){

  const max = Math.max(1,...products.map(p=>p.qty));

  return `
    <section class="panel chart-panel">

      <div class="panel-head">
        <div>
          <h2>Stock by product</h2>
          <p>Current quantity on hand</p>
        </div>

        <span class="chart-key">
          <i></i> Units
        </span>
      </div>

      <div class="chart-content">

        ${products.length ? products.map(p=>`

          <div class="chart-row">

            <div class="flex justify-between items-center gap-3">

              <span class="truncate">
                ${esc(p.name)}
              </span>

              <strong class="tabular-nums">
                ${number(p.qty)}
              </strong>

            </div>

            <div class="chart-track">

              <div class="chart-fill ${isLow(p)?'warn':''}"
                   style="width:${p.qty/max*100}%">
              </div>

            </div>

          </div>

        `).join('') : `
          <p class="empty-state">
            Add a product to see stock levels.
          </p>
        `}

      </div>

    </section>
  `;
}

// Low-stock alerts

function alertPanel(low){

  return `
    <section class="panel attention-panel">

      <div class="panel-head">

        <div>
          <h2>Needs attention</h2>
          <p>Products below minimum stock</p>
        </div>

        <span class="metric-icon amber">
          ${icon('Low-stock alerts')}
        </span>

      </div>

      <div class="attention-list">

        ${low.length ? low.slice(0,4).map(p=>`

          <div class="attention-row">

            <div class="min-w-0">

              <strong class="block truncate">
                ${esc(p.name)}
              </strong>

              <p>
                ${esc(p.warehouse)} · ${esc(p.category)}
              </p>

            </div>

            <span class="attention-count">
              ${number(p.qty)} left
            </span>

          </div>

        `).join('') : `
          <p class="empty-state">
            All products have adequate stock.
          </p>
        `}

      </div>

      <button class="view-link" data-page="Low-stock alerts">
        View all alerts ${icon('Arrow')}
      </button>

    </section>
  `;
}

// Inventory panel

function inventoryPanel(list){

  const title = page === 'Dashboard'
    ? 'Inventory overview'
    : page === 'Products'
    ? 'All products'
    : 'Products requiring attention';

  return `
    <section class="panel table-panel">

      <div class="panel-head inventory-head">

        <div>
          <h2>${title}</h2>

          <p id="resultCount">
            ${list.length} product${list.length===1?'':'s'}
          </p>
        </div>

        <label class="search-box">

          <span class="sr-only">Search products</span>

          ${icon('Search')}

          <input id="search"
                 type="search"
                 placeholder="Search products…"
                 autocomplete="off">

        </label>

      </div>

      <div id="productTable">
        ${productTable(list)}
      </div>

    </section>
  `;
}

// Suppliers, warehouses and categories

function groupedTable(key){

  const vals = [...new Set(products.map(p=>p[key]))];

  return table(
    [page,'Products','Stock units'],

    vals.map(v=>{

      const list = products.filter(p=>p[key]===v);

      return [
        `<strong>${esc(v)}</strong>`,
        number(list.length),
        number(list.reduce((a,p)=>a+p.qty,0))
      ];

    })
  );
}

// Render application

function render(){

  $('heading').textContent = page;
  $('crumb').textContent = page;
  $('description').textContent = descriptions[page];

  const low = products.filter(isLow);

  $('nav').innerHTML = pages.map(p=>`

    <button type="button"
      class="navbtn ${p===page?'active':''}"
      data-page="${esc(p)}"
      ${p===page?'aria-current="page"':''}>

      ${icon(p)}

      <span>${p}</span>

      ${p==='Low-stock alerts' && low.length
        ? `<span class="nav-count">${low.length}</span>`
        : ''}

    </button>

  `).join('');

  let html = '';

  if(page==='Dashboard' || page==='Reports'){

    html = statCards(low) + `

      <div class="dashboard-grid mb-6">

        ${stockChart()}
        ${alertPanel(low)}

      </div>
    `;
  }

  if(['Dashboard','Products','Low-stock alerts'].includes(page)){

    html += inventoryPanel(
      page==='Low-stock alerts' ? low : products
    );
  }

  if(['Suppliers','Warehouses','Categories'].includes(page)){

    const key = {
      Suppliers:'supplier',
      Warehouses:'warehouse',
      Categories:'category'
    }[page];

    html = `

      <section class="panel table-panel">

        <div class="panel-head">

          <div>
            <h2>${page} overview</h2>
            <p>Grouped by ${key}</p>
          </div>

        </div>

        ${groupedTable(key)}

      </section>
    `;
  }

  if(page==='Transactions'){

    html = `

      <section class="panel table-panel">

        <div class="panel-head">

          <div>
            <h2>Stock movement history</h2>
            <p>${transactions.length} recorded movements</p>
          </div>

        </div>

        ${table(
          ['Date','Product','Type','Quantity'],

          transactions.map(t=>[
            esc(t.date),
            `<strong>${esc(t.name)}</strong>`,

            `<span class="status-pill ${t.type==='Stock in'?'healthy':'neutral'}">
              <i></i>${esc(t.type)}
            </span>`,

            number(t.qty)
          ])
        )}

      </section>
    `;
  }

  $('content').innerHTML = html;

  if($('search')){
    $('search').addEventListener('input',filterProducts);
  }
}

// Navigation

function go(p){

  if(!pages.includes(p)) return;

  page = p;

  render();
}

// Search functionality

function filterProducts(){

  const q = $('search').value.trim().toLowerCase();

  const list = products.filter(p=>

    (page!=='Low-stock alerts' || isLow(p)) &&

    [p.name,p.category,p.supplier,p.warehouse]
      .some(v=>String(v).toLowerCase().includes(q))
  );

  $('productTable').innerHTML = productTable(list);

  $('resultCount').textContent =
    list.length + ' product' + (list.length===1?'':'s');
}

// Stock adjustment dialog

function adjust(id,dir){

  const p = products.find(x=>String(x.id)===String(id));

  if(!p || ![1,-1].includes(dir)) return;

  pendingAdjustment = {
    id:p.id,
    dir
  };

  $('stockForm').reset();

  $('stockError').textContent = '';

  $('stockTitle').textContent =
    dir===1 ? 'Stock in' : 'Stock out';

  $('stockSummary').textContent =
    p.name + ' · ' + number(p.qty) + ' units available';

  $('stockConfirm').textContent =
    dir===1 ? 'Add stock' : 'Remove stock';

  $('stockModal').showModal();
}

// Stock-in and stock-out submission

$('stockForm').addEventListener('submit',e=>{

  e.preventDefault();

  if(!pendingAdjustment) return;

  const {id,dir} = pendingAdjustment;

  const p = products.find(x=>x.id===id);

  const n = Number(
    new FormData(e.target).get('quantity')
  );

  if(!p || !Number.isInteger(n) || n<=0 || p.qty+dir*n<0){

    $('stockError').textContent =
      'Invalid quantity or insufficient stock.';

    return;
  }

  p.qty += dir*n;

  transactions.unshift({
    name:p.name,
    type:dir===1 ? 'Stock in' : 'Stock out',
    qty:n,
    date:new Date().toLocaleString('en-GB')
  });

  save();

  $('stockModal').close();

  pendingAdjustment = null;

  render();

  toast('Stock updated for '+p.name+'.');
});

$('stockModal').addEventListener('close',()=>{

  pendingAdjustment = null;

});

// Add product dialog

$('add').addEventListener('click',()=>{

  $('modal').showModal();

});

// Save new product

$('form').addEventListener('submit',e=>{

  e.preventDefault();

  const d = Object.fromEntries(new FormData(e.target));

  for(const key of ['name','category','supplier','warehouse']){

    d[key] = d[key].trim();

    if(!d[key]){
      e.target.elements[key].focus();
      return;
    }

  }

  const qty = Number(d.qty);
  const price = Number(d.price);

  if(!Number.isInteger(qty) || qty<0 ||
     !Number.isFinite(price) || price<0){

    return;

  }

  let id = Date.now();

  while(products.some(p=>p.id===id)) id++;

  products.push({
    ...d,
    id,
    qty,
    price
  });

  save();

  e.target.reset();

  $('modal').close();

  go('Products');

  toast(d.name+' added successfully.');

});

// Button event handling

document.addEventListener('click',e=>{

  const btn = e.target.closest('button');

  if(!btn) return;

  if(btn.dataset.page){
    go(btn.dataset.page);
  }

  if(btn.dataset.adjust){
    adjust(btn.dataset.id,Number(btn.dataset.adjust));
  }

  if(btn.dataset.close){
    $(btn.dataset.close).close();
  }

});

// Start StockFlow

render();
