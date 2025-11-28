
// === CONFIG ===
const watchModels = ['skin-round', 'skin-squircle', 'skin-tonneau'];
const brands = ['ROLEX', 'PATEK', 'AUDEMARS', 'RICHARD MILLE', 'HUBLOT'];
const materials = [
  { name: 'Gold', color: '#BF953F' },
  { name: 'Rose', color: '#e6a48a' },
  { name: 'Silver', color: '#d1d5db' },
  { name: 'Carbon', color: '#333333' }
];
const faceColors = ['#004225', '#000000', '#1e3a8a', '#7f1d1d', '#ffffff', '#10b981'];

const assetCatalog = [
  { id: 'coffee', name: 'Café Premium', icon: '☕', type: 'item', basePrice: 5000 },
  { id: 'car', name: 'Porsche 911', icon: '🏎️', type: 'item', basePrice: 850000 },
  { id: 'jet', name: 'Jatinho', icon: '✈️', type: 'item', basePrice: 45000000 }
];

let gameState = {
  goalName: "",
  target: 0,
  current: 0,
  money: 0,
  inventory: [],
  activeWatch: null,
  lastShopDate: null,
  dailyShopItems: []
};

let stopwatch = { running: false, startTime: 0, elapsed: 0, interval: null };
let isDragging = false;
let clockRect;

// === INIT ===
window.addEventListener("load", () => {
  init();
});

function init() {
  const saved = localStorage.getItem("palhacoGame_v9");
  if (saved) {
    try {
      gameState = JSON.parse(saved);
      if (!gameState.activeWatch || !gameState.activeWatch.colors) {
        gameState.activeWatch = createWatchObject('skin-round', 'ROLEX', materials[0], '#004225');
      }
    } catch (e) {
      resetDefault();
    }
  } else {
    resetDefault();
  }

  if (gameState.target > 0) {
    document.getElementById('setup-panel').classList.add('hidden');
    document.getElementById('game-panel').classList.remove('hidden');
    document.getElementById('current-goal-title').innerText = gameState.goalName;
  } else {
    document.getElementById('setup-panel').classList.remove('hidden');
    document.getElementById('game-panel').classList.add('hidden');
  }

  checkDailyShop();
  updateUI();

  try {
    applyWatch(gameState.activeWatch);
  } catch (e) {
    resetDefault();
    applyWatch(gameState.activeWatch);
  }

  setInterval(updateShopTimer, 60000);
  updateShopTimer();
}

function resetDefault() {
  gameState = {
    goalName: "",
    target: 0,
    current: 0,
    money: 0,
    inventory: [],
    activeWatch: createWatchObject('skin-round', 'ROLEX', materials[0], '#004225'),
    lastShopDate: null,
    dailyShopItems: []
  };
}

function hardReset() {
  if (confirm("Isso vai apagar todo seu dinheiro e progresso para corrigir o erro. Confirmar?")) {
    localStorage.clear();
    location.reload();
  }
}

// === WATCH FACTORY ===
function createWatchObject(model, brand, mat, face) {
  return {
    id: `w_${Date.now()}_${Math.random()}`,
    type: 'watch',
    name: `${brand} ${mat.name}`,
    model,
    brand,
    colors: {
      body: mat.color,
      face,
      accent: mat.name === 'Carbon' ? '#f00' : '#FFD700'
    },
    basePrice: Math.floor(Math.random() * 500000) + 50000
  };
}

// === MAIN ACTIONS ===
function startGame() {
  try {
    const nameInput = document.getElementById('goal-name');
    const targetInput = document.getElementById('goal-target');
    if (!nameInput || !targetInput) {
      alert("Erro Crítico: Campos de entrada não encontrados.");
      return;
    }
    const name = nameInput.value.trim();
    const target = parseInt(targetInput.value);
    if (!name || isNaN(target) || target <= 0) {
      alert("Atenção: Digite um nome para a meta e um valor numérico válido.");
      return;
    }
    gameState.goalName = name;
    gameState.target = target;
    gameState.current = 0;
    saveGame();

    document.getElementById('setup-panel').classList.add('hidden');
    document.getElementById('game-panel').classList.remove('hidden');
    document.getElementById('current-goal-title').innerText = gameState.goalName;
    updateUI();
    setTimeout(() => {
      const el = document.getElementById('clock-container');
      if (el) clockRect = el.getBoundingClientRect();
    }, 200);
  } catch (e) {
    alert("Ocorreu um erro ao iniciar: " + e.message);
  }
}

function updateUI() {
  if (!gameState) return;
  document.getElementById('wallet-display').innerText = formatCurrency(gameState.money);
  document.getElementById('progress-text').innerText = gameState.current;
  document.getElementById('target-text').innerText = gameState.target;
  document.getElementById('inventory-count').innerText = `${gameState.inventory.length} itens`;

  const minDeg = (gameState.current / (gameState.target || 1)) * 360;
  document.getElementById('minute-hand').style.transform = `rotate(${minDeg}deg)`;

  const wealthFactor = 5000000;
  const hourDeg = (gameState.money % wealthFactor) / wealthFactor * 360;
  document.getElementById('hour-hand').style.transform = `rotate(${hourDeg}deg)`;

  renderInventory();
}

// === DRAG SYSTEM ===
function startDrag(e) {
  if (gameState.current >= gameState.target) return;
  isDragging = true;
  const hint = document.getElementById('drag-hint');
  if (hint) hint.style.opacity = '0';
  const el = document.getElementById('clock-container');
  if (el) clockRect = el.getBoundingClientRect();
  updateDrag(e);
  document.addEventListener('mousemove', updateDrag);
  document.addEventListener('mouseup', endDrag);
  document.addEventListener('touchmove', updateDrag, { passive: false });
  document.addEventListener('touchend', endDrag);
}

function updateDrag(e) {
  if (!isDragging) return;
  e.preventDefault();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  const centerX = clockRect.left + clockRect.width / 2;
  const centerY = clockRect.top + clockRect.height / 2;

  let angle = Math.atan2(clientY - centerY, clientX - centerX) * (180 / Math.PI);
  angle += 90;
  if (angle < 0) angle += 360;

  const step = 360 / gameState.target;
  let newProgress = Math.round(angle / step);
  if (newProgress > gameState.target) newProgress = 0;

  if (newProgress !== gameState.current) {
    const diff = Math.abs(newProgress - gameState.current);
    if (diff < 5 || (gameState.current === 0 && newProgress === 1) || (gameState.current === gameState.target && newProgress === 0)) {
      const oldVal = gameState.current;
      gameState.current = newProgress;
      updateUI();
      if (gameState.current > oldVal) triggerClownEvent();
      if (gameState.current === gameState.target) {
        endDrag();
        celebrateWin();
      }
    }
  }
}

function endDrag() {
  isDragging = false;
  saveGame();
  document.removeEventListener('mousemove', updateDrag);
  document.removeEventListener('mouseup', endDrag);
  document.removeEventListener('touchmove', updateDrag);
  document.removeEventListener('touchend', endDrag);
}

// === EVENTS / CLOWN / MONEY ===
function triggerClownEvent() {
  if (gameState.current % 10 === 0) {
    const clown = document.getElementById('clown-layer');
    clown.classList.add('active');
    setTimeout(() => {
      spawnMoneyBag(true);
      spawnMoneyBag(true);
    }, 300);
    setTimeout(() => clown.classList.remove('active'), 1200);
  } else {
    if (Math.random() > 0.7) spawnMoneyBag(false);
  }
}

function spawnMoneyBag(isBig) {
  const bag = document.createElement('div');
  bag.innerHTML = isBig ? '💰' : '💵';
  bag.className = 'money-bag';
  bag.style.fontSize = isBig ? '3rem' : '2rem';
  bag.style.left = (Math.floor(Math.random() * 70) + 15) + '%';
  const base = isBig ? 5000 : 500;
  const value = base + Math.floor(Math.random() * base);
  bag.onclick = () => collectMoney(value, bag);
  document.body.appendChild(bag);
  setTimeout(() => bag.remove(), 2500);
}

function collectMoney(amount, el) {
  gameState.money += amount;
  saveGame();
  updateUI();
  const float = document.createElement('div');
  float.className = 'float-up';
  float.innerText = `+${formatCurrency(amount)}`;
  float.style.left = el.style.left;
  float.style.top = el.getBoundingClientRect().top + 'px';
  document.body.appendChild(float);
  el.remove();
  setTimeout(() => float.remove(), 1000);
}

function celebrateWin() {
  for (let i = 0; i < 50; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.backgroundColor = ['#f00', '#0f0', '#00f', '#ff0'][Math.floor(Math.random() * 4)];
    c.style.animationDuration = (Math.random() * 2 + 2) + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }

  const clown = document.getElementById('clown-layer');
  const face = document.getElementById('clown-face');
  face.innerText = '😎';
  clown.classList.add('active');

  setTimeout(() => {
    alert("🏆 META CONCLUÍDA! \n\nParabéns! Vamos para a próxima.");
    gameState.goalName = "";
    gameState.target = 0;
    gameState.current = 0;
    saveGame();
    location.reload();
  }, 1500);
}

function applyWatch(watch) {
  if (!watch || !watch.colors) return;
  const container = document.getElementById('clock-container');
  container.className = `skin-round relative w-72 h-72 flex items-center justify-center mb-8 clock-interactive-area transition-all duration-500 ${watch.model}`;
  container.style.setProperty('--body-color', watch.colors.body);
  container.style.setProperty('--face-color', watch.colors.face);
  container.style.setProperty('--accent-color', watch.colors.accent);
  const brandEl = container.querySelector('.watch-brand');
  if (brandEl) brandEl.innerText = watch.brand;
  gameState.activeWatch = watch;
  saveGame();
}

// === SHOP ===
function checkDailyShop() {
  const today = new Date().toDateString();
  if (gameState.lastShopDate !== today) {
    const newShop = [];
    for (let i = 0; i < 4; i++) {
      const model = watchModels[Math.floor(Math.random() * watchModels.length)];
      const brand = brands[Math.floor(Math.random() * brands.length)];
      const mat = materials[Math.floor(Math.random() * materials.length)];
      const face = faceColors[Math.floor(Math.random() * faceColors.length)];
      const watch = createWatchObject(model, brand, mat, face);
      if (brand === 'RICHARD MILLE') watch.basePrice *= 5;
      newShop.push(watch);
    }
    const assets = [...assetCatalog].sort(() => 0.5 - Math.random()).slice(0, 3);
    gameState.dailyShopItems = [...newShop, ...assets];
    gameState.lastShopDate = today;
    saveGame();
    const badge = document.getElementById('shop-badge');
    if (badge) badge.classList.remove('hidden');
  }
}

function toggleShop() {
  const modal = document.getElementById('shop-modal');
  const hidden = modal.classList.contains('hidden');
  if (hidden) {
    modal.classList.remove('hidden');
    filterShop('watch');
    const badge = document.getElementById('shop-badge');
    if (badge) badge.classList.add('hidden');
  } else {
    modal.classList.add('hidden');
  }
}

function filterShop(type) {
  const container = document.getElementById('shop-items');
  container.innerHTML = '';
  let items = gameState.dailyShopItems;
  if (type === 'watch') items = items.filter(i => i.type === 'watch');
  else items = items.filter(i => i.type !== 'watch');

  items.forEach(item => {
    const owned = gameState.inventory.some(i => i.name === item.name);
    const canBuy = gameState.money >= item.basePrice;
    const card = document.createElement('div');
    card.className = `p-3 rounded-xl border-2 flex flex-col justify-between min-h-[140px] relative transition ${
      owned ? 'bg-gray-100 opacity-60' : 'bg-white border-green-200 cursor-pointer'
    }`;

    let iconDisplay = item.icon || '⌚';
    let style = item.type === 'watch' ? `style="color:${item.colors.body}"` : '';

    card.innerHTML = `
      <div class="text-4xl text-center mb-2" ${style}>${iconDisplay}</div>
      <div class="text-center font-bold text-gray-800 text-xs">${item.name}</div>
      <div class="mt-auto text-center font-bold ${canBuy ? 'text-green-600' : 'text-red-300'} text-xs bg-gray-100 rounded py-1">
        ${owned ? 'COMPRADO' : formatCurrency(item.basePrice)}
      </div>
    `;
    if (!owned && canBuy) card.onclick = () => buyItem(item);
    container.appendChild(card);
  });
}

function buyItem(item) {
  if (gameState.money >= item.basePrice) {
    gameState.money -= item.basePrice;
    gameState.inventory.push(item);
    if (item.type === 'watch' && confirm("Equipar?")) applyWatch(item);
    saveGame();
    updateUI();
    toggleShop();
  }
}

// === INVENTORY ===
function renderInventory() {
  const list = document.getElementById('inventory-list');
  if (gameState.inventory.length === 0) {
    list.innerHTML = '<span class="text-gray-300 text-xs italic w-full text-center py-4">Vazio</span>';
    return;
  }
  list.innerHTML = gameState.inventory
    .map(
      (item, idx) => `
      <div onclick="clickInv(${idx})" class="flex flex-col items-center bg-gray-50 p-2 rounded border min-w-[70px] cursor-pointer">
        <span class="text-2xl">${item.type === 'watch' ? '⌚' : item.icon}</span>
        <span class="text-[0.6rem] text-gray-500 truncate w-full text-center">${item.name}</span>
      </div>
    `
    )
    .join('');
}

function clickInv(idx) {
  const item = gameState.inventory[idx];
  if (item.type === 'watch' && confirm("Equipar " + item.name + "?")) {
    applyWatch(item);
    updateUI();
  }
}

// === STOPWATCH ===
function toggleStopwatch() {
  if (stopwatch.running) {
    clearInterval(stopwatch.interval);
    stopwatch.running = false;
    document.getElementById('stopwatch-icon').className = 'fas fa-play';
    document.getElementById('stopwatch-btn').classList.replace('bg-red-600', 'bg-green-600');
  } else {
    stopwatch.startTime = Date.now() - stopwatch.elapsed;
    stopwatch.interval = setInterval(() => {
      stopwatch.elapsed = Date.now() - stopwatch.startTime;
      const tot = Math.floor(stopwatch.elapsed / 1000);
      const h = Math.floor(tot / 3600).toString().padStart(2, '0');
      const m = Math.floor((tot % 3600) / 60).toString().padStart(2, '0');
      const s = (tot % 60).toString().padStart(2, '0');
      document.getElementById('stopwatch-display').innerText = `${h}:${m}:${s}`;
    }, 100);
    stopwatch.running = true;
    document.getElementById('stopwatch-icon').className = 'fas fa-pause';
    document.getElementById('stopwatch-btn').classList.replace('bg-green-600', 'bg-red-600');
  }
}

function updateShopTimer() {
  const now = new Date();
  const tom = new Date(now);
  tom.setDate(tom.getDate() + 1);
  tom.setHours(0, 0, 0, 0);
  const diff = tom - now;
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  document.getElementById('shop-timer').innerText = `Renova: ${h}h ${m}m`;
}

// === HELPERS ===
function formatCurrency(val) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}
function saveGame() {
  localStorage.setItem('palhacoGame_v9', JSON.stringify(gameState));
}

// Expor funções para o HTML (onclicks)
window.startGame = startGame;
window.hardReset = hardReset;
window.startDrag = startDrag;
window.toggleShop = toggleShop;
window.filterShop = filterShop;
window.toggleStopwatch = toggleStopwatch;
window.clickInv = clickInv;
