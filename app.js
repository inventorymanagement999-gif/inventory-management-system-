
const seed = [
  {id:1,name:'Wireless Mouse',category:'Electronics',supplier:'Tech Supply',warehouse:'London',qty:42,price:18},
  {id:2,name:'USB-C Cable',category:'Accessories',supplier:'Tech Supply',warehouse:'London',qty:8,price:9},
  {id:3,name:'Office Chair',category:'Furniture',supplier:'Office Direct',warehouse:'Slough',qty:16,price:120},
  {id:4,name:'Keyboard',category:'Electronics',supplier:'Office Direct',warehouse:'Slough',qty:4,price:35}
];

let products = JSON.parse(localStorage.getItem('ims-products') || 'null') || seed;
let transactions = JSON.parse(localStorage.getItem('ims-transactions') || '[]');
let page = 'Dashboard';

const pages = [
  'Dashboard','Products','Suppliers','Warehouses',
  'Categories','Low-stock alerts','Transactions','Reports'
];

const $ = id => document.getElementById(id);

const esc = s => String(s).replace(/[&<>"']/g, c => ({
  '&':'&amp;',
  '<':'&lt;',
  '>':'&gt;',
  '"':'&quot;',
  "'":'&#39;'
}[c]));

const money = n => n.toLocaleString('en-GB', {
  style:'currency', currency:'GBP'
});

function save() {
  localStorage.setItem('ims-products', JSON.stringify(products));
  localStorage.setItem('ims-transactions', JSON.stringify(transactions));
}

function table(headers, rows) {
  return `<div class="overflow-x-auto">
    <table class="w-full">
      <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || '<tr><td>No records yet</td></tr>'}
      </tbody>
    </table>
  </div>`;
}

function productTable(list) {
  return table(
    ['Product','Category','Supplier','Warehouse','Stock','Price','Actions'],
    list.map(p => [
      esc(p.name),
      esc(p.category),
      esc(p.supplier),
      esc(p.warehouse),
      `<span class="${p.qty < 10 ? 'text-red-600' : 'text-emerald-700'} font-bold">${p.qty}</span>`,
      money(p.price),
      `<button class="text-blue-600 mr-3" onclick="adjust(${p.id},1)">Stock in</button>
       <button class="text-blue-600" onclick="adjust(${p.id},-1)">Stock out</button>`
    ])
  );
}

function adjust(id, dir) {
  const p = products.find(x => x.id === id);
  const raw = prompt('Enter quantity');
  if (raw === null) return;

  const n = Number(raw);

  if (!Number.isInteger(n) || n <= 0 || p.qty + dir * n < 0) {
    alert('Invalid quantity or insufficient stock');
    return;
  }

  p.qty += dir * n;

  transactions.unshift({
    name:p.name,
    type:dir === 1 ? 'Stock in' : 'Stock out',
    qty:n,
    date:new Date().toLocaleString('en-GB')
  });

  save();
  render();
}

function render() {
  $('heading').textContent = $('crumb').textContent = page;

  $('nav').innerHTML = pages.map(p =>
    `<button class="navbtn ${page === p ? 'active' : ''}"
      onclick="go('${p}')">${p}</button>`
  ).join('');

  const low = products.filter(p => p.qty < 10);
  const value = products.reduce((a,p) => a + p.qty * p.price, 0);

  const stats = [
    ['Products', products.length],
    ['Stock units', products.reduce((a,p) => a+p.qty,0)],
    ['Low-stock items', low.length],
    ['Inventory value', money(value)]
  ];

  let html = '';

  if (page === 'Dashboard' || page === 'Reports') {
    html = `
      <div class="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        ${stats.map(([k,v]) => `
          <div class="panel">
            <p class="text-sm text-slate-500">${k}</p>
            <p class="text-2xl font-bold mt-3">${v}</p>
          </div>`).join('')}
      </div>
      <section class="panel mb-6">
        <h3 class="font-bold mb-5">Stock by product</h3>
        ${products.map(p => `
          <div class="mb-4">
            <div class="flex justify-between text-sm mb-1">
              <span>${esc(p.name)}</span>
              <span>${p.qty}</span>
            </div>
            <div class="bg-slate-100 rounded h-3">
              <div class="bg-blue-500 h-3 rounded"
                style="width:${p.qty / Math.max(1,...products.map(x=>x.qty)) * 100}%">
              </div>
            </div>
          </div>`).join('')}
      </section>`;
  }

  if (['Dashboard','Products','Low-stock alerts'].includes(page)) {
    html += `
      <section class="panel">
        <h3 class="font-bold mb-3">
          ${page === 'Dashboard' ? 'Inventory overview' : page}
        </h3>
        <input id="search" placeholder="Search products"
          class="mb-4" oninput="filterProducts()">
        <div id="productTable">
          ${productTable(page === 'Low-stock alerts' ? low : products)}
        </div>
      </section>`;
  }

  if (['Suppliers','Warehouses','Categories'].includes(page)) {
    const key = {
      Suppliers:'supplier',
      Warehouses:'warehouse',
      Categories:'category'
    }[page];

    html = `<section class="panel">
      ${table(
        [page,'Products','Stock units'],
        [...new Set(products.map(p=>p[key]))].map(v => [
          esc(v),
          products.filter(p=>p[key]===v).length,
          products.filter(p=>p[key]===v).reduce((a,p)=>a+p.qty,0)
        ])
      )}
    </section>`;
  }

  if (page === 'Transactions') {
    html = `<section class="panel">
      ${table(
        ['Date','Product','Type','Quantity'],
        transactions.map(t => [
          esc(t.date),esc(t.name),t.type,t.qty
        ])
      )}
    </section>`;
  }

  $('content').innerHTML = html;
}

function go(p) {
  page = p;
  render();
}

function filterProducts() {
  const q = $('search').value.toLowerCase();

  $('productTable').innerHTML = productTable(
    products.filter(p =>
      (page !== 'Low-stock alerts' || p.qty < 10) &&
      [p.name,p.category,p.supplier,p.warehouse]
        .some(v => v.toLowerCase().includes(q))
    )
  );
}

$('add').onclick = () => $('modal').showModal();

$('form').onsubmit = e => {
  e.preventDefault();

  const d = Object.fromEntries(new FormData(e.target));

  products.push({
    ...d,
    id:Date.now(),
    qty:Number(d.qty),
    price:Number(d.price)
  });

  save();
  e.target.reset();
  $('modal').close();
  go('Products');
};

render();
