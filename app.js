import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const supabase = createClient('https://heslbxkglfmheyldshbo.supabase.co', 'sb_publishable_s-olTQcQ6wsILIVOD_lhKA_x4Pcbseo');
function initSupabase() {}



let authMode = 'login';
let currentUser = null;
let profile = null;
let transactions = [];
let pendingAction = null;
let hideBalance = false;
let selectedNetwork = 'MTN';
let selectedPlanIndex = 0;

const dataCatalog = {
  MTN: [
    { name: '1GB SME (30 Days)', regular: 320, pro: 265 },
    { name: '2GB SME (30 Days)', regular: 600, pro: 530 },
    { name: '5GB SME (30 Days)', regular: 1450, pro: 1320 },
    { name: '10GB Corporate (30 Days)', regular: 2850, pro: 2600 }
  ],
  Airtel: [
    { name: '1GB CG (30 Days)', regular: 310, pro: 260 },
    { name: '2GB CG (30 Days)', regular: 600, pro: 520 },
    { name: '5GB CG (30 Days)', regular: 1450, pro: 1300 },
    { name: '10GB CG (30 Days)', regular: 2800, pro: 2580 }
  ],
  Glo: [
    { name: '1.35GB (14 Days)', regular: 480, pro: 440 },
    { name: '2.9GB (30 Days)', regular: 950, pro: 880 },
    { name: '5.8GB (30 Days)', regular: 1900, pro: 1760 },
    { name: '10GB (30 Days)', regular: 2950, pro: 2750 }
  ],
  '9mobile': [
    { name: '1GB (30 Days)', regular: 280, pro: 220 },
    { name: '2GB (30 Days)', regular: 550, pro: 440 },
    { name: '5GB (30 Days)', regular: 1300, pro: 1100 },
    { name: '10GB (30 Days)', regular: 2500, pro: 2200 }
  ]
};

window.switchAuthMode = (mode) => {
  authMode = mode;
  document.getElementById('tabLogin').className = mode === 'login' ? 'auth-tab active' : 'auth-tab';
  document.getElementById('tabSignup').className = mode === 'signup' ? 'auth-tab active' : 'auth-tab';
  document.getElementById('signupFields').classList.toggle('hidden', mode === 'login');
  document.getElementById('authSubmitBtn').textContent = mode === 'login' ? 'Log In' : 'Create Free Account';
};

window.handleAuth = async () => {
    initSupabase();
  if (!supabase) return showToast('Server still loading — tap again in 2 seconds');

  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value.trim();
  if (!email || password.length < 6) return showToast('Enter valid email & 6+ char password');

  const btn = document.getElementById('authSubmitBtn');
  btn.textContent = 'Please wait...';

  if (authMode === 'signup') {
    const fullName = document.getElementById('authName').value.trim() || 'Pulse User';
    const phone = document.getElementById('authPhone').value.trim() || '08000000000';
    const pin = document.getElementById('authPin').value.trim();
    if (pin.length !== 4) {
      btn.textContent = 'Create Free Account';
      return showToast('Please create a 4-digit PIN');
    }

    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      btn.textContent = 'Create Free Account';
      return showToast(error.message);
    }

        if (data.user) {
      const refCode = 'PULSE-' + Math.floor(100 + Math.random() * 900);
      await new Promise(r => setTimeout(r, 800));
      const { error: upErr } = await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName,
        phone: phone,
        pin: pin,
        balance: 0,
        vault: 0,
        is_pro: false,
        referral_code: refCode
      }, { onConflict: 'id' });
      if (upErr) showToast('PIN Save Error: ' + upErr.message);
      else showToast('🎉 Account created!');
      await loadUserData(data.user);
        }
    
  } else {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      btn.textContent = 'Log In';
      return showToast(error.message);
    }
    await loadUserData(data.user);
  }
  btn.textContent = authMode === 'login' ? 'Log In' : 'Create Free Account';
};

async function loadUserData(user) {
  currentUser = user;
  let { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  
  if (!prof) {
    const refCode = 'PULSE-' + Math.floor(100 + Math.random() * 900);
    const { data: created, error } = await supabase.from('profiles').upsert({
      id: user.id,
      full_name: user.email.split('@')[0],
      phone: '08000000000',
      pin: '1234',
      balance: 0,
      vault: 0,
      is_pro: false,
      referral_code: refCode
    }).select().single();
    if (error) return showToast('DB Error: ' + error.message);
    prof = created;
  }
  profile = prof;
  

  const { data: txs } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(15);
  transactions = txs || [];

  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('hidden');
  renderUI();
}

window.logoutUser = async () => {
  await supabase.auth.signOut();
  currentUser = null;
  profile = null;
  document.getElementById('mainApp').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  showToast('Logged out safely');
};

function renderUI() {
  if (!profile) return;
  document.getElementById('userNameDisplay').textContent = profile.full_name;
  document.getElementById('userAvatar').textContent = profile.full_name.charAt(0).toUpperCase();
  document.getElementById('refCodeDisplay').textContent = profile.referral_code || 'PULSE-101';
  document.getElementById('rebuyPhoneText').textContent = profile.phone;

  document.getElementById('balanceDisplay').textContent = hideBalance
    ? '₦ ••••••'
    : '₦' + Number(profile.balance).toLocaleString('en-NG', { minimumFractionDigits: 2 });
  document.getElementById('vaultDisplay').textContent = Number(profile.vault).toLocaleString();

  const proBadge = document.getElementById('proBadge');
  const proBtn = document.getElementById('proActionBtn');
  const rebuyText = document.getElementById('rebuyPriceText');

  if (profile.is_pro) {
    proBadge.classList.remove('hidden');
    proBtn.textContent = 'Active ✓';
    proBtn.style.background = '#10b981';
    proBtn.style.color = '#fff';
    rebuyText.textContent = '₦530 (Pro Rate)';
  } else {
    proBadge.classList.add('hidden');
    proBtn.textContent = 'Upgrade';
    proBtn.style.background = '#fff';
    proBtn.style.color = '#090d16';
    rebuyText.textContent = '₦600';
  }

  const txList = document.getElementById('txList');
  if (transactions.length === 0) {
    txList.innerHTML = '<p style="font-size:12px;color:#64748b;text-align:center;padding:16px;">No transactions yet. Tap "+ Test Fund ₦2k" to start!</p>';
  } else {
    txList.innerHTML = transactions.map(tx => `
      <div class="glass-card" style="display:flex;justify-content:space-between;align-items:center;padding:14px;border-radius:16px;">
        <div>
          <p style="font-size:13px;font-weight:700;">${tx.title}</p>
          <p style="font-size:11px;color:#94a3b8;margin-top:2px;">${tx.sub || ''}</p>
        </div>
        <span style="font-size:13px;font-weight:700;color:${tx.type === 'credit' ? '#34d399' : '#fff'};">
          ${tx.type === 'credit' ? '+' : '-'}₦${Math.abs(tx.amount).toLocaleString()}
        </span>
      </div>
    `).join('');
  }
}

async function recordTransaction(updates, txTitle, txSub, txAmount, txType) {
  const { data: updatedProf, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', currentUser.id)
    .select()
    .single();
  if (error) return showToast('Database sync error');
  profile = updatedProf;

  const { data: newTx } = await supabase
    .from('transactions')
    .insert({ user_id: currentUser.id, title: txTitle, sub: txSub, amount: txAmount, type: txType })
    .select()
    .single();
  if (newTx) transactions.unshift(newTx);
  renderUI();
}

window.toggleBalance = () => {
  hideBalance = !hideBalance;
  document.getElementById('eyeIcon').textContent = hideBalance ? '🙈' : '👁️';
  renderUI();
};

function requestPin(summaryText, actionCallback) {
  pendingAction = actionCallback;
  document.getElementById('pinSummary').textContent = summaryText;
  document.getElementById('pinInput').value = '';
  document.getElementById('pinModal').classList.remove('hidden');
}

window.closePinModal = () => {
  pendingAction = null;
  document.getElementById('pinModal').classList.add('hidden');
};

window.verifyAndExecute = () => {
  const entered = document.getElementById('pinInput').value.trim();
  if (entered !== profile.pin) return showToast('❌ Incorrect 4-digit PIN!');
  const action = pendingAction;
  closePinModal();
  if (action) action();
};

window.toggleProStatus = () => {
  if (profile.is_pro) return showToast('Your PulsePro pass is already active!');
  if (Number(profile.balance) < 1000) return showToast('Insufficient balance for ₦1,000 Pro Pass');

  requestPin('Subscribe to PulsePro (₦1,000/mo)', async () => {
    await recordTransaction(
      { balance: Number(profile.balance) - 1000, is_pro: true },
      'PulsePro Monthly Pass',
      'Wholesale Unlocked',
      1000,
      'debit'
    );
    showToast('🎉 PulsePro Activated!');
  });
};

window.openDataModal = () => {
  document.getElementById('phoneInput').value = profile.phone || '';
  document.getElementById('dataModal').classList.remove('hidden');
  renderInitialPlans();
};

window.closeDataModal = () => document.getElementById('dataModal').classList.add('hidden');

window.selectNetwork = (net) => {
  selectedNetwork = net;
  selectedPlanIndex = 0;
  document.querySelectorAll('.net-btn').forEach(btn => {
    btn.style.borderColor = btn.dataset.net === net ? '#10b981' : 'rgba(255,255,255,0.12)';
    btn.style.color = btn.dataset.net === net ? '#34d399' : '#cbd5e1';
  });
  renderInitialPlans();
};

function renderInitialPlans() {
  const plans = dataCatalog[selectedNetwork];
  const container = document.getElementById('plansContainer');
  if (!container) return;
  container.innerHTML = plans.map((p, idx) => {
    const activePrice = profile?.is_pro ? p.pro : p.regular;
    const isSelected = idx === selectedPlanIndex;
    return `
      <button onclick="selectPlan(${idx})" style="padding:12px;border-radius:12px;border:1px solid ${isSelected ? '#10b981' : 'rgba(255,255,255,0.12)'};background:${isSelected ? 'rgba(16,185,129,0.15)' : '#090d16'};color:#fff;text-align:left;">
        <p style="font-size:12px;font-weight:700;">${p.name}</p>
        <p style="font-size:14px;font-weight:800;color:#34d399;margin-top:4px;">₦${activePrice}</p>
      </button>
    `;
  }).join('');
}

window.selectPlan = (idx) => {
  selectedPlanIndex = idx;
  renderInitialPlans();
};

async function executeVtuPurchase(network, planId, planName, phone, price, pin) {
  showToast('⏳ Processing ' + network + ' ' + planName + '...');
  const { data, error } = await supabase.functions.invoke('buy-data', {
    body: { network, planId, planName, phone, amount: price, pin }
  });

  if (error || !data?.success) {
    let msg = data?.error || error?.message || 'Transaction failed';
    try {
      if (error?.context) {
        const errBody = await error.context.json();
        if (errBody?.error) msg = errBody.error;
      }
    } catch (_) {}
    return showToast('❌ ' + msg);
  }

  profile.balance = data.newBalance;
  await loadUserData(currentUser);
  showToast('🎉 ' + network + ' ' + planName + ' sent to ' + phone + '!');
}

window.confirmDataPurchase = () => {
  const phone = document.getElementById('phoneInput').value.trim();
  if (phone.length < 10) return showToast('Enter a valid phone number');
  const plan = dataCatalog[selectedNetwork][selectedPlanIndex];
  const price = profile.is_pro ? plan.pro : plan.regular;
  if (Number(profile.balance) < price) return showToast('Insufficient balance');

  closeDataModal();
  requestPin(`Buy ${selectedNetwork} ${plan.name} (₦${price})`, async () => {
    const pin = document.getElementById('pinInput').value;
    const planId = `${selectedNetwork.toLowerCase()}-${plan.name.split(' ')[0].toLowerCase()}`;
    await executeVtuPurchase(selectedNetwork, planId, plan.name, phone, price, pin);
  });
};

window.quickRebuy = () => {
  const price = profile.is_pro ? 530 : 600;
  if (Number(profile.balance) < price) return showToast('Insufficient balance');
  requestPin(`1-Tap Rebuy: MTN 2GB (₦${price})`, async () => {
    const pin = document.getElementById('pinInput').value;
    await executeVtuPurchase('MTN', 'mtn-2gb', '2GB SME', profile.phone, price, pin);
  });
};


window.lockToVault = () => {
  if (Number(profile.balance) < 500) return showToast('Need at least ₦500 to lock in Vault');
  requestPin('Lock ₦500 into Data Vault', async () => {
    await recordTransaction(
      { balance: Number(profile.balance) - 500, vault: Number(profile.vault) + 500 },
      'Locked in Data Vault',
      'Protected Savings',
      500,
      'debit'
    );
    showToast('🔒 ₦500 locked in Data Vault!');
  });
};

window.openFundModal = () => {
  document.getElementById('fundAmountInput').value = '';
  document.getElementById('fundModal').classList.remove('hidden');
};

window.closeFundModal = () => {
  document.getElementById('fundModal').classList.add('hidden');
};

window.setFundAmount = (amt) => {
  document.getElementById('fundAmountInput').value = amt;
};

window.payWithPaystack = () => {
  const amount = Number(document.getElementById('fundAmountInput').value);
  if (!amount || amount < 100) return showToast('Enter at least ₦100');

  const launch = () => {
    closeFundModal();
    const handler = window.PaystackPop.setup({
      key: 'pk_live_4dcfa36bf89d427256d9ff9114087a612e5b7adb',
      email: currentUser.email,
      amount: amount * 100,
      currency: 'NGN',
      ref: 'PULSE_' + Date.now(),
      callback: function (response) {
        recordTransaction(
          { balance: Number(profile.balance) + amount },
          'Wallet Funded (Paystack)',
          'Ref: ' + response.reference,
          amount,
          'credit'
        );
        showToast('🎉 ₦' + amount.toLocaleString() + ' added to wallet!');
      },
      onClose: function () {
        showToast('Payment cancelled');
      }
    });
    handler.openIframe();
  };

  if (window.PaystackPop) return launch();
  showToast('Loading Paystack...');
  const s = document.createElement('script');
  s.src = ['https://', 'js.', 'paystack.', 'co/v1/inline.js'].join('');
  s.onload = launch;
  document.body.appendChild(s);
};


window.copyAcc = () => {
  navigator.clipboard?.writeText(profile?.referral_code || 'PULSE');
  showToast('Referral code copied!');
};

window.showToast = (msg) => {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 2800);
};
initSupabase();
supabase.auth.getSession().then(({ data: { session } }) => {
  if (session?.user) loadUserData(session.user);
});
// === PHASE 6: DYNAMIC PLANS (SME/CG/GIFTING/NIGHT) & FOUNDER ADMIN ===
let livePlans = [];
let selectedCategory = 'SME';
const FOUNDER_EMAILS = ['sayo8352@gmail.com', 'doomkolu@gmail.com'];

async function fetchLivePlans() {
  const { data, error } = await supabase
    .from('data_plans')
    .select('*')
    .eq('active', true)
    .order('regular_price', { ascending: true });
  if (error) {
    showToast('DB Plans Error: ' + error.message);
    return;
  }
  if (data && data.length) {
    livePlans = data;
    selectedPlanIndex = 0;
    renderDynamicPlans();
  }
}

window.selectCategory = (cat) => {
  selectedCategory = cat;
  selectedPlanIndex = 0;
  document.querySelectorAll('.cat-btn').forEach(b => {
    const active = b.dataset.cat === cat;
    b.style.borderColor = active ? '#10b981' : 'rgba(255,255,255,0.12)';
    b.style.color = active ? '#34d399' : '#cbd5e1';
  });
  renderDynamicPlans();
};

function renderDynamicPlans() {
  const box = document.getElementById('plansContainer');
  if (!box || !livePlans.length) return;
  const filtered = livePlans.filter(p => p.network === selectedNetwork && p.category === selectedCategory);
  if (!filtered.length) {
    box.innerHTML = `<p style="grid-column:span 2;text-align:center;font-size:12px;color:#94a3b8;padding:12px;">No ${selectedCategory} plans for ${selectedNetwork} yet</p>`;
    return;
  }
  if (selectedPlanIndex >= filtered.length) selectedPlanIndex = 0;
  box.innerHTML = filtered.map((p, idx) => {
    const price = profile?.is_pro ? p.pro_price : p.regular_price;
    const sel = idx === selectedPlanIndex;
    return `<button onclick="pickDynamicPlan(${idx})" style="padding:12px 10px;border-radius:14px;text-align:left;border:1px solid ${sel ? '#10b981' : 'rgba(255,255,255,0.1)'};background:${sel ? 'rgba(16,185,129,0.15)' : '#090d16'};color:#fff;">
      <div style="font-size:13px;font-weight:700;">${p.name}</div>
      <div style="font-size:10px;color:#94a3b8;">${p.validity}</div>
      <div style="font-size:13px;font-weight:800;color:#34d399;margin-top:4px;">₦${price}</div>
    </button>`;
  }).join('');
}

window.pickDynamicPlan = (idx) => {
  selectedPlanIndex = idx;
  renderDynamicPlans();
};

const origSelectNet = window.selectNetwork;
window.selectNetwork = (net) => {
  if (origSelectNet) origSelectNet(net);
  selectedPlanIndex = 0;
  renderDynamicPlans();
};

const origOpenData = window.openDataModal;
window.openDataModal = async () => {
  selectedPlanIndex = 0;
  if (origOpenData) origOpenData();
  if (!document.getElementById('catTabsRow')) {
    const netGrid = document.querySelector('#dataModal .net-grid');
    if (netGrid) {
      const row = document.createElement('div');
      row.id = 'catTabsRow';
      row.className = 'net-grid';
      row.style.marginTop = '-6px';
      row.innerHTML = ['SME', 'Corporate Gifting', 'Gifting', 'Night'].map(c =>
        `<button onclick="selectCategory('${c}')" class="cat-btn" data-cat="${c}" style="padding:8px 2px;border-radius:10px;font-size:10px;font-weight:700;border:1px solid ${c === selectedCategory ? '#10b981' : 'rgba(255,255,255,0.12)'};background:rgba(255,255,255,0.05);color:${c === selectedCategory ? '#34d399' : '#cbd5e1'};">${c === 'Corporate Gifting' ? 'Corp. Gift' : c}</button>`
      ).join('');
      netGrid.after(row);
    }
  }
  await fetchLivePlans();
};

window.confirmDataPurchase = async () => {
  const phone = document.getElementById('phoneInput').value.trim();
  if (phone.length < 10) return showToast('Enter a valid phone number');
  if (!livePlans.length) await fetchLivePlans();
  const filtered = livePlans.filter(p => p.network === selectedNetwork && p.category === selectedCategory);
  const plan = filtered[selectedPlanIndex] || filtered[0];
  if (!plan) return showToast('No active plan found for ' + selectedNetwork);
  const price = Number(profile.is_pro ? plan.pro_price : plan.regular_price);
  if (Number(profile.balance) < price) return showToast('Insufficient balance');

  closeDataModal();
  requestPin(`Buy ${plan.network} ${plan.name} (₦${price})`, async () => {
    const pin = document.getElementById('pinInput').value;
    await executeVtuPurchase(plan.network, plan.id, plan.name, phone, price, pin);
  });
};

window.openAdminModal = async () => {
  let modal = document.getElementById('adminModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'adminModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:flex-end;justify-content:center;z-index:55;';
    modal.innerHTML = `<div class="modal-box" style="max-height:88vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="font-size:16px;font-weight:700;color:#34d399;">Founder Admin Panel</h3>
        <button onclick="document.getElementById('adminModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;text-align:center;">
        <div style="background:#090d16;padding:10px;border-radius:14px;"><p style="font-size:10px;color:#94a3b8;">MEMBERS</p><p id="admUsers" style="font-size:16px;font-weight:800;">0</p></div>
        <div style="background:#090d16;padding:10px;border-radius:14px;"><p style="font-size:10px;color:#94a3b8;">WALLETS</p><p id="admWallets" style="font-size:13px;font-weight:800;color:#34d399;">₦0</p></div>
        <div style="background:#090d16;padding:10px;border-radius:14px;"><p style="font-size:10px;color:#94a3b8;">REVENUE</p><p id="admRev" style="font-size:13px;font-weight:800;color:#60a5fa;">₦0</p></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
        <input id="npNet" placeholder="Network (MTN)" style="margin:0;padding:9px;font-size:12px;" />
        <input id="npCat" placeholder="Category (SME)" style="margin:0;padding:9px;font-size:12px;" />
        <input id="npName" placeholder="Plan (10GB SME)" style="margin:0;padding:9px;font-size:12px;" />
        <input id="npVal" placeholder="Validity (30 Days)" style="margin:0;padding:9px;font-size:12px;" />
        <input id="npCode" placeholder="CK Code (10000.01)" style="margin:0;padding:9px;font-size:12px;" />
        <input id="npReg" type="number" placeholder="Regular ₦" style="margin:0;padding:9px;font-size:12px;" />
        <input id="npPro" type="number" placeholder="Pro ₦" style="margin:0;padding:9px;font-size:12px;grid-column:span 2;" />
      </div>
      <button onclick="addNewPlanAdmin()" class="pro-gradient" style="width:100%;padding:10px;margin-bottom:14px;">+ Add Live Data Plan</button>
      <div id="admPlansList" style="display:flex;flex-direction:column;gap:8px;"></div>
    </div>`;
    document.body.appendChild(modal);
  }
  modal.classList.remove('hidden');

  const [{ data: users }, { data: txs }, { data: plans }] = await Promise.all([
    supabase.from('profiles').select('balance'),
    supabase.from('transactions').select('amount,type'),
    supabase.from('data_plans').select('*').order('network')
  ]);
  document.getElementById('admUsers').textContent = (users || []).length;
  const totalBal = (users || []).reduce((s, u) => s + Number(u.balance || 0), 0);
  const totalVol = (txs || []).filter(t => t.type === 'debit').reduce((s, t) => s + Number(t.amount || 0), 0);
  document.getElementById('admWallets').textContent = '₦' + totalBal.toLocaleString();
  document.getElementById('admRev').textContent = '₦' + totalVol.toLocaleString();

  document.getElementById('admPlansList').innerHTML = (plans || []).map(p => `
    <div style="background:#090d16;padding:10px;border-radius:12px;">
      <div style="font-size:11px;margin-bottom:6px;"><b>${p.network} ${p.name}</b> <span style="color:#94a3b8;">(${p.category} • ${p.vendor_code})</span></div>
      <div style="display:flex;align-items:center;gap:4px;">
        <input id="val_${p.id}" type="text" value="${p.validity || '30 Days'}" placeholder="Days" style="flex:1;min-width:65px;margin:0;padding:6px;font-size:11px;" />
        <input id="reg_${p.id}" type="number" value="${p.regular_price}" placeholder="Reg" style="width:54px;margin:0;padding:6px;font-size:11px;" />
        <input id="pro_${p.id}" type="number" value="${p.pro_price}" placeholder="Pro" style="width:54px;margin:0;padding:6px;font-size:11px;" />
        <button onclick="savePlanPrice('${p.id}')" style="padding:6px 8px;border-radius:8px;background:#10b981;border:none;color:#fff;font-size:11px;font-weight:700;">Save</button>
      </div>
    </div>`).join('');
};

window.savePlanPrice = async (id) => {
  const validity = document.getElementById('val_' + id).value.trim() || '30 Days';
  const reg = Number(document.getElementById('reg_' + id).value);
  const pro = Number(document.getElementById('pro_' + id).value);
  const { error } = await supabase.from('data_plans').update({ validity, regular_price: reg, pro_price: pro }).eq('id', id);
  if (error) return showToast('❌ ' + error.message);
  showToast('✅ Price & days updated!');
  fetchLivePlans();
};

window.addNewPlanAdmin = async () => {
  const network = document.getElementById('npNet').value.trim();
  const category = document.getElementById('npCat').value.trim() || 'SME';
  const name = document.getElementById('npName').value.trim();
  const validity = document.getElementById('npVal').value.trim() || '30 Days';
  const vendor_code = document.getElementById('npCode').value.trim();
  const regular_price = Number(document.getElementById('npReg').value);
  const pro_price = Number(document.getElementById('npPro').value);
  if (!network || !name || !vendor_code || !regular_price) return showToast('Fill all plan fields');
  const { error } = await supabase.from('data_plans').insert({ network, category, name, validity, vendor_code, regular_price, pro_price: pro_price || regular_price });
  if (error) return showToast('❌ ' + error.message);
  showToast('🎉 New plan added!');
  openAdminModal();
};



async function initFounderAndPlans() {
  await fetchLivePlans();
  const { data } = await supabase.auth.getUser();
  const email = (data?.user?.email || '').toLowerCase();
  if (FOUNDER_EMAILS.includes(email) && !document.getElementById('adminNavBtn')) {
    const nav = document.querySelector('#mainApp nav');
    if (nav) {
      const btn = document.createElement('button');
      btn.id = 'adminNavBtn';
      btn.style.color = '#34d399';
      btn.innerHTML = '<span>🛡️</span><span>Admin</span>';
      btn.onclick = window.openAdminModal;
      nav.appendChild(btn);
    }
  }
}

supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
    setTimeout(initFounderAndPlans, 600);
  }
});

// === UPGRADED READABLE TOAST (6.5s + LARGER MULTI-LINE) ===
let toastTimer;
window.showToast = (msg) => {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);background:#1e293b;border:1.5px solid #10b981;color:#fff;padding:14px 20px;border-radius:18px;font-size:14px;font-weight:600;line-height:1.4;max-width:90vw;width:max-content;white-space:normal;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,0.6);z-index:99;';
  t.classList.remove('hidden');
  t.onclick = () => t.classList.add('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 6500);
};
// === PHASE 8: AIRTIME & SPLIT DATA MODULES ===
let airtimeNet = 'MTN';

window.openAirtimeModal = () => {
  let modal = document.getElementById('airtimeModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'airtimeModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:flex-end;justify-content:center;z-index:55;';
    modal.innerHTML = `<div class="modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="font-size:16px;font-weight:700;">Buy Airtime (2% Off Pro)</h3>
        <button onclick="document.getElementById('airtimeModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
      </div>
      <div class="net-grid">
        ${['MTN', 'Airtel', 'Glo', '9mobile'].map(n =>
          `<button onclick="pickAirNet('${n}')" class="air-net-btn net-btn" data-net="${n}" style="${n === 'MTN' ? 'border-color:#10b981;color:#34d399;' : ''}">${n}</button>`
        ).join('')}
      </div>
      <input id="airPhoneInput" type="tel" placeholder="Phone Number (e.g. 08123456789)" />
      <div class="net-grid" style="margin-top:-4px;">
        ${[100, 200, 500, 1000].map(a =>
          `<button onclick="document.getElementById('airAmountInput').value=${a}" class="net-btn">₦${a}</button>`
        ).join('')}
      </div>
      <input id="airAmountInput" type="number" inputmode="numeric" placeholder="Enter Amount (Min ₦50)" />
      <button onclick="confirmAirtimePurchase()" class="pro-gradient" style="width:100%;padding:14px;">Buy Airtime</button>
    </div>`;
    document.body.appendChild(modal);
  }
  document.getElementById('airPhoneInput').value = profile?.phone || '';
  document.getElementById('airAmountInput').value = '';
  modal.classList.remove('hidden');
};

window.pickAirNet = (net) => {
  airtimeNet = net;
  document.querySelectorAll('.air-net-btn').forEach(b => {
    const active = b.dataset.net === net;
    b.style.borderColor = active ? '#10b981' : 'rgba(255,255,255,0.12)';
    b.style.color = active ? '#34d399' : '#cbd5e1';
  });
};

window.confirmAirtimePurchase = () => {
  const phone = document.getElementById('airPhoneInput').value.trim();
  const amount = Number(document.getElementById('airAmountInput').value);
  if (phone.length < 10) return showToast('Enter a valid phone number');
  if (!amount || amount < 50) return showToast('Minimum airtime is ₦50');
  const charge = profile?.is_pro ? Math.ceil(amount * 0.98) : amount;
  if (Number(profile.balance) < charge) return showToast('Insufficient wallet balance');

  document.getElementById('airtimeModal').classList.add('hidden');
  requestPin(`Buy ${airtimeNet} ₦${amount} Airtime (Pay ₦${charge})`, async () => {
    const pin = document.getElementById('pinInput').value;
    showToast('⏳ Sending ' + airtimeNet + ' ₦' + amount + ' airtime...');
    const { data, error } = await supabase.functions.invoke('buy-airtime', {
      body: { network: airtimeNet, phone, amount, pin }
    });
    if (error || !data?.success) {
      let msg = data?.error || error?.message || 'Airtime failed';
      try { if (error?.context) { const b = await error.context.json(); if (b?.error) msg = b.error; } } catch (_) {}
      return showToast('❌ ' + msg);
    }
    profile.balance = data.newBalance;
    await loadUserData(currentUser);
    showToast('🎉 ₦' + amount + ' ' + airtimeNet + ' airtime sent to ' + phone + '!');
  });
};

// --- SPLIT DATA (SEND TO MULTIPLE FRIENDS AT ONCE) ---
window.openSplitDataModal = async () => {
  if (!livePlans.length) await fetchLivePlans();
  let modal = document.getElementById('splitModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'splitModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:flex-end;justify-content:center;z-index:55;';
    modal.innerHTML = `<div class="modal-box" style="max-height:88vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="font-size:16px;font-weight:700;">👥 Split Data (Group Send)</h3>
        <button onclick="document.getElementById('splitModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
      </div>
      <p style="font-size:11px;color:#94a3b8;margin-bottom:10px;">Send the same bundle to 2–3 friends in 1 tap!</p>
      <select id="splitPlanSelect" style="width:100%;background:#090d16;border:1px solid rgba(255,255,255,0.15);color:#fff;padding:12px;border-radius:12px;margin-bottom:10px;font-size:13px;"></select>
      <input id="splitPhone1" type="tel" placeholder="Friend 1 Phone (Required)" style="margin:4px 0 8px;" />
      <input id="splitPhone2" type="tel" placeholder="Friend 2 Phone (Required)" style="margin:4px 0 8px;" />
      <input id="splitPhone3" type="tel" placeholder="Friend 3 Phone (Optional)" style="margin:4px 0 12px;" />
      <button onclick="confirmSplitData()" class="pro-gradient" style="width:100%;padding:14px;">Pay &amp; Split Data</button>
    </div>`;
    document.body.appendChild(modal);
  }
  const sel = document.getElementById('splitPlanSelect');
  sel.innerHTML = (livePlans || []).map(p => {
    const pr = profile?.is_pro ? p.pro_price : p.regular_price;
    return `<option value="${p.id}">${p.network} ${p.name} (${p.category}) — ₦${pr} each</option>`;
  }).join('');
  modal.classList.remove('hidden');
};

window.confirmSplitData = () => {
  const planId = document.getElementById('splitPlanSelect').value;
  const plan = livePlans.find(p => p.id === planId);
  if (!plan) return showToast('Select a data plan');
  const phones = ['splitPhone1', 'splitPhone2', 'splitPhone3']
    .map(id => document.getElementById(id).value.trim())
    .filter(p => p.length >= 10);
  if (phones.length < 2) return showToast('Enter at least 2 valid phone numbers');

  const unitPrice = Number(profile?.is_pro ? plan.pro_price : plan.regular_price);
  const totalCost = unitPrice * phones.length;
  if (Number(profile.balance) < totalCost) return showToast(`Need ₦${totalCost} for ${phones.length} recipients`);

  document.getElementById('splitModal').classList.add('hidden');
  requestPin(`Split ${plan.network} ${plan.name} x${phones.length} (₦${totalCost})`, async () => {
    const pin = document.getElementById('pinInput').value;
    let sent = 0;
    for (const ph of phones) {
      showToast(`⏳ Sending (${sent + 1}/${phones.length}) to ${ph}...`);
      const { data, error } = await supabase.functions.invoke('buy-data', {
        body: { network: plan.network, planId: plan.id, planName: plan.name, phone: ph, amount: unitPrice, pin }
      });
      if (error || !data?.success) {
        let msg = data?.error || error?.message || 'Stopped';
        try { if (error?.context) { const b = await error.context.json(); if (b?.error) msg = b.error; } } catch (_) {}
        return showToast(`❌ Sent ${sent}/${phones.length}: ${msg}`);
      }
      sent++;
      profile.balance = data.newBalance;
    }
    await loadUserData(currentUser);
    showToast(`🎉 Split complete! ${plan.name} sent to all ${sent} numbers!`);
  });
};

// Wire home grid Airtime & Split Data buttons automatically
setTimeout(() => {
  document.querySelectorAll('#mainApp .srv-card').forEach(btn => {
    const txt = btn.textContent || '';
    if (txt.includes('Airtime')) btn.onclick = window.openAirtimeModal;
    if (txt.includes('Split Data')) btn.onclick = window.openSplitDataModal;
  });
}, 800);
// === POLISH EMPTY TRANSACTION TEXT FOR LAUNCH ===
setInterval(() => {
  const txList = document.getElementById('txList');
  if (txList && txList.textContent.includes('Test Fund')) {
    txList.innerHTML = '<p style="text-align:center;color:#94a3b8;font-size:12px;padding:18px;">No transactions yet. Tap "+ Add Money" to get started!</p>';
  }
}, 1000);
// === DYNAMIC 1-TAP REBUY (SYNCED WITH LIVE DATA_PLANS) ===
function syncQuickRebuyCard() {
  const rebuyPlan = (livePlans || []).find(
    p => p.network === 'MTN' && p.name.toLowerCase().includes('2gb')
  );
  const priceEl = document.getElementById('rebuyPriceText');
  if (priceEl) {
    const livePrice = rebuyPlan
      ? (profile?.is_pro ? rebuyPlan.pro_price : rebuyPlan.regular_price)
      : (profile?.is_pro ? 840 : 900);
    priceEl.textContent = '₦' + livePrice;
  }
}

setInterval(syncQuickRebuyCard, 1500);

window.quickRebuy = async () => {
  if (!livePlans.length) await fetchLivePlans();
  const rebuyPlan = (livePlans || []).find(
    p => p.network === 'MTN' && p.name.toLowerCase().includes('2gb')
  );
  const price = rebuyPlan
    ? Number(profile?.is_pro ? rebuyPlan.pro_price : rebuyPlan.regular_price)
    : (profile?.is_pro ? 840 : 900);
  const planId = rebuyPlan ? rebuyPlan.id : 'mtn-2gb';
  const planName = rebuyPlan ? rebuyPlan.name : '2GB SME';

  if (Number(profile.balance) < price) return showToast('Insufficient balance');
  requestPin(`1-Tap Rebuy: MTN ${planName} (₦${price})`, async () => {
    const pin = document.getElementById('pinInput').value;
    await executeVtuPurchase('MTN', planId, planName, profile.phone, price, pin);
  });
};
// === PHASE 9: DEDICATED VIRTUAL ACCOUNT (DVA) WALLET CARD UI ===
window.openDvaModal = () => {
  showToast('🏦 Permanent accounts coming soon! Please bear with us & use + Add Money.');
  const addBtn = Array.from(document.querySelectorAll('#mainApp button')).find(b => b.textContent.includes('Add Money'));
  if (addBtn) addBtn.click();
};

window.copyDvaNumber = () => {
  if (!profile?.dva_account_number) return;
  navigator.clipboard.writeText(profile.dva_account_number);
  showToast('📋 Account copied: ' + profile.dva_account_number + ' (' + profile.dva_bank + ')');
};

function renderDvaBanner() {
  const card = document.querySelector('#mainApp .glass-card');
  if (!card || !profile) return;
  let box = document.getElementById('dvaCardBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'dvaCardBox';
    box.style.cssText = 'margin-top:12px;padding:10px 12px;border-radius:12px;background:#090d16;border:1px solid rgba(16,185,129,0.25);display:flex;justify-content:space-between;align-items:center;gap:10px;';
    card.appendChild(box);
  }
  if (profile.dva_account_number) {
    box.innerHTML = `<div>
      <p style="font-size:10px;color:#94a3b8;">${profile.dva_bank} • AUTO-FUND ACCOUNT</p>
      <p style="font-size:14px;font-weight:800;font-family:monospace;color:#34d399;margin-top:2px;">${profile.dva_account_number}</p>
    </div>
    <button onclick="copyDvaNumber()" style="padding:7px 12px;border-radius:9px;background:rgba(16,185,129,0.2);border:1px solid #10b981;color:#34d399;font-size:11px;font-weight:700;white-space:nowrap;flex-shrink:0;">Copy</button>`;
  } else {
    box.innerHTML = `<div>
      <p style="font-size:11px;font-weight:700;">🏦 Permanent Account <span style="font-size:9px;padding:2px 6px;border-radius:6px;background:rgba(245,158,11,0.18);color:#fbbf24;margin-left:4px;">COMING SOON</span></p>
      <p style="font-size:10px;color:#94a3b8;margin-top:2px;">Please bear with us — tap Fund Now to deposit</p>
    </div>
    <button onclick="openDvaModal()" style="padding:7px 11px;border-radius:9px;background:rgba(16,185,129,0.2);border:1px solid #10b981;color:#34d399;font-size:11px;font-weight:700;white-space:nowrap;flex-shrink:0;">Fund Now</button>`;
  }
}
setInterval(renderDvaBanner, 1500);
// === PHASE 10A: CLEAN BOTTOM NAV + FLEXIBLE DATA VAULT ===
function upgradeNavAndVault() {
  // 1. Hide Exit and PulsePro from bottom navigation bar
  document.querySelectorAll('#mainApp button, #mainApp div, #mainApp a').forEach(el => {
    const txt = (el.textContent || '').trim();
        if (txt.length < 18 && (txt.includes('Exit') || txt.includes('PulsePro'))) {
      const rect = el.getBoundingClientRect();
      if (rect.top > window.innerHeight - 120 && rect.height > 0 && rect.width < 140) {
        el.style.display = 'none';
      }
        }
    
    // 2. Attach flexible Data Vault modal strictly to the Data Vault button
    if (el.children.length <= 2 && txt.includes('Data Vault') && txt.length < 22 && !el.dataset.vaultUpgraded) {
      el.dataset.vaultUpgraded = '1';
      el.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.openVaultModal();
      };
    }
  });
}
setInterval(upgradeNavAndVault, 1000);

window.openVaultModal = () => {
  let modal = document.getElementById('customVaultModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'customVaultModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:flex-end;justify-content:center;z-index:60;';
    modal.innerHTML = `<div class="modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="font-size:16px;font-weight:700;">🔒 Smart Data Vault</h3>
        <button onclick="document.getElementById('customVaultModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
      </div>
      <div style="background:#090d16;border:1px solid rgba(16,185,129,0.25);border-radius:12px;padding:12px;margin-bottom:12px;display:flex;justify-content:space-between;">
        <div>
          <p style="font-size:10px;color:#94a3b8;">VAULT BALANCE</p>
          <p id="vaultModalBal" style="font-size:18px;font-weight:800;color:#34d399;">₦0</p>
        </div>
        <div style="text-align:right;">
          <p style="font-size:10px;color:#94a3b8;">MAIN WALLET</p>
          <p id="vaultMainBal" style="font-size:14px;font-weight:700;color:#fff;">₦0</p>
        </div>
      </div>
      <p style="font-size:11px;color:#94a3b8;margin-bottom:6px;">Enter any amount to lock or withdraw (min ₦50):</p>
      <input id="vaultCustomAmt" type="number" placeholder="Enter amount (e.g. 200, 1000)" />
      <div style="display:flex;gap:8px;margin-bottom:12px;">
        <button type="button" onclick="document.getElementById('vaultCustomAmt').value=200" style="flex:1;padding:6px;border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:#cbd5e1;font-size:11px;">₦200</button>
        <button type="button" onclick="document.getElementById('vaultCustomAmt').value=500" style="flex:1;padding:6px;border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:#cbd5e1;font-size:11px;">₦500</button>
        <button type="button" onclick="document.getElementById('vaultCustomAmt').value=1000" style="flex:1;padding:6px;border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:#cbd5e1;font-size:11px;">₦1,000</button>
        <button type="button" onclick="document.getElementById('vaultCustomAmt').value=2000" style="flex:1;padding:6px;border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:#cbd5e1;font-size:11px;">₦2,000</button>
      </div>
      <div style="display:flex;gap:10px;">
        <button onclick="processCustomVault('save')" class="pro-gradient" style="flex:1;padding:13px;font-weight:700;">Lock in Vault</button>
        <button onclick="processCustomVault('withdraw')" style="flex:1;padding:13px;border-radius:12px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#fff;font-weight:700;">Withdraw</button>
      </div>
    </div>`;
    document.body.appendChild(modal);
  }
  document.getElementById('vaultModalBal').textContent = '₦' + Number(profile?.vault || 0).toLocaleString();
  document.getElementById('vaultMainBal').textContent = '₦' + Number(profile?.balance || 0).toLocaleString();
  document.getElementById('vaultCustomAmt').value = '';
  modal.classList.remove('hidden');
};

window.processCustomVault = async (action) => {
  const amt = Number(document.getElementById('vaultCustomAmt').value);
  if (!amt || amt < 50) return showToast('Minimum vault amount is ₦50');
  const curBal = Number(profile?.balance || 0);
  const curVault = Number(profile?.vault || 0);

  if (action === 'save') {
    if (curBal < amt) return showToast('Insufficient main wallet balance');
    const newBal = curBal - amt;
    const newVault = curVault + amt;
    const { error } = await supabase.from('profiles').update({ balance: newBal, vault: newVault }).eq('id', profile.id);
    if (error) return showToast('❌ ' + error.message);
    profile.balance = newBal;
    profile.vault = newVault;
    await supabase.from('transactions').insert({ user_id: profile.id, title: 'Data Vault Lock', sub: 'Saved to Vault', amount: amt, type: 'debit' });
    showToast('🔒 Locked ₦' + amt.toLocaleString() + ' in Data Vault!');
  } else {
    if (curVault < amt) return showToast('Insufficient vault balance');
    const newBal = curBal + amt;
    const newVault = curVault - amt;
    const { error } = await supabase.from('profiles').update({ balance: newBal, vault: newVault }).eq('id', profile.id);
    if (error) return showToast('❌ ' + error.message);
    profile.balance = newBal;
    profile.vault = newVault;
    await supabase.from('transactions').insert({ user_id: profile.id, title: 'Data Vault Unlock', sub: 'Moved to Main Wallet', amount: amt, type: 'credit' });
    showToast('🔓 Moved ₦' + amt.toLocaleString() + ' to Main Wallet!');
  }
  document.getElementById('customVaultModal').classList.add('hidden');
  if (typeof renderUI === 'function') renderUI();
};
  // === PHASE 10B: STRICT ADMIN WHITELIST + SMART PULSEPRO CARD ===
const ALLOWED_ADMINS = ['sayo8352@gmail.com', 'doomkolu@gmail.com'];
let cachedAuthEmail = '';

supabase.auth.onAuthStateChange((_event, session) => {
  cachedAuthEmail = (session?.user?.email || '').toLowerCase().trim();
});

async function enforceAdminAndProCard() {
  if (!profile) return;
  if (!cachedAuthEmail) {
    const { data } = await supabase.auth.getUser();
    cachedAuthEmail = (data?.user?.email || '').toLowerCase().trim();
  }
  const isAllowedAdmin = ALLOWED_ADMINS.includes(cachedAuthEmail);

  // 1. Show Admin tab ONLY for sayo8352@gmail.com & doomkolu@gmail.com
  document.querySelectorAll('#mainApp button, #mainApp div, #mainApp a').forEach(el => {
    const txt = (el.textContent || '').trim();
    if (txt.length < 18 && txt.includes('Admin')) {
      const parentRect = el.parentElement?.getBoundingClientRect();
      if (parentRect && parentRect.top > window.innerHeight - 130) {
        if (isAllowedAdmin) {
          el.classList.remove('hidden');
          el.style.display = 'flex';
        } else {
          el.classList.add('hidden');
          el.style.display = 'none';
        }
      }
    }
  });

  // 2. Upgrade PulsePro Pass banner when user is subscribed
  const proCard = document.querySelector('.pro-gradient');
  if (proCard && profile.is_pro) {
    const exp = profile.pro_expires_at ? new Date(profile.pro_expires_at) : new Date(Date.now() + 30 * 86400000);
    const daysLeft = Math.max(1, Math.ceil((exp - Date.now()) / 86400000));
    const savedTotal = Number(profile.pro_saved || 0);

    proCard.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
      <div>
        <p style="font-size:10px;font-weight:800;letter-spacing:0.6px;color:#a7f3d0;">👑 PULSEPRO ACTIVE • ${daysLeft} DAYS LEFT</p>
        <h4 style="font-size:15px;font-weight:800;color:#fff;margin-top:2px;">Saved ₦${savedTotal.toLocaleString()} on Data</h4>
        <p style="font-size:11px;color:#d1fae5;margin-top:2px;">Wholesale rates unlocked across all networks</p>
      </div>
      <button onclick="openProStatusModal(${daysLeft}, ${savedTotal})" style="padding:8px 12px;border-radius:10px;background:#fff;color:#065f46;font-size:11px;font-weight:800;border:none;white-space:nowrap;">Details</button>
    </div>`;
  }
}
setInterval(enforceAdminAndProCard, 1000);

window.openProStatusModal = (daysLeft, savedTotal) => {
  let modal = document.getElementById('proStatusModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'proStatusModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:flex-end;justify-content:center;z-index:65;';
    modal.innerHTML = `<div class="modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="font-size:16px;font-weight:700;">👑 Your PulsePro Membership</h3>
        <button onclick="document.getElementById('proStatusModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
      </div>
      <div style="background:#090d16;border:1px solid rgba(16,185,129,0.3);border-radius:12px;padding:14px;margin-bottom:12px;">
        <p style="font-size:12px;color:#34d399;font-weight:700;">✅ Subscribed & Active</p>
        <p id="proModalDays" style="font-size:20px;font-weight:800;color:#fff;margin-top:4px;"></p>
        <p id="proModalSaved" style="font-size:12px;color:#94a3b8;margin-top:4px;"></p>
      </div>
      <button onclick="document.getElementById('proStatusModal').classList.add('hidden')" class="pro-gradient" style="width:100%;padding:13px;font-weight:700;">Keep Saving</button>
    </div>`;
    document.body.appendChild(modal);
  }
  document.getElementById('proModalDays').textContent = daysLeft + ' Days Remaining';
  document.getElementById('proModalSaved').textContent = 'Total saved from regular prices: ₦' + savedTotal.toLocaleString();
  modal.classList.remove('hidden');
};
// === PHASE 10C: LIVE REFERRAL DASHBOARD & AUTO-FILL INVITE SYSTEM ===
(function captureReferralCode() {
  const params = new URLSearchParams(window.location.search);
  const urlRef = (params.get('ref') || '').trim().toUpperCase();
  if (urlRef) localStorage.setItem('pulsepay_ref', urlRef);

  setInterval(() => {
    const saved = localStorage.getItem('pulsepay_ref');
    if (!saved) return;
    document.querySelectorAll('input').forEach(inp => {
      const ph = (inp.placeholder || '').toLowerCase();
      if ((ph.includes('ref') || ph.includes('invite')) && !inp.value) {
        inp.value = saved;
      }
    });
  }, 800);
})();

// Attach saved referral code to new user profile automatically
async function syncReferredBy() {
  if (!profile || profile.referred_by) return;
  let pendingRef = (localStorage.getItem('pulsepay_ref') || '').trim().toUpperCase();
  if (!pendingRef) {
    document.querySelectorAll('input').forEach(inp => {
      const ph = (inp.placeholder || '').toLowerCase();
      if ((ph.includes('ref') || ph.includes('invite')) && inp.value.trim()) {
        pendingRef = inp.value.trim().toUpperCase();
      }
    });
  }
  if (pendingRef && pendingRef !== (profile.referral_code || '').toUpperCase()) {
    const { error } = await supabase.from('profiles').update({ referred_by: pendingRef }).eq('id', profile.id);
    if (!error) {
      profile.referred_by = pendingRef;
      localStorage.removeItem('pulsepay_ref');
    }
  }
}
setInterval(syncReferredBy, 2000);

window.openSmartShareModal = () => {
  const code = profile?.referral_code || ('PULSE-' + (profile?.id || '').slice(0, 4).toUpperCase());
  const inviteUrl = `${window.location.origin}/?ref=${encodeURIComponent(code)}`;
  const waMsg = `⚡ Stop overpaying for data! I buy cheap 1GB MTN, Airtel & Glo bundles on PulsePay.\n\nJoin with my link & unlock wholesale PulsePro rates:\n${inviteUrl}\n\nReferral Code: ${code}`;

  let modal = document.getElementById('smartShareModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'smartShareModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:flex-end;justify-content:center;z-index:70;';
    modal.innerHTML = `<div class="modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="font-size:16px;font-weight:700;">🎁 Invite Friends & Earn</h3>
        <button onclick="document.getElementById('smartShareModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
      </div>
      <div style="background:#090d16;border:1px solid rgba(16,185,129,0.28);border-radius:12px;padding:12px;margin-bottom:12px;">
        <p style="font-size:11px;color:#34d399;font-weight:700;">🔥 Double Campus Reward</p>
        <p style="font-size:11px;color:#cbd5e1;margin-top:4px;">• Invite <b>3 friends</b> who fund ₦500+ → Unlock <b>7 Days Free PulsePro</b></p>
        <p style="font-size:11px;color:#cbd5e1;margin-top:2px;">• Earn <b>₦200 Cash</b> every time a friend activates PulsePro!</p>
      </div>
      <p style="font-size:10px;color:#94a3b8;margin-bottom:4px;">YOUR AUTO-FILL INVITE LINK</p>
      <input id="shareInviteLinkInput" readonly style="font-size:11px;color:#34d399;font-family:monospace;" />
      <div style="display:flex;gap:10px;margin-top:6px;">
        <button id="copyInviteLinkBtn" style="flex:1;padding:13px;border-radius:12px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#fff;font-weight:700;">📋 Copy Link</button>
        <a id="waShareLinkBtn" target="_blank" rel="noopener" class="pro-gradient" style="flex:1;padding:13px;border-radius:12px;text-align:center;text-decoration:none;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;">💬 WhatsApp</a>
      </div>
    </div>`;
    document.body.appendChild(modal);
  }
  document.getElementById('shareInviteLinkInput').value = inviteUrl;
  document.getElementById('copyInviteLinkBtn').onclick = () => {
    navigator.clipboard.writeText(inviteUrl);
    showToast('📋 Auto-fill invite link copied!');
  };
  document.getElementById('waShareLinkBtn').href = `https://wa.me{encodeURIComponent(waMsg)}`;
  modal.classList.remove('hidden');
};

// Render live referral dashboard inside Earn tab
let lastRefRender = 0;
async function renderReferralDashboard() {
  if (!profile || Date.now() - lastRefRender < 4000) return;
  const earnSection = Array.from(document.querySelectorAll('#mainApp > div, #mainApp section')).find(el =>
    !el.classList.contains('hidden') && el.offsetParent !== null && (el.textContent || '').includes('Referral')
  );
  if (!earnSection) return;
  lastRefRender = Date.now();

  const code = (profile.referral_code || '').toUpperCase();
  const { data: invitees } = await supabase
    .from('profiles')
    .select('full_name, referral_qualified, is_pro')
    .ilike('referred_by', code)
    .limit(20);

  const list = invitees || [];
  const qualifiedCount = Number(profile.referral_count || list.filter(u => u.referral_qualified).length);
  const progressMod = qualifiedCount % 3;
  const needed = 3 - progressMod;
  const pct = Math.round((progressMod / 3) * 100);
  const cashEarned = Number(profile.referral_earnings || 0);

  let board = document.getElementById('liveReferralBoard');
  if (!board) {
    board = document.createElement('div');
    board.id = 'liveReferralBoard';
    board.style.cssText = 'margin-top:12px;padding:14px;border-radius:14px;background:#090d16;border:1px solid rgba(16,185,129,0.25);';
    earnSection.appendChild(board);
  }

  const rowsHtml = list.length
    ? list.map(u => {
        const name = (u.full_name || 'Student').split(' ')[0];
        const badge = u.is_pro
          ? '<span style="color:#fbbf24;font-weight:700;">👑 Pro (+₦200)</span>'
          : u.referral_qualified
            ? '<span style="color:#34d399;font-weight:700;">✅ Qualified</span>'
            : '<span style="color:#94a3b8;">⏳ Needs ₦500 deposit</span>';
        return `<div style="display:flex;justify-content:space-between;font-size:11px;padding:6px 0;border-top:1px solid rgba(255,255,255,0.06);">
          <span style="color:#e2e8f0;">👤 ${name}</span>${badge}
        </div>`;
      }).join('')
    : '<p style="font-size:11px;color:#64748b;margin-top:6px;">No friends invited yet. Share your link to start earning!</p>';

  board.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <div>
        <p style="font-size:10px;color:#94a3b8;font-weight:700;">NEXT FREE PULSEPRO REWARD</p>
        <p style="font-size:14px;font-weight:800;color:#fff;">${progressMod} / 3 Qualified Friends</p>
      </div>
      <div style="text-align:right;">
        <p style="font-size:10px;color:#94a3b8;font-weight:700;">PRO COMMISSIONS</p>
        <p style="font-size:14px;font-weight:800;color:#34d399;">₦${cashEarned.toLocaleString()}</p>
      </div>
    </div>
    <div style="width:100%;height:7px;background:rgba(255,255,255,0.08);border-radius:99px;overflow:hidden;margin-bottom:6px;">
      <div style="width:${pct}%;height:100%;background:#10b981;border-radius:99px;"></div>
    </div>
    <p style="font-size:10px;color:#a7f3d0;margin-bottom:10px;">Invite ${needed} more friend${needed > 1 ? 's' : ''} (₦500+ deposit) to unlock 7 Free Days of PulsePro!</p>
    <button onclick="openSmartShareModal()" class="pro-gradient" style="width:100%;padding:11px;border-radius:10px;font-size:12px;font-weight:700;margin-bottom:10px;">🚀 Share Auto-Fill Invite Link</button>
    <p style="font-size:10px;color:#94a3b8;font-weight:700;margin-bottom:4px;">YOUR INVITED FRIENDS (${list.length})</p>
    ${rowsHtml}
  `;
}
setInterval(renderReferralDashboard, 1500);

// Hook bottom "Earn" tab and "Copy" referral button to open the full Referral Dashboard
window.openEarnDashboardModal = async () => {
  let modal = document.getElementById('earnDashModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'earnDashModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.88);display:flex;align-items:flex-end;justify-content:center;z-index:75;';
    modal.innerHTML = `<div class="modal-box" style="max-height:85vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="font-size:17px;font-weight:800;">🎁 PulsePay Rewards & Referrals</h3>
        <button onclick="document.getElementById('earnDashModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
      </div>
      <div id="earnDashBody"><p style="font-size:12px;color:#94a3b8;">Loading your referral stats...</p></div>
    </div>`;
    document.body.appendChild(modal);
  }
  modal.classList.remove('hidden');

  const code = (profile?.referral_code || ('PULSE-' + (profile?.id || '').slice(0, 4))).toUpperCase();
  const inviteUrl = `${window.location.origin}/?ref=${encodeURIComponent(code)}`;
  const waMsg = `⚡ Stop overpaying for data! I buy cheap 1GB MTN, Airtel & Glo bundles on PulsePay.\n\nJoin with my link & unlock wholesale PulsePro rates:\n${inviteUrl}\n\nReferral Code: ${code}`;

  const { data: invitees } = await supabase
    .from('profiles')
    .select('full_name, referral_qualified, is_pro')
    .ilike('referred_by', code)
    .limit(30);

  const list = invitees || [];
  const qualifiedCount = Number(profile?.referral_count || list.filter(u => u.referral_qualified).length);
  const progressMod = qualifiedCount % 3;
  const needed = 3 - progressMod;
  const pct = Math.round((progressMod / 3) * 100);
  const cashEarned = Number(profile?.referral_earnings || 0);

  const rowsHtml = list.length
    ? list.map(u => {
        const name = (u.full_name || 'Student').split(' ')[0];
        const badge = u.is_pro
          ? '<span style="color:#fbbf24;font-weight:700;">👑 Pro (+₦200)</span>'
          : u.referral_qualified
            ? '<span style="color:#34d399;font-weight:700;">✅ Qualified</span>'
            : '<span style="color:#94a3b8;">⏳ Needs ₦500 deposit</span>';
        return `<div style="display:flex;justify-content:space-between;font-size:12px;padding:8px 0;border-top:1px solid rgba(255,255,255,0.07);">
          <span style="color:#e2e8f0;">👤 ${name}</span>${badge}
        </div>`;
      }).join('')
    : '<p style="font-size:11px;color:#64748b;padding:8px 0;">No friends invited yet. Share your link below to start earning!</p>';

  document.getElementById('earnDashBody').innerHTML = `
    <div style="background:#090d16;border:1px solid rgba(16,185,129,0.3);border-radius:14px;padding:14px;margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div>
          <p style="font-size:10px;color:#94a3b8;font-weight:700;">FREE PULSEPRO MILESTONE</p>
          <p style="font-size:16px;font-weight:800;color:#fff;">${progressMod} / 3 Qualified Friends</p>
        </div>
        <div style="text-align:right;">
          <p style="font-size:10px;color:#94a3b8;font-weight:700;">CASH EARNED</p>
          <p style="font-size:16px;font-weight:800;color:#34d399;">₦${cashEarned.toLocaleString()}</p>
        </div>
      </div>
      <div style="width:100%;height:8px;background:rgba(255,255,255,0.08);border-radius:99px;overflow:hidden;margin-bottom:8px;">
        <div style="width:${pct}%;height:100%;background:#10b981;border-radius:99px;"></div>
      </div>
      <p style="font-size:11px;color:#a7f3d0;">• Invite <b>${needed} more friend${needed > 1 ? 's' : ''}</b> (₦500+ deposit) → <b>7 Days Free PulsePro</b></p>
      <p style="font-size:11px;color:#cbd5e1;margin-top:3px;">• Earn <b>₦200 Cash</b> every time an invited friend buys PulsePro!</p>
    </div>

    <p style="font-size:10px;color:#94a3b8;font-weight:700;margin-bottom:4px;">YOUR AUTO-FILL INVITE LINK (${code})</p>
    <input value="${inviteUrl}" readonly style="font-size:11px;color:#34d399;font-family:monospace;margin-bottom:8px;" />
    <div style="display:flex;gap:10px;margin-bottom:14px;">
      <button onclick="navigator.clipboard.writeText('${inviteUrl}');showToast('📋 Auto-fill invite link copied!')" style="flex:1;padding:12px;border-radius:12px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#fff;font-weight:700;font-size:12px;">📋 Copy Link</button>
            <button onclick="shareReferralWhatsApp()" class="pro-gradient" style="flex:1;padding:12px;border-radius:12px;color:#fff;font-weight:700;font-size:12px;">💬 Share WhatsApp</button>
            
    </div>

    <p style="font-size:11px;color:#94a3b8;font-weight:700;margin-bottom:4px;">INVITED FRIENDS (${list.length})</p>
    <div style="background:#090d16;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:4px 12px;">
      ${rowsHtml}
    </div>
  `;
};

setInterval(() => {
  document.querySelectorAll('#mainApp button, #mainApp div, #mainApp a').forEach(el => {
    const t = (el.textContent || '').trim();
    const isBottomEarn = el.children.length <= 4 && t.length < 15 && t.includes('Earn') && el.getBoundingClientRect().top > window.innerHeight - 120;
    const isRefCopy = t === 'Copy' && !el.closest('#dvaCardBox');
    if ((isBottomEarn || isRefCopy) && !el.dataset.earnHooked) {
      el.dataset.earnHooked = '1';
      el.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.openEarnDashboardModal();
      };
    }
  });
}, 1000);
window.shareReferralWhatsApp = () => {
  const code = (profile?.referral_code || ('PULSE-' + (profile?.id || '').slice(0, 4))).toUpperCase();
  const inviteUrl = window.location.origin + '/?ref=' + encodeURIComponent(code);
  const msg = '⚡ Stop overpaying for data! I buy cheap 1GB MTN, Airtel & Glo bundles on PulsePay.\n\nJoin with my link & unlock wholesale PulsePro rates:\n' + inviteUrl + '\n\nReferral Code: ' + code;
  if (navigator.share) {
    navigator.share({ title: 'Join PulsePay', text: msg }).catch(() => {});
  } else {
    window.location.href = 'whatsapp://send?text=' + encodeURIComponent(msg);
  }
};
// === PHASE 11: PERSUASIVE PULSEPRO PROMO BANNER + COMING SOON BADGES ===
const PRO_HOOKS = [
  '💸 Save up to ₦300 on every 1GB • Wholesale MTN, Airtel & Glo rates!',
  '⚡ Pays for itself in just 4 data purchases • Unlock ₦1,000/mo Pass',
  '🎓 Built for heavy data users • Stop paying retail prices today!'
];
let proHookIdx = 0;
setInterval(() => { proHookIdx = (proHookIdx + 1) % PRO_HOOKS.length; }, 3500);

window.openProPromoModal = () => {
  let modal = document.getElementById('proPromoModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'proPromoModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.88);display:flex;align-items:flex-end;justify-content:center;z-index:80;';
    modal.innerHTML = `<div class="modal-box" style="max-height:88vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="font-size:17px;font-weight:800;">👑 Why Upgrade to PulsePro?</h3>
        <button onclick="document.getElementById('proPromoModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
      </div>
      <p style="font-size:12px;color:#cbd5e1;margin-bottom:12px;">Unlock true wholesale VTU prices for 30 days. Buy just <b>4 bundles</b> a month and your ₦1,000 pass pays for itself!</p>

      <div style="background:#090d16;border:1px solid rgba(16,185,129,0.3);border-radius:12px;padding:12px;margin-bottom:12px;">
        <p style="font-size:10px;font-weight:800;color:#34d399;letter-spacing:0.5px;margin-bottom:8px;">SAMPLE WHOLESALE SAVINGS (30 DAYS)</p>
        <div style="display:flex;justify-content:space-between;font-size:12px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.06);">
          <span style="color:#e2e8f0;">MTN 1GB SME</span>
          <span><s style="color:#94a3b8;">₦550</s> → <b style="color:#34d399;">Wholesale Rate</b></span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.06);">
          <span style="color:#e2e8f0;">MTN 2GB / 5GB</span>
          <span style="color:#34d399;font-weight:700;">Save ₦250 – ₦600/bundle</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12px;padding-top:6px;">
          <span style="color:#e2e8f0;">Airtel & Glo Bundles</span>
          <span style="color:#34d399;font-weight:700;">Instant Pro Discount</span>
        </div>
      </div>

      <div style="background:rgba(16,185,129,0.1);border:1px dashed rgba(16,185,129,0.4);border-radius:10px;padding:10px;margin-bottom:14px;font-size:11px;color:#a7f3d0;">
        ✅ <b>Zero Hidden Fees:</b> Valid for 30 full days across unlimited data purchases.
      </div>

      <button id="confirmProUpgradeBtn" class="pro-gradient" style="width:100%;padding:14px;border-radius:12px;font-weight:800;font-size:13px;color:#fff;border:none;">🚀 Activate PulsePro Pass — ₦1,000/mo</button>
    </div>`;
    document.body.appendChild(modal);
  }
  document.getElementById('confirmProUpgradeBtn').onclick = () => {
    modal.classList.add('hidden');
    if (typeof upgradeToPro === 'function') {
      upgradeToPro();
    } else if (typeof buyPro === 'function') {
      buyPro();
    } else {
      showToast('Ensure you have ₦1,000 in your wallet to activate PulsePro!');
    }
  };
  modal.classList.remove('hidden');
};

// === PHASE 11: PULSEPRO PROMO + SOON BADGES ===
var proHooks = [
  'Save up to N300/GB on MTN, Airtel & Glo!',
  'Pays for itself in just 4 data purchases!',
  'Stop paying retail data prices today!'
];
var proIdx = 0;
var savedUpgradeFn = null;
setInterval(function() {
  proIdx = (proIdx + 1) % proHooks.length;
}, 3500);

window.openProPromoModal = function() {
  var m = document.getElementById('proPromoModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'proPromoModal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.88);display:flex;align-items:flex-end;justify-content:center;z-index:80;';
    m.innerHTML = [
      '<div class="modal-box">',
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">',
      '<h3 style="font-size:17px;font-weight:800;">Why Upgrade to PulsePro?</h3>',
      '<button onclick="document.getElementById(\'proPromoModal\').classList.add(\'hidden\')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">X</button>',
      '</div>',
      '<p style="font-size:12px;color:#cbd5e1;margin-bottom:12px;">Unlock true wholesale VTU prices for 30 days. Buy just <b>4 bundles</b> a month and your N1,000 pass pays for itself!</p>',
      '<div style="background:#090d16;border:1px solid rgba(16,185,129,0.3);border-radius:12px;padding:12px;margin-bottom:12px;font-size:12px;">',
      '<p style="color:#34d399;font-weight:700;margin-bottom:6px;">WHOLESALE SAVINGS (30 DAYS)</p>',
      '<p style="color:#e2e8f0;margin-bottom:4px;">- MTN 1GB SME: <b>Wholesale Cost Price</b></p>',
      '<p style="color:#e2e8f0;margin-bottom:4px;">- MTN 2GB / 5GB: <b>Save N250 - N600/bundle</b></p>',
      '<p style="color:#e2e8f0;">- Airtel & Glo: <b>Instant Pro Discount</b></p>',
      '</div>',
      '<button id="goProNowBtn" class="pro-gradient" style="width:100%;padding:14px;border-radius:12px;font-weight:800;font-size:13px;color:#fff;border:none;">Activate PulsePro - N1,000/mo</button>',
      '</div>'
    ].join('');
    document.body.appendChild(m);
  }
  document.getElementById('goProNowBtn').onclick = function() {
    m.classList.add('hidden');
    if (typeof savedUpgradeFn === 'function') savedUpgradeFn();
    else showToast('Fund N1,000+ in your wallet to activate PulsePro!');
  };
  m.classList.remove('hidden');
};

setInterval(function() {
  var app = document.getElementById('mainApp');
  if (!profile || !app || app.classList.contains('hidden')) return;

  if (!profile.is_pro) {
    var btns = app.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].textContent.trim() === 'Upgrade') {
        if (!savedUpgradeFn && btns[i].onclick) savedUpgradeFn = btns[i].onclick;
        var card = btns[i].parentElement;
        if (card && card.offsetHeight > 45) {
          card.innerHTML = [
            '<div>',
            '<p style="font-size:10px;font-weight:800;color:#fef08a;">PULSEPRO WHOLESALE - N1,000/MO</p>',
            '<h4 style="font-size:13px;font-weight:800;color:#fff;margin-top:2px;">Buy Data at Reseller Cost</h4>',
            '<p style="font-size:10.5px;color:#d1fae5;margin-top:2px;">' + proHooks[proIdx] + '</p>',
            '</div>',
            '<button onclick="openProPromoModal()" style="padding:8px 11px;border-radius:10px;background:#fff;color:#065f46;font-size:11px;font-weight:800;border:none;white-space:nowrap;">Why Pro?</button>'
          ].join('');
        }
      }
    }
  }

  var tiles = app.querySelectorAll('button, div');
  for (var j = 0; j < tiles.length; j++) {
    var el = tiles[j];
    var t = (el.textContent || '').trim();
    if ((t === 'Exam Pins' || t === 'Bills & TV') && el.offsetHeight > 45 && el.offsetHeight < 110 && !el.dataset.soon) {
      el.dataset.soon = '1';
      el.style.position = 'relative';
      el.style.opacity = '0.72';
      var b = document.createElement('span');
      b.textContent = 'SOON';
      b.style.cssText = 'position:absolute;top:6px;right:6px;font-size:8px;padding:1px 5px;border-radius:5px;background:rgba(245,158,11,0.22);color:#fbbf24;font-weight:800;';
      el.appendChild(b);
      el.onclick = (function(name) {
        return function(e) {
          e.preventDefault();
          e.stopPropagation();
          showToast(name + ' coming soon! Enjoy fast Data & Airtime.');
        };
      })(t);
    }
  }
}, 1000);
// === PHASE 12: ADMIN PLAN DELETE BUTTON + CONFIRMATION MODAL ===
window.confirmDeletePlan = function(planTitle, rowEl) {
  var m = document.getElementById('delPlanModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'delPlanModal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.88);display:flex;align-items:center;justify-content:center;padding:16px;z-index:90;';
    m.innerHTML = [
      '<div class="modal-box" style="max-width:340px;border-radius:16px;text-align:center;">',
      '<h3 style="font-size:16px;font-weight:800;color:#f87171;margin-bottom:8px;">Delete Data Plan?</h3>',
      '<p id="delPlanText" style="font-size:12px;color:#cbd5e1;margin-bottom:14px;"></p>',
      '<div style="display:flex;gap:10px;">',
      '<button onclick="document.getElementById(\'delPlanModal\').classList.add(\'hidden\')" style="flex:1;padding:11px;border-radius:10px;background:rgba(255,255,255,0.1);border:none;color:#fff;font-weight:700;">Cancel</button>',
      '<button id="delPlanYesBtn" style="flex:1;padding:11px;border-radius:10px;background:#ef4444;border:none;color:#fff;font-weight:800;">Yes, Delete</button>',
      '</div>',
      '</div>'
    ].join('');
    document.body.appendChild(m);
  }
  document.getElementById('delPlanText').textContent = 'Remove "' + planTitle + '" from your live app?';
  document.getElementById('delPlanYesBtn').onclick = async function() {
    m.classList.add('hidden');
    var cleanName = planTitle.split('(')[0].trim();
    var res = await supabase.from('data_plans').delete().ilike('name', cleanName);
    if (res.error) return showToast('Error: ' + res.error.message);
    if (rowEl) rowEl.remove();
    showToast('Deleted: ' + cleanName);
    if (typeof loadDataPlans === 'function') loadDataPlans();
  };
  m.classList.remove('hidden');
};

setInterval(function() {
  var btns = document.querySelectorAll('button');
  for (var i = 0; i < btns.length; i++) {
    var b = btns[i];
    if (b.textContent.trim() === 'Save' && !b.dataset.hasDel) {
      var card = b.closest('div[style*="background"], div[class*="rounded"], div');
      var row = b.parentElement;
      if (row && row.parentElement && !row.dataset.hasDel) {
        row.dataset.hasDel = '1';
        b.dataset.hasDel = '1';
        var header = row.parentElement.querySelector('p, div, span');
        var title = header ? header.textContent.trim() : 'this plan';
        var del = document.createElement('button');
        del.type = 'button';
        del.textContent = '✕';
        del.style.cssText = 'padding:8px 10px;margin-left:5px;border-radius:8px;background:rgba(239,68,68,0.18);border:1px solid #ef4444;color:#f87171;font-weight:800;font-size:12px;';
        del.onclick = (function(t, r) {
          return function(e) {
            e.preventDefault();
            window.confirmDeletePlan(t, r);
          };
        })(title, row.parentElement);
        row.appendChild(del);
      }
    }
  }
}, 1200);
// === PHASE 13: 1-TAP WHATSAPP CUSTOMER CARE & DISPUTE TICKET ===
var SUPPORT_WA_NUMBER = '2348142327551';

window.openSupportModal = async function() {
  var m = document.getElementById('supportTicketModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'supportTicketModal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.88);display:flex;align-items:flex-end;justify-content:center;z-index:85;';
    m.innerHTML = [
      '<div class="modal-box">',
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">',
      '<h3 style="font-size:16px;font-weight:800;">🎧 PulsePay Customer Care</h3>',
      '<button onclick="document.getElementById(\'supportTicketModal\').classList.add(\'hidden\')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">X</button>',
      '</div>',
      '<p style="font-size:11px;color:#94a3b8;margin-bottom:10px;">Tap an issue below to send an instant ticket with your transaction details:</p>',
      '<div style="display:flex;flex-direction:column;gap:8px;">',
      '<button onclick="sendWaSupport(\'Delayed Data or Airtime\')" style="padding:12px;border-radius:11px;background:#090d16;border:1px solid rgba(16,185,129,0.3);color:#fff;text-align:left;font-size:12px;font-weight:700;">📶 Delayed Data or Airtime Order</button>',
      '<button onclick="sendWaSupport(\'Wallet Deposit / Paystack Issue\')" style="padding:12px;border-radius:11px;background:#090d16;border:1px solid rgba(255,255,255,0.1);color:#fff;text-align:left;font-size:12px;font-weight:700;">💳 Wallet Deposit / Funding Issue</button>',
      '<button onclick="sendWaSupport(\'PulsePro or Referral Help\')" style="padding:12px;border-radius:11px;background:#090d16;border:1px solid rgba(255,255,255,0.1);color:#fff;text-align:left;font-size:12px;font-weight:700;">👑 PulsePro / Referral Question</button>',
      '<button onclick="sendWaSupport(\'General Inquiry\')" class="pro-gradient" style="padding:12px;border-radius:11px;border:none;color:#fff;text-align:center;font-size:12px;font-weight:800;">💬 Chat With Support on WhatsApp</button>',
      '</div>',
      '</div>'
    ].join('');
    document.body.appendChild(m);
  }
  m.classList.remove('hidden');
};

window.sendWaSupport = async function(topic) {
  var m = document.getElementById('supportTicketModal');
  if (m) m.classList.add('hidden');
  showToast('Preparing your support ticket...');

  var lastTxText = 'None yet';
  if (profile && profile.id) {
    var res = await supabase
      .from('transactions')
      .select('title, sub, amount, created_at')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(1);
    if (res.data && res.data.length > 0) {
      var tx = res.data[0];
      lastTxText = tx.title + ' (N' + tx.amount + ') - ' + (tx.sub || '');
    }
  }

  var userName = (profile && profile.full_name) ? profile.full_name : 'PulsePay User';
  var refCode = (profile && profile.referral_code) ? profile.referral_code : '';
  var bal = (profile && profile.balance != null) ? profile.balance : 0;

  var msg = [
    'Hello PulsePay Support,',
    'Issue: ' + topic,
    'Name: ' + userName + ' (' + refCode + ')',
    'Wallet Balance: N' + bal,
    'Latest Tx: ' + lastTxText
  ].join('\n');

    var waLink = 'whatsapp://send?phone=' + SUPPORT_WA_NUMBER + '&text=' + encodeURIComponent(msg);
  window.location.href = waLink;
  
};

setInterval(function() {
  var app = document.getElementById('mainApp');
  var btn = document.getElementById('pulseSupportFab');
  if (!app || app.classList.contains('hidden') || !profile) {
    if (btn) btn.style.display = 'none';
    return;
  }
  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'pulseSupportFab';
    btn.type = 'button';
    btn.textContent = '🎧 Support';
    btn.style.cssText = 'position:fixed;right:14px;bottom:76px;z-index:50;padding:9px 13px;border-radius:99px;background:#10b981;color:#06281e;font-weight:800;font-size:11px;border:2px solid #090d16;box-shadow:0 4px 14px rgba(0,0,0,0.45);';
    btn.onclick = window.openSupportModal;
    document.body.appendChild(btn);
  }
  btn.style.display = 'block';
}, 1000);
// === PHASE 14: ADMIN USER LOOKUP & MANUAL CREDIT / DISPUTE RESOLUTION ===
let admSelectedUser = null;

function injectAdminUserLookup() {
  const modalBox = document.querySelector('#adminModal .modal-box');
  if (!modalBox || document.getElementById('admUserLookupSection')) return;

  const section = document.createElement('div');
  section.id = 'admUserLookupSection';
  section.style.cssText = 'background:#090d16;border:1px solid rgba(16,185,129,0.3);border-radius:14px;padding:12px;margin-bottom:14px;';
  section.innerHTML = `
    <p style="font-size:12px;font-weight:800;color:#34d399;margin-bottom:6px;">🔍 User Lookup & Dispute Resolution</p>
    <div style="display:flex;gap:6px;margin-bottom:8px;">
      <input id="admUserSearchInput" placeholder="Name, Phone, or PULSE-XXX..." style="flex:1;margin:0;padding:8px 10px;font-size:12px;" />
      <button type="button" onclick="searchUsersAdmin()" style="padding:8px 12px;border-radius:10px;background:#10b981;border:none;color:#06281e;font-weight:800;font-size:12px;">Search</button>
    </div>
    <div id="admUserResults" style="display:flex;flex-direction:column;gap:6px;"></div>
    <div id="admUserInspector" class="hidden" style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);"></div>
  `;

  const summaryGrid = modalBox.children[1];
  if (summaryGrid) {
    summaryGrid.after(section);
  } else {
    modalBox.appendChild(section);
  }
}

setInterval(injectAdminUserLookup, 800);

window.searchUsersAdmin = async () => {
  const q = (document.getElementById('admUserSearchInput')?.value || '').trim();
  if (q.length < 2) return showToast('Enter at least 2 characters to search');

  const resultsBox = document.getElementById('admUserResults');
  const inspector = document.getElementById('admUserInspector');
  inspector.classList.add('hidden');
  resultsBox.innerHTML = '<p style="font-size:11px;color:#94a3b8;">Searching users...</p>';

  const { data, error } = await supabase.rpc('admin_search_users', { p_query: q });
  if (error) {
    resultsBox.innerHTML = '';
    return showToast('❌ ' + error.message);
  }

  if (!data || data.length === 0) {
    resultsBox.innerHTML = '<p style="font-size:11px;color:#f87171;">No user found matching "' + q + '"</p>';
    return;
  }

  window._admFoundUsers = data;
  resultsBox.innerHTML = data.map((u, idx) => `
    <div onclick="inspectUserAdmin(${idx})" style="padding:9px 10px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;align-items:center;cursor:pointer;">
      <div>
        <div style="font-size:12px;font-weight:700;color:#fff;">${u.full_name || 'User'} ${u.is_pro ? '<span style="color:#fbbf24;font-size:10px;">👑 PRO</span>' : ''}</div>
        <div style="font-size:10px;color:#94a3b8;">${u.phone || ''} • <span style="color:#34d399;">${u.referral_code || ''}</span></div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:12px;font-weight:800;color:#34d399;">₦${Number(u.balance).toLocaleString()}</div>
        <div style="font-size:9px;color:#94a3b8;">Inspect →</div>
      </div>
    </div>
  `).join('');
};

window.inspectUserAdmin = async (idx) => {
  const u = (window._admFoundUsers || [])[idx];
  if (!u) return;
  admSelectedUser = u;

  const resultsBox = document.getElementById('admUserResults');
  const inspector = document.getElementById('admUserInspector');
  resultsBox.innerHTML = '';
  inspector.classList.remove('hidden');

  inspector.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <div>
        <p style="font-size:13px;font-weight:800;color:#fff;">${u.full_name} <span style="font-size:10px;color:#34d399;">(${u.referral_code})</span></p>
        <p style="font-size:11px;color:#94a3b8;">${u.phone} • ${u.is_pro ? '👑 PulsePro Active' : 'Regular Plan'}</p>
      </div>
      <button type="button" onclick="document.getElementById('admUserInspector').classList.add('hidden')" style="font-size:10px;color:#94a3b8;background:none;border:none;">Close ✕</button>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;">
      <div style="background:rgba(255,255,255,0.04);padding:8px;border-radius:9px;">
        <p style="font-size:9px;color:#94a3b8;">MAIN WALLET</p>
        <p id="admInspBal" style="font-size:14px;font-weight:800;color:#34d399;">₦${Number(u.balance).toLocaleString()}</p>
      </div>
      <div style="background:rgba(255,255,255,0.04);padding:8px;border-radius:9px;">
        <p style="font-size:9px;color:#94a3b8;">DATA VAULT</p>
        <p style="font-size:14px;font-weight:800;color:#60a5fa;">₦${Number(u.vault).toLocaleString()}</p>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 2fr;gap:6px;margin-bottom:6px;">
      <select id="admAdjType" style="margin:0;padding:8px;font-size:11px;background:#0f172a;color:#fff;border:1px solid rgba(255,255,255,0.15);border-radius:8px;">
        <option value="credit">+ Credit</option>
        <option value="debit">- Debit</option>
      </select>
      <input id="admAdjAmt" type="number" placeholder="Amount (₦)" style="margin:0;padding:8px;font-size:11px;" />
    </div>
    <input id="admAdjReason" placeholder="Reason (e.g. WhatsApp ticket - delayed deposit)" style="margin:0 0 8px;padding:8px;font-size:11px;width:100%;" />
    <button type="button" onclick="executeAdminWalletAdj()" class="pro-gradient" style="width:100%;padding:9px;font-size:12px;font-weight:800;margin-bottom:10px;">Apply Wallet Adjustment</button>

    <p style="font-size:10px;font-weight:700;color:#94a3b8;margin-bottom:4px;">RECENT TRANSACTIONS</p>
    <div id="admUserTxList" style="display:flex;flex-direction:column;gap:5px;max-height:140px;overflow-y:auto;">
      <p style="font-size:10px;color:#64748b;">Loading history...</p>
    </div>
  `;

  await refreshInspectedUserTx(u.id);
};

async function refreshInspectedUserTx(userId) {
  const txBox = document.getElementById('admUserTxList');
  if (!txBox) return;
  const { data: txs, error } = await supabase.rpc('admin_get_user_transactions', { p_user_id: userId, p_limit: 8 });
  if (error || !txs || txs.length === 0) {
    txBox.innerHTML = '<p style="font-size:10px;color:#64748b;">No transactions found.</p>';
    return;
  }
  txBox.innerHTML = txs.map(t => `
    <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;padding:5px 7px;background:rgba(255,255,255,0.03);border-radius:7px;">
      <div style="max-width:72%;">
        <div style="font-weight:700;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.title}</div>
        <div style="color:#64748b;">${t.sub || ''}</div>
      </div>
      <div style="font-weight:800;color:${t.type === 'credit' ? '#34d399' : '#f87171'};">
        ${t.type === 'credit' ? '+' : '-'}₦${Number(t.amount).toLocaleString()}
      </div>
    </div>
  `).join('');
}

window.executeAdminWalletAdj = async () => {
  if (!admSelectedUser) return;
  const action = document.getElementById('admAdjType').value;
  const amount = Number(document.getElementById('admAdjAmt').value);
  const reason = (document.getElementById('admAdjReason').value || '').trim();

  if (!amount || amount <= 0) return showToast('Enter a valid amount');
  if (reason.length < 3) return showToast('Enter a clear support ticket reason');

  const ok = window.confirm(`Confirm ${action.toUpperCase()} of ₦${amount.toLocaleString()} for ${admSelectedUser.full_name}?\nReason: ${reason}`);
  if (!ok) return;

  showToast('⏳ Updating wallet...');
  const { data, error } = await supabase.rpc('admin_adjust_user_wallet', {
    p_target_user_id: admSelectedUser.id,
    p_action: action,
    p_amount: amount,
    p_reason: reason
  });

  if (error) return showToast('❌ ' + error.message);

  admSelectedUser.balance = data.new_balance;
  const balEl = document.getElementById('admInspBal');
  if (balEl) balEl.textContent = '₦' + Number(data.new_balance).toLocaleString();
  document.getElementById('admAdjAmt').value = '';
  document.getElementById('admAdjReason').value = '';

  showToast(`✅ ${action.toUpperCase()} of ₦${amount.toLocaleString()} complete!`);
  await refreshInspectedUserTx(admSelectedUser.id);
};
// === PHASE 14 SECURITY UPGRADE: ADMIN PASSCODE & SOLE FOUNDER LOCK ===
window.executeAdminWalletAdj = async () => {
  if (!admSelectedUser) return;
  const action = document.getElementById('admAdjType').value;
  const amount = Number(document.getElementById('admAdjAmt').value);
  const reason = (document.getElementById('admAdjReason').value || '').trim();

  if (!amount || amount <= 0) return showToast('Enter a valid amount');
  if (reason.length < 3) return showToast('Enter a clear support ticket reason');

  const passcode = window.prompt(`Enter your secret Admin Passcode to ${action.toUpperCase()} ₦${amount.toLocaleString()} for ${admSelectedUser.full_name}:`);
  if (!passcode) return;

  showToast('⏳ Verifying passcode & updating wallet...');
  const { data, error } = await supabase.rpc('admin_adjust_user_wallet', {
    p_target_user_id: admSelectedUser.id,
    p_action: action,
    p_amount: amount,
    p_reason: reason,
    p_admin_passcode: passcode.trim()
  });

  if (error) return showToast('❌ ' + error.message);

  admSelectedUser.balance = data.new_balance;
  const balEl = document.getElementById('admInspBal');
  if (balEl) balEl.textContent = '₦' + Number(data.new_balance).toLocaleString();
  document.getElementById('admAdjAmt').value = '';
  document.getElementById('admAdjReason').value = '';

  showToast(`✅ ${action.toUpperCase()} of ₦${amount.toLocaleString()} complete!`);
  await refreshInspectedUserTx(admSelectedUser.id);
};
// === PHASE 15: COMPACT 5-ITEM RECENT ACTIVITY + RECEIPT MODAL + SEE ALL ===
window.openTxReceiptModal = (tx) => {
  if (!tx) return;
  let m = document.getElementById('txReceiptModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'txReceiptModal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.88);display:flex;align-items:flex-end;justify-content:center;z-index:92;';
    m.innerHTML = `
      <div class="modal-box" style="border-top:2px solid #10b981;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="font-size:16px;font-weight:800;color:#fff;">🧾 Transaction Receipt</h3>
          <button onclick="document.getElementById('txReceiptModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
        </div>
        <div id="txReceiptBody" style="background:#090d16;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;margin-bottom:14px;"></div>
        <div style="display:flex;gap:10px;">
          <button id="copyTxRefBtn" style="flex:1;padding:12px;border-radius:12px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#fff;font-weight:700;font-size:12px;">📋 Copy Details</button>
          <button onclick="document.getElementById('txReceiptModal').classList.add('hidden')" class="pro-gradient" style="flex:1;padding:12px;border-radius:12px;border:none;color:#fff;font-weight:800;font-size:12px;">Done</button>
        </div>
      </div>
    `;
    document.body.appendChild(m);
  }

  const isCredit = tx.type === 'credit';
  const dt = tx.created_at
    ? new Date(tx.created_at).toLocaleString('en-NG', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    : 'Just now';

  const cleanRef = (tx.sub || 'N/A').replace(/^Ref:\s*/i, '');

  document.getElementById('txReceiptBody').innerHTML = `
    <div style="text-align:center;padding-bottom:12px;border-bottom:1px dashed rgba(255,255,255,0.12);margin-bottom:12px;">
      <p style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;">${isCredit ? 'Wallet Credit' : 'Wallet Debit'}</p>
      <p style="font-size:26px;font-weight:900;color:${isCredit ? '#34d399' : '#fff'};margin-top:4px;">
        ${isCredit ? '+' : '-'}₦${Math.abs(Number(tx.amount || 0)).toLocaleString()}
      </p>
      <span style="display:inline-block;margin-top:4px;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700;background:rgba(16,185,129,0.15);color:#34d399;">✓ Completed</span>
    </div>
    <div style="display:flex;flex-direction:column;gap:9px;font-size:12px;">
      <div style="display:flex;justify-content:space-between;gap:12px;">
        <span style="color:#94a3b8;">Description</span>
        <span style="color:#fff;font-weight:700;text-align:right;">${tx.title || 'Transaction'}</span>
      </div>
      <div style="display:flex;justify-content:space-between;gap:12px;">
        <span style="color:#94a3b8;">Date & Time</span>
        <span style="color:#e2e8f0;font-weight:600;text-align:right;">${dt}</span>
      </div>
      <div style="display:flex;justify-content:space-between;gap:12px;">
        <span style="color:#94a3b8;">Reference / Info</span>
        <span style="color:#34d399;font-family:monospace;font-size:11px;text-align:right;word-break:break-all;">${cleanRef}</span>
      </div>
    </div>
  `;

  document.getElementById('copyTxRefBtn').onclick = () => {
    const receiptText = `PulsePay Receipt\n${tx.title}\nAmount: ${isCredit ? '+' : '-'}₦${Math.abs(Number(tx.amount)).toLocaleString()}\nDate: ${dt}\nRef: ${cleanRef}`;
    navigator.clipboard?.writeText(receiptText);
    showToast('📋 Receipt copied!');
  };

  m.classList.remove('hidden');
};

window.openAllTransactionsModal = async () => {
  let m = document.getElementById('allTxModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'allTxModal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.88);display:flex;align-items:flex-end;justify-content:center;z-index:88;';
    m.innerHTML = `
      <div class="modal-box" style="max-height:86vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="font-size:16px;font-weight:800;">📜 Full Transaction History</h3>
          <button onclick="document.getElementById('allTxModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
        </div>
        <div id="allTxModalList" style="display:flex;flex-direction:column;gap:8px;">
          <p style="font-size:12px;color:#94a3b8;text-align:center;padding:16px;">Loading history...</p>
        </div>
      </div>
    `;
    document.body.appendChild(m);
  }
  m.classList.remove('hidden');

  const { data: fullTxs } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false })
    .limit(50);

  const list = fullTxs || transactions || [];
  window._fullTxCache = list;

  const box = document.getElementById('allTxModalList');
  if (!list.length) {
    box.innerHTML = '<p style="font-size:12px;color:#94a3b8;text-align:center;padding:16px;">No transactions recorded yet.</p>';
    return;
  }

  box.innerHTML = list.map((tx, idx) => {
    const shortDate = tx.created_at
      ? new Date(tx.created_at).toLocaleDateString('en-NG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    return `
      <div onclick="openTxReceiptModal(window._fullTxCache[${idx}])" class="glass-card" style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:14px;cursor:pointer;">
        <div style="max-width:72%;">
          <p style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tx.title}</p>
          <p style="font-size:10.5px;color:#94a3b8;margin-top:2px;">${shortDate} • Tap for receipt</p>
        </div>
        <span style="font-size:13px;font-weight:800;color:${tx.type === 'credit' ? '#34d399' : '#fff'};">
          ${tx.type === 'credit' ? '+' : '-'}₦${Math.abs(Number(tx.amount)).toLocaleString()}
        </span>
      </div>
    `;
  }).join('');
};

// Override renderUI so Home shows only 5 clean tappable items + "See All" button
const _origRenderUI_P15 = renderUI;
renderUI = function () {
  _origRenderUI_P15();
  const txList = document.getElementById('txList');
  if (!txList || !transactions || transactions.length === 0) return;

  const recentFive = transactions.slice(0, 5);
  txList.innerHTML = recentFive.map((tx, idx) => {
    const shortDate = tx.created_at
      ? new Date(tx.created_at).toLocaleDateString('en-NG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    return `
      <div onclick="openTxReceiptModal(transactions[${idx}])" class="glass-card" style="display:flex;justify-content:space-between;align-items:center;padding:13px 14px;border-radius:16px;cursor:pointer;">
        <div style="max-width:72%;">
          <p style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tx.title}</p>
          <p style="font-size:11px;color:#94a3b8;margin-top:2px;">${shortDate || (tx.sub || '')} • Tap for receipt</p>
        </div>
        <span style="font-size:13px;font-weight:700;color:${tx.type === 'credit' ? '#34d399' : '#fff'};">
          ${tx.type === 'credit' ? '+' : '-'}₦${Math.abs(Number(tx.amount)).toLocaleString()}
        </span>
      </div>
    `;
  }).join('') + (transactions.length > 5
    ? `<button type="button" onclick="openAllTransactionsModal()" style="width:100%;margin-top:4px;padding:10px;border-radius:12px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);color:#34d399;font-size:12px;font-weight:700;">View All Transactions (${transactions.length}+) →</button>`
    : '');
};
  // === PHASE 15 FIX: MAKE HOME 5 TRANSACTIONS TAPPABLE ===
const _origRenderUI_P15Fix = renderUI;
renderUI = function () {
  _origRenderUI_P15Fix();
  const txList = document.getElementById('txList');
  if (!txList || !transactions || transactions.length === 0) return;

  const recentFive = transactions.slice(0, 5);
  window._homeTxCache = recentFive;

  txList.innerHTML = recentFive.map((tx, idx) => {
    const shortDate = tx.created_at
      ? new Date(tx.created_at).toLocaleDateString('en-NG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    return `
      <div onclick="openTxReceiptModal(window._homeTxCache[${idx}])" class="glass-card" style="display:flex;justify-content:space-between;align-items:center;padding:13px 14px;border-radius:16px;cursor:pointer;">
        <div style="max-width:72%;">
          <p style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tx.title}</p>
          <p style="font-size:11px;color:#94a3b8;margin-top:2px;">${shortDate || (tx.sub || '')} • Tap for receipt</p>
        </div>
        <span style="font-size:13px;font-weight:700;color:${tx.type === 'credit' ? '#34d399' : '#fff'};">
          ${tx.type === 'credit' ? '+' : '-'}₦${Math.abs(Number(tx.amount)).toLocaleString()}
        </span>
      </div>
    `;
  }).join('') + (transactions.length > 5
    ? `<button type="button" onclick="openAllTransactionsModal()" style="width:100%;margin-top:4px;padding:10px;border-radius:12px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);color:#34d399;font-size:12px;font-weight:700;">View All Transactions (${transactions.length}+) →</button>`
    : '');
};
// === PHASE 16A: ADMIN PROFIT & PULSEPRO REVENUE BREAKDOWN ===
async function renderAdminProfitBreakdown() {
  const modalBox = document.querySelector('#adminModal .modal-box');
  if (!modalBox || document.getElementById('admProfitCard')) return;

  const card = document.createElement('div');
  card.id = 'admProfitCard';
  card.style.cssText = 'background:linear-gradient(135deg, rgba(16,185,129,0.14), rgba(59,130,246,0.1));border:1px solid rgba(16,185,129,0.35);border-radius:14px;padding:12px;margin-bottom:12px;';
  card.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <p style="font-size:11px;font-weight:800;color:#34d399;letter-spacing:0.4px;">💰 FOUNDER PROFIT & FLOAT SPLIT</p>
      <button type="button" onclick="loadAdminProfitStats()" style="font-size:10px;padding:3px 8px;border-radius:6px;background:rgba(255,255,255,0.08);border:none;color:#cbd5e1;">↻ Refresh</button>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
      <div style="background:#090d16;padding:9px 10px;border-radius:10px;border:1px solid rgba(245,158,11,0.25);">
        <p style="font-size:9.5px;color:#fbbf24;font-weight:700;">👑 PULSEPRO PURE PROFIT</p>
        <p id="admProRev" style="font-size:16px;font-weight:900;color:#fff;margin-top:2px;">₦0</p>
        <p id="admProCount" style="font-size:10px;color:#94a3b8;margin-top:1px;">0 passes sold • 0 active</p>
      </div>
      <div style="background:#090d16;padding:9px 10px;border-radius:10px;border:1px solid rgba(96,165,250,0.25);">
        <p style="font-size:9.5px;color:#60a5fa;font-weight:700;">📶 VTU TURNOVER (DATA/AIR)</p>
        <p id="admVtuVol" style="font-size:16px;font-weight:900;color:#fff;margin-top:2px;">₦0</p>
        <p id="admEstMargin" style="font-size:10px;color:#34d399;margin-top:1px;">Est. ~6% margin: ₦0</p>
      </div>
    </div>
    <div style="background:#090d16;padding:8px 10px;border-radius:10px;display:flex;justify-content:space-between;align-items:center;font-size:11px;">
      <span style="color:#94a3b8;">User Wallets + Vaults (Keep in CK):</span>
      <span id="admTotalLiability" style="font-weight:800;color:#f87171;">₦0</span>
    </div>
  `;

  const summaryGrid = modalBox.children[1];
  if (summaryGrid) {
    summaryGrid.after(card);
  } else {
    modalBox.prepend(card);
  }

  await window.loadAdminProfitStats();
}

window.loadAdminProfitStats = async () => {
  const { data, error } = await supabase.rpc('admin_get_financial_summary');
  if (error || !data) return;

  const proRevEl = document.getElementById('admProRev');
  const proCountEl = document.getElementById('admProCount');
  const vtuVolEl = document.getElementById('admVtuVol');
  const estMarginEl = document.getElementById('admEstMargin');
  const liabEl = document.getElementById('admTotalLiability');

  if (proRevEl) proRevEl.textContent = '₦' + Number(data.pro_revenue || 0).toLocaleString();
  if (proCountEl) proCountEl.textContent = `${data.pro_pass_count || 0} passes sold • ${data.active_pro_users || 0} active`;
  
  const vtuVol = Number(data.vtu_volume || 0);
  const estMargin = Math.round(vtuVol * 0.06);
  if (vtuVolEl) vtuVolEl.textContent = '₦' + vtuVol.toLocaleString();
  if (estMarginEl) estMarginEl.textContent = `Est. ~6% VTU profit: ₦${estMargin.toLocaleString()}`;

  const totalFloatNeeded = Number(data.total_wallets || 0) + Number(data.total_vaults || 0);
  if (liabEl) liabEl.textContent = '₦' + totalFloatNeeded.toLocaleString();
};

setInterval(renderAdminProfitBreakdown, 900);
// === PHASE 16B: PULSESEND (FREE P2P WALLET TRANSFER) ===
let verifiedPulseRecipient = null;

function injectPulseSendButton() {
  const refEl = document.getElementById('refCodeDisplay');
  if (!refEl || document.getElementById('pulseSendHomeBtn')) return;

  const container = refEl.parentElement;
  if (!container) return;

  const sendBtn = document.createElement('button');
  sendBtn.id = 'pulseSendHomeBtn';
  sendBtn.type = 'button';
  sendBtn.textContent = '💸 Send';
  sendBtn.style.cssText = 'margin-left:8px;padding:3px 9px;border-radius:8px;background:rgba(16,185,129,0.2);border:1px solid #10b981;color:#34d399;font-size:11px;font-weight:800;cursor:pointer;';
  sendBtn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    window.openPulseSendModal();
  };
  container.appendChild(sendBtn);
}

setInterval(injectPulseSendButton, 1000);

window.openPulseSendModal = () => {
  verifiedPulseRecipient = null;
  let m = document.getElementById('pulseSendModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'pulseSendModal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.88);display:flex;align-items:flex-end;justify-content:center;z-index:82;';
    m.innerHTML = `
      <div class="modal-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="font-size:16px;font-weight:800;">💸 PulseSend (Free ₦0 Transfer)</h3>
          <button onclick="document.getElementById('pulseSendModal').classList.add('hidden')" style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;">✕</button>
        </div>
        <p style="font-size:11px;color:#94a3b8;margin-bottom:10px;">Send wallet balance instantly to any friend using their PulsePay Referral Code (zero fees!):</p>

        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input id="psendCodeInput" placeholder="Friend's Code (e.g. PULSE-123)" style="flex:1;margin:0;text-transform:uppercase;font-family:monospace;" />
          <button type="button" onclick="verifyPulseSendRecipient()" style="padding:0 14px;border-radius:12px;background:rgba(16,185,129,0.2);border:1px solid #10b981;color:#34d399;font-weight:800;font-size:12px;">Verify</button>
        </div>

        <div id="psendVerifiedBox" class="hidden" style="background:#090d16;border:1px solid rgba(16,185,129,0.35);border-radius:10px;padding:9px 12px;margin-bottom:10px;font-size:12px;color:#34d399;font-weight:700;"></div>

        <input id="psendAmountInput" type="number" inputmode="numeric" placeholder="Amount to Send (Min ₦50)" />
        <div style="display:flex;gap:6px;margin-bottom:12px;">
          ${[100, 200, 500, 1000].map(a =>
            `<button type="button" onclick="document.getElementById('psendAmountInput').value=${a}" style="flex:1;padding:6px;border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:#cbd5e1;font-size:11px;">₦${a}</button>`
          ).join('')}
        </div>

        <button type="button" onclick="confirmPulseSend()" class="pro-gradient" style="width:100%;padding:14px;font-weight:800;">Send Money Instantly (₦0 Fee)</button>
      </div>
    `;
    document.body.appendChild(m);
  }
  document.getElementById('psendCodeInput').value = '';
  document.getElementById('psendAmountInput').value = '';
  document.getElementById('psendVerifiedBox').classList.add('hidden');
  m.classList.remove('hidden');
};

window.verifyPulseSendRecipient = async () => {
  const code = (document.getElementById('psendCodeInput').value || '').trim().toUpperCase();
  if (code.length < 4) return showToast('Enter a valid PULSE-XXX code');

  const box = document.getElementById('psendVerifiedBox');
  box.classList.remove('hidden');
  box.style.color = '#94a3b8';
  box.textContent = 'Checking code...';

  const { data, error } = await supabase.rpc('lookup_pulse_recipient', { p_ref_code: code });
  if (error || !data?.found) {
    verifiedPulseRecipient = null;
    box.style.color = '#f87171';
    box.textContent = data?.self ? '❌ You cannot send money to yourself' : '❌ No PulsePay user found with code ' + code;
    return;
  }

  verifiedPulseRecipient = data;
  box.style.color = '#34d399';
  box.textContent = `✅ Recipient: ${data.full_name} (${data.referral_code})`;
};

window.confirmPulseSend = async () => {
  const code = (document.getElementById('psendCodeInput').value || '').trim().toUpperCase();
  const amount = Number(document.getElementById('psendAmountInput').value);

  if (!code || code.length < 4) return showToast('Enter recipient referral code');
  if (!amount || amount < 50) return showToast('Minimum transfer is ₦50');
  if (Number(profile?.balance || 0) < amount) return showToast('Insufficient wallet balance');

  if (!verifiedPulseRecipient || verifiedPulseRecipient.referral_code !== code) {
    await window.verifyPulseSendRecipient();
    if (!verifiedPulseRecipient) return;
  }

  document.getElementById('pulseSendModal').classList.add('hidden');
  requestPin(`Send ₦${amount.toLocaleString()} to ${verifiedPulseRecipient.full_name} (${code})`, async () => {
    const pin = document.getElementById('pinInput').value;
    showToast('⏳ Sending ₦' + amount.toLocaleString() + '...');

    const { data, error } = await supabase.rpc('transfer_pulse_wallet', {
      p_recipient_code: code,
      p_amount: amount,
      p_pin: pin
    });

    if (error || !data?.success) {
      return showToast('❌ ' + (error?.message || 'Transfer failed'));
    }

    profile.balance = data.new_balance;
    await loadUserData(currentUser);
    showToast(`🎉 Sent ₦${amount.toLocaleString()} to ${data.recipient_name}!`);
  });
};
// === PHASE 16B UI POLISH: PLACE BIG SEND BUTTON ABOVE + ADD MONEY ===
function repositionPulseSendBtn() {
  const sendBtn = document.getElementById('pulseSendHomeBtn');
  const addMoneyBtn = Array.from(document.querySelectorAll('#mainApp button')).find(
    b => b.textContent && b.textContent.includes('+ Add Money')
  );
  if (!sendBtn || !addMoneyBtn || sendBtn.dataset.moved === '2') return;

  const rightCol = addMoneyBtn.parentElement;
  if (!rightCol) return;

  // Stack vertically with Send on top and + Add Money right below
  rightCol.style.display = 'flex';
  rightCol.style.flexDirection = 'column';
  rightCol.style.gap = '8px';
  rightCol.style.alignItems = 'stretch';

  // Copy exact size & style from + Add Money so both buttons match
  const cs = window.getComputedStyle(addMoneyBtn);
  sendBtn.style.marginLeft = '0';
  sendBtn.style.padding = cs.padding || '12px 18px';
  sendBtn.style.fontSize = cs.fontSize || '14px';
  sendBtn.style.fontWeight = cs.fontWeight || '800';
  sendBtn.style.borderRadius = cs.borderRadius || '14px';
  sendBtn.style.textAlign = 'center';
  sendBtn.style.width = '100%';
  sendBtn.dataset.moved = '2';

  // Insert Send right ABOVE + Add Money
  rightCol.insertBefore(sendBtn, addMoneyBtn);
}

setInterval(repositionPulseSendBtn, 500);
// === PHASE 17: HIGHLIGHT AWOOF / GIFTING TAB & AUTO-SHOW FOR GLO/AIRTEL ===
function upgradeCategoryTabsUI() {
  const row = document.getElementById('catTabsRow');
  if (!row) return;

  row.querySelectorAll('.cat-btn').forEach(btn => {
    const cat = btn.dataset.cat;
    if (cat === 'Gifting' && !btn.dataset.labeled) {
      btn.dataset.labeled = '1';
      btn.textContent = '🔥 Awoof/Gift';
    }
  });
}

setInterval(upgradeCategoryTabsUI, 600);

const _origSelectNet_P17 = window.selectNetwork;
window.selectNetwork = (net) => {
  if (_origSelectNet_P17) _origSelectNet_P17(net);
  // Auto-open Awoof/Gifting tab for Glo & Airtel where Awoof deals are the main attraction
  if (net === 'Glo' || net === 'Airtel') {
    window.selectCategory('Gifting');
  } else {
    window.selectCategory('SME');
  }
};
// === PHASE 17B: SCROLLABLE FULL-CATALOG GRID & SMART TAB AUTO-SWITCH ===
const _origRenderDynamic_P17B = renderDynamicPlans;
renderDynamicPlans = function () {
  const box = document.getElementById('plansContainer');
  if (!box || !livePlans.length) return;

  let filtered = livePlans.filter(p => p.network === selectedNetwork && p.category === selectedCategory);

  // If current category has 0 plans for this network (e.g. Airtel SME), auto-jump to Gifting (Awoof/Direct)
  if (!filtered.length) {
    const fallback = livePlans.filter(p => p.network === selectedNetwork && p.category === 'Gifting');
    if (fallback.length) {
      selectedCategory = 'Gifting';
      document.querySelectorAll('.cat-btn').forEach(b => {
        const active = b.dataset.cat === 'Gifting';
        b.style.borderColor = active ? '#10b981' : 'rgba(255,255,255,0.12)';
        b.style.color = active ? '#34d399' : '#cbd5e1';
      });
      filtered = fallback;
    }
  }

  // Make plan grid cleanly scrollable so 25+ plans fit comfortably on mobile screens
  box.style.maxHeight = '42vh';
  box.style.overflowY = 'auto';
  box.style.paddingRight = '2px';

  if (_origRenderDynamic_P17B) _origRenderDynamic_P17B();
};
// === PHASE 17C: SMART DEFAULT CATEGORY PER NETWORK ===
// MTN, Glo & 9mobile -> default to SME | Airtel -> default to 🔥 Awoof/Gift
const _origSelectNet_P17C = window.selectNetwork;
window.selectNetwork = (net) => {
  if (_origSelectNet_P17C) _origSelectNet_P17C(net);
  if (net === 'Airtel') {
    window.selectCategory('Gifting');
  } else {
    window.selectCategory('SME');
  }
};

// Also ensure opening Buy Data defaults cleanly based on selectedNetwork
const _origOpenData_P17C = window.openDataModal;
window.openDataModal = async () => {
  selectedCategory = selectedNetwork === 'Airtel' ? 'Gifting' : 'SME';
  if (_origOpenData_P17C) await _origOpenData_P17C();
  window.selectCategory(selectedCategory);
};
// === PHASE 17E: ALL NETWORKS DEFAULT TO 🔥 AWOOF/GIFT TAB ===
selectedCategory = 'Gifting';

window.selectNetwork = (net) => {
  selectedNetwork = net;
  selectedPlanIndex = 0;
  document.querySelectorAll('.net-btn').forEach(btn => {
    btn.style.borderColor = btn.dataset.net === net ? '#10b981' : 'rgba(255,255,255,0.12)';
    btn.style.color = btn.dataset.net === net ? '#34d399' : '#cbd5e1';
  });
  window.selectCategory('Gifting');
};

const _origOpenData_P17E = window.openDataModal;
window.openDataModal = async () => {
  selectedCategory = 'Gifting';
  if (_origOpenData_P17E) await _origOpenData_P17E();
  window.selectCategory('Gifting');
};
// === PHASE 18: SMART NIGERIAN NETWORK PREFIX AUTO-DETECTOR & MISMATCH GUARD ===
const NG_PREFIX_MAP = {
  MTN: ['0803', '0806', '0703', '0706', '0813', '0816', '0810', '0814', '0903', '0906', '0913', '0916', '07025', '07026', '0704'],
  Glo: ['0805', '0807', '0705', '0815', '0811', '0905', '0915'],
  Airtel: ['0802', '0808', '0708', '0812', '0701', '0902', '0901', '0904', '0907', '0912', '0911'],
  '9mobile': ['0809', '0818', '0817', '0909', '0908']
};

function detectNigerianNetwork(rawPhone) {
  let clean = (rawPhone || '').replace(/\D/g, '');
  if (clean.startsWith('234') && clean.length >= 13) {
    clean = '0' + clean.slice(3);
  }
  if (clean.length < 4) return null;

  for (const [net, prefixes] of Object.entries(NG_PREFIX_MAP)) {
    if (prefixes.some(p => clean.startsWith(p))) {
      return net;
    }
  }
  return null;
}

// 1. Auto-switch network when typing in Buy Data or Buy Airtime phone inputs
document.addEventListener('input', (e) => {
  const id = e.target?.id;
  if (id === 'phoneInput') {
    const detected = detectNigerianNetwork(e.target.value);
    if (detected && detected !== selectedNetwork && typeof window.selectNetwork === 'function') {
      window.selectNetwork(detected);
      showToast(`📡 Auto-detected ${detected} number`);
    }
  } else if (id === 'airPhoneInput') {
    const detected = detectNigerianNetwork(e.target.value);
    if (detected && detected !== airtimeNet && typeof window.pickAirNet === 'function') {
      window.pickAirNet(detected);
      showToast(`📡 Auto-detected ${detected} number`);
    }
  }
});

// 2. Mismatch Guard before Data Purchase (allows ported numbers only after confirmation)
const _origConfirmData_P18 = window.confirmDataPurchase;
window.confirmDataPurchase = async () => {
  const phone = (document.getElementById('phoneInput')?.value || '').trim();
  const detected = detectNigerianNetwork(phone);

  if (detected && detected !== selectedNetwork) {
    const proceed = window.confirm(
      `⚠️ Network Mismatch Warning!\n\n` +
      `${phone} is normally a ${detected} number, but you selected ${selectedNetwork}.\n\n` +
      `Tap OK ONLY if this number was ported to ${selectedNetwork}. Otherwise tap Cancel.`
    );
    if (!proceed) return;
  }

  if (_origConfirmData_P18) await _origConfirmData_P18();
};

// 3. Mismatch Guard before Airtime Purchase
const _origConfirmAir_P18 = window.confirmAirtimePurchase;
window.confirmAirtimePurchase = () => {
  const phone = (document.getElementById('airPhoneInput')?.value || '').trim();
  const detected = detectNigerianNetwork(phone);

  if (detected && detected !== airtimeNet) {
    const proceed = window.confirm(
      `⚠️ Network Mismatch Warning!\n\n` +
      `${phone} is normally a ${detected} number, but you selected ${airtimeNet}.\n\n` +
      `Tap OK ONLY if this number was ported to ${airtimeNet}. Otherwise tap Cancel.`
    );
    if (!proceed) return;
  }

  if (_origConfirmAir_P18) _origConfirmAir_P18();
};
// === PHASE 19: CLEAN WALLET CARD, UNCOVER 'WHY PRO?' & PHONE CLEAR/MY-LINE TOGGLE ===
function applyHomeAndInputPolish() {
  // 1. Hide 'Permanent Account COMING SOON' banner until DVA is actually provisioned
  const dvaBox = document.getElementById('dvaCardBox');
  if (dvaBox) {
    if (profile && profile.dva_account_number) {
      dvaBox.style.display = 'flex';
    } else {
      dvaBox.style.display = 'none';
    }
  }

  // 2. Lift floating Support button above PulsePro banner so 'Why Pro?' is uncovered
  const supBtn = document.getElementById('pulseSupportFab');
  if (supBtn) {
    supBtn.style.bottom = '148px';
  }

  // 3. Add 'Clear / My Line' quick button beside phone inputs in Data & Airtime modals
  ['phoneInput', 'airPhoneInput'].forEach((inpId) => {
    const inp = document.getElementById(inpId);
    if (!inp || inp.dataset.hasClearToggle === '1') return;
    inp.dataset.hasClearToggle = '1';

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:flex-end;gap:6px;margin:-4px 0 8px;';
    row.innerHTML = `
      <button type="button" data-action="myline" style="padding:4px 9px;border-radius:7px;background:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.35);color:#34d399;font-size:10px;font-weight:700;">📱 My Number</button>
      <button type="button" data-action="clear" style="padding:4px 9px;border-radius:7px;background:rgba(244,63,94,0.15);border:1px solid rgba(244,63,94,0.35);color:#fda4af;font-size:10px;font-weight:700;">✕ Clear</button>
    `;

    row.querySelector('[data-action="myline"]').onclick = () => {
      inp.value = profile?.phone || '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    };
    row.querySelector('[data-action="clear"]').onclick = () => {
      inp.value = '';
      inp.focus();
    };

    inp.after(row);
  });
}

setInterval(applyHomeAndInputPolish, 600);
// === PHASE 20: PAYSTACK DEPOSIT & MAX BALANCE GUARD (MIN ₦100 KEPT) ===
const _origPayWithPaystack_P20 = window.payWithPaystack;
window.payWithPaystack = async () => {
  const amount = Number(document.getElementById('fundAmountInput')?.value || 0);
  if (!amount || amount < 100) {
    return showToast('Enter at least ₦100');
  }

  showToast('⏳ Checking deposit limit...');
  const { data, error } = await supabase.rpc('check_deposit_limits', { p_amount: amount });

  if (error) {
    return showToast('❌ ' + error.message);
  }
  if (!data?.allowed) {
    return showToast('⚠️ ' + (data?.reason || 'Deposit exceeds limit'));
  }

  if (_origPayWithPaystack_P20) _origPayWithPaystack_P20();
};

// Display clear limit info inside the Add Money modal
const _origOpenFundModal_P20 = window.openFundModal;
window.openFundModal = () => {
  if (_origOpenFundModal_P20) _origOpenFundModal_P20();
  const modal = document.getElementById('fundModal');
  if (!modal) return;

  let note = document.getElementById('fundLimitNote');
  if (!note) {
    note = document.createElement('p');
    note.id = 'fundLimitNote';
    note.style.cssText = 'font-size:10.5px;color:#94a3b8;text-align:center;margin-top:8px;';
    const box = modal.querySelector('.modal-box') || modal.firstElementChild;
    if (box) box.appendChild(note);
  }
  const isPro = Boolean(profile?.is_pro);
  note.textContent = isPro
    ? '👑 PulsePro Limits: Min ₦100 • Max ₦15,000/deposit • ₦30,000/day • Max Balance ₦50,000'
    : 'Limits: Min ₦100 • Max ₦5,000/deposit • ₦10,000/day • Max Balance ₦15,000';
};
// === PHASE 21: STRICT 11-DIGIT PHONE CAP & AUTO-CLOSE KEYBOARD ===
const PHONE_INPUT_IDS = ['phoneInput', 'airPhoneInput', 'splitPhone1', 'splitPhone2', 'splitPhone3'];

function enforceElevenDigitPhones() {
  PHONE_INPUT_IDS.forEach((id) => {
    const inp = document.getElementById(id);
    if (!inp || inp.dataset.elevenCap === '1') return;
    inp.dataset.elevenCap = '1';
    inp.setAttribute('maxlength', '11');
    inp.setAttribute('inputmode', 'numeric');

    inp.addEventListener('input', () => {
      let digits = (inp.value || '').replace(/\D/g, '');
      // Handle pasted +234 / 234 numbers cleanly
      if (digits.startsWith('234') && digits.length >= 13) {
        digits = '0' + digits.slice(3);
      }
      if (digits.length > 11) {
        digits = digits.slice(0, 11);
      }
      if (inp.value !== digits) {
        inp.value = digits;
      }
      // Once all 11 digits are typed, close the phone keyboard to reveal plans
      if (digits.length === 11) {
        setTimeout(() => inp.blur(), 80);
      }
    });
  });
}

setInterval(enforceElevenDigitPhones, 600);
// === PHASE 22: SMART LAST-ORDER REBUY + 10-MIN DOUBLE-BUY GUARD + LOCK-SCREEN ALERTS ===

// 1. Lift Support button cleanly above PulsePro banner
setInterval(() => {
  const supBtn = document.getElementById('pulseSupportFab');
  if (supBtn) supBtn.style.bottom = '155px';
}, 500);

// 2. Smart Dynamic 1-Tap Rebuy (Reads user's actual last Data or Airtime purchase)
function getLastUserOrder() {
  if (!transactions || !transactions.length) return null;
  return transactions.find(t =>
    t.type === 'debit' &&
    t.title &&
    !t.title.includes('PulseSend') &&
    !t.title.includes('PulsePro') &&
    !t.title.includes('Vault') &&
    !t.title.includes('Admin')
  ) || null;
}

function updateSmartRebuyBanner() {
  const priceEl = document.getElementById('rebuyPriceText');
  const phoneEl = document.getElementById('rebuyPhoneText');
  if (!priceEl || !phoneEl) return;

  const card = priceEl.closest('.glass-card') || phoneEl.parentElement?.parentElement;
  const titleEl = card ? card.querySelector('p, div, span') : null;
  const actionBtn = card ? card.querySelector('button') : null;

  const lastOrder = getLastUserOrder();
  if (!lastOrder) {
    if (titleEl && titleEl.textContent.includes('1-Tap Rebuy')) {
      titleEl.textContent = '⚡ Quick Start: Instant Data & Airtime';
    }
    phoneEl.textContent = 'No recent order yet';
    priceEl.textContent = 'Tap to buy';
    if (actionBtn) {
      actionBtn.textContent = 'Start →';
      actionBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.openDataModal();
      };
    }
    return;
  }

  // Show actual last order details
  if (titleEl && (titleEl.textContent.includes('1-Tap Rebuy') || titleEl.textContent.includes('Quick Start'))) {
    titleEl.textContent = '⚡ 1-Tap Rebuy: ' + lastOrder.title;
  }
  const phoneMatch = (lastOrder.sub || '').match(/0\d{10}/);
  const targetPhone = phoneMatch ? phoneMatch[0] : (profile?.phone || '');
  phoneEl.textContent = targetPhone;
  priceEl.textContent = '₦' + Math.abs(Number(lastOrder.amount || 0)).toLocaleString();

  if (actionBtn) {
    actionBtn.textContent = 'Buy →';
    actionBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.quickRebuy();
    };
  }
}

setInterval(updateSmartRebuyBanner, 1000);

// 3. 10-Minute Duplicate Purchase Warning Helper
function checkRecentDuplicateOrder(targetPhone, amount) {
  if (!transactions || !transactions.length) return null;
  const tenMinsAgo = Date.now() - 10 * 60 * 1000;

  return transactions.find(t => {
    if (t.type !== 'debit' || !t.created_at) return false;
    const txTime = new Date(t.created_at).getTime();
    if (txTime < tenMinsAgo) return false;
    const sameAmt = Math.abs(Number(t.amount)) === Number(amount);
    const samePhone = (t.sub || '').includes(targetPhone) || targetPhone === profile?.phone;
    return sameAmt && samePhone;
  }) || null;
}

// Wrap executeVtuPurchase so every Data order (including 1-Tap Rebuy) checks for duplicates
const _origExecVtu_P22 = executeVtuPurchase;
executeVtuPurchase = async function (network, planId, planName, phone, price, pin) {
  const dup = checkRecentDuplicateOrder(phone, price);
  if (dup) {
    const minsAgo = Math.max(1, Math.round((Date.now() - new Date(dup.created_at).getTime()) / 60000));
    const ok = window.confirm(
      `⚠️ Duplicate Order Warning!\n\n` +
      `You already bought "${dup.title}" (₦${price}) for ${phone} about ${minsAgo} min(s) ago.\n\n` +
      `Tap OK ONLY if you want to buy it a second time.`
    );
    if (!ok) return;
  }
  return _origExecVtu_P22(network, planId, planName, phone, price, pin);
};

// Update quickRebuy to re-order the user's actual last bundle (or open Buy Data if none)
window.quickRebuy = async () => {
  const lastOrder = getLastUserOrder();
  if (!lastOrder) return window.openDataModal();

  if (!livePlans.length) await fetchLivePlans();
  const matchedPlan = (livePlans || []).find(p =>
    lastOrder.title.toLowerCase().includes(p.network.toLowerCase()) &&
    lastOrder.title.toLowerCase().includes(p.name.toLowerCase())
  );

  if (!matchedPlan) {
    showToast('Opening Buy Data to confirm your bundle...');
    return window.openDataModal();
  }

  const phoneMatch = (lastOrder.sub || '').match(/0\d{10}/);
  const targetPhone = phoneMatch ? phoneMatch[0] : profile.phone;
  const price = Number(profile?.is_pro ? matchedPlan.pro_price : matchedPlan.regular_price);

  if (Number(profile.balance) < price) return showToast('Insufficient wallet balance');

  requestPin(`1-Tap Rebuy: ${matchedPlan.network} ${matchedPlan.name} for ${targetPhone} (₦${price})`, async () => {
    const pin = document.getElementById('pinInput').value;
    await executeVtuPurchase(matchedPlan.network, matchedPlan.id, matchedPlan.name, targetPhone, price, pin);
  });
};

// 4. Lock-Screen Notification Permission & Sweet Promo Banner Trigger
window.enablePulseNotifications = async () => {
  if (!('Notification' in window)) {
    return showToast('Tap Chrome menu (⋮) → "Add to Home screen" to install PulsePay!');
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    showToast('🔔 Lock-screen alerts enabled!');
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification('⚡ PulsePay Alerts Active!', {
        body: `Hey ${(profile?.full_name || 'Boss').split(' ')[0]}, you'll now get instant receipts & Awoof data deals right here!`,
        icon: '/icon-192.png',
        badge: '/icon-192.png'
      });
    }
  } else {
    showToast('Enable notifications in Chrome site settings to get promo alerts.');
  }
};
// === PHASE 22B + 22C: STEADY SUPPORT BUTTON, SMART REBUY (DATA+AIRTIME) & AUTO-NOTIFICATIONS ===

// 1. Permanently lock Support button cleanly above 'Why Pro?' without shaking
(function fixSupportFabPosition() {
  const style = document.createElement('style');
  style.textContent = `
    #pulseSupportFab {
      bottom: 162px !important;
      right: 16px !important;
      transition: none !important;
    }
  `;
  document.head.appendChild(style);
})();

// 2. Clean, Non-Flickering Smart Rebuy (Supports BOTH Data & Airtime!)
const _origRenderUI_P22Final = renderUI;
renderUI = function () {
  _origRenderUI_P22Final();

  const priceEl = document.getElementById('rebuyPriceText');
  const phoneEl = document.getElementById('rebuyPhoneText');
  if (!priceEl || !phoneEl) return;

  const card = priceEl.closest('.glass-card') || phoneEl.parentElement?.parentElement;
  const titleEl = card ? card.querySelector('p') : null;
  const actionBtn = card ? card.querySelector('button') : null;

  const lastOrder = getLastUserOrder();
  if (!lastOrder) {
    if (titleEl) titleEl.textContent = '⚡ Quick Start: Instant Data & Airtime';
    phoneEl.textContent = 'No recent order yet';
    priceEl.textContent = 'Tap to buy';
    if (actionBtn) {
      actionBtn.textContent = 'Start →';
      actionBtn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); window.openDataModal(); };
    }
    return;
  }

  const phoneMatch = (lastOrder.sub || '').match(/0\d{10}/);
  const targetPhone = phoneMatch ? phoneMatch[0] : (profile?.phone || '');
  const amt = Math.abs(Number(lastOrder.amount || 0));

  if (titleEl) titleEl.textContent = '⚡ 1-Tap Rebuy: ' + lastOrder.title;
  phoneEl.textContent = targetPhone;
  priceEl.textContent = '₦' + amt.toLocaleString();

  if (actionBtn) {
    actionBtn.textContent = 'Buy →';
    actionBtn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); window.quickRebuy(); };
  }
};

// 3. Smart quickRebuy that handles BOTH Airtime & Data orders
window.quickRebuy = async () => {
  const lastOrder = getLastUserOrder();
  if (!lastOrder) return window.openDataModal();

  const phoneMatch = (lastOrder.sub || '').match(/0\d{10}/);
  const targetPhone = phoneMatch ? phoneMatch[0] : profile?.phone;
  const amt = Math.abs(Number(lastOrder.amount || 0));

  // Case A: Last order was Airtime (e.g. "MTN ₦50 Airtime")
  if (lastOrder.title.toLowerCase().includes('airtime')) {
    const netMatch = ['MTN', 'Airtel', 'Glo', '9mobile'].find(n =>
      lastOrder.title.toLowerCase().includes(n.toLowerCase())
    ) || 'MTN';

    if (Number(profile?.balance || 0) < amt) return showToast('Insufficient wallet balance');

    if (typeof window.openAirtimeModal === 'function') window.openAirtimeModal();
    setTimeout(() => {
      if (typeof window.pickAirNet === 'function') window.pickAirNet(netMatch);
      const pInp = document.getElementById('airPhoneInput');
      const aInp = document.getElementById('airAmountInput');
      if (pInp) pInp.value = targetPhone;
      if (aInp) aInp.value = amt;
    }, 100);
    return;
  }

  // Case B: Last order was a Data Bundle
  if (!livePlans.length) await fetchLivePlans();
  const matchedPlan = (livePlans || []).find(p =>
    lastOrder.title.toLowerCase().includes(p.network.toLowerCase()) &&
    lastOrder.title.toLowerCase().includes(p.name.toLowerCase())
  );

  if (!matchedPlan) {
    showToast('Opening Buy Data to confirm your bundle...');
    return window.openDataModal();
  }

  const price = Number(profile?.is_pro ? matchedPlan.pro_price : matchedPlan.regular_price);
  if (Number(profile?.balance || 0) < price) return showToast('Insufficient wallet balance');

  requestPin(`1-Tap Rebuy: ${matchedPlan.network} ${matchedPlan.name} for ${targetPhone} (₦${price})`, async () => {
    const pin = document.getElementById('pinInput').value;
    await executeVtuPurchase(matchedPlan.network, matchedPlan.id, matchedPlan.name, targetPhone, price, pin);
  });
};

// 4. Automatically prompt for Lock-Screen Notifications once after login (on first tap)
function setupAutoNotificationPrompt() {
  if (!('Notification' in window)) return;
  if (Notification.permission !== 'default') return;
  if (localStorage.getItem('pulse_notif_prompted') === '1') return;

  const triggerOnce = async () => {
    if (!currentUser) return;
    localStorage.setItem('pulse_notif_prompted', '1');

    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted' && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        reg.showNotification('⚡ PulsePay Alerts Enabled!', {
          body: `Welcome ${(profile?.full_name || '').split(' ')[0] || 'back'}! You'll get instant receipts & Awoof data deals right on your lock screen.`,
          icon: '/icon-192.png',
          badge: '/icon-192.png'
        });
      }
    } catch (_) {}
  };

  document.addEventListener('click', triggerOnce, { once: true });
}

setTimeout(setupAutoNotificationPrompt, 1500);

// 5. Helper to push real lock-screen notifications when orders or PulseSend complete
window.sendPulseLockScreenAlert = async (title, body) => {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png'
    });
  } catch (_) {}
};
// === PHASE 22D: STOP REBUY PRICE FLICKER (₦890 <-> ₦50) ===
updateSmartRebuyBanner = function () {}; // Disable the 1-second loop from Phase 22

const _origRenderUI_NoFlicker = renderUI;
renderUI = function () {
  _origRenderUI_NoFlicker();
  const lastOrder = getLastUserOrder();
  const priceEl = document.getElementById('rebuyPriceText');
  const phoneEl = document.getElementById('rebuyPhoneText');
  if (!priceEl || !phoneEl) return;

  if (lastOrder) {
    const phoneMatch = (lastOrder.sub || '').match(/0\d{10}/);
    phoneEl.textContent = phoneMatch ? phoneMatch[0] : (profile?.phone || '');
    priceEl.textContent = '₦' + Math.abs(Number(lastOrder.amount || 0)).toLocaleString();
  } else {
    phoneEl.textContent = 'No recent order yet';
    priceEl.textContent = 'Tap to buy';
  }
};
// === PHASE 22E: ZERO-FLICKER LOCK ON REBUY PRICE (MUTATION OBSERVER) ===
(function lockRebuyPriceZeroFlicker() {
  let applying = false;

  function syncRebuyOnce() {
    if (applying) return;
    const priceEl = document.getElementById('rebuyPriceText');
    const phoneEl = document.getElementById('rebuyPhoneText');
    if (!priceEl || !phoneEl) return;

    const lastOrder = typeof getLastUserOrder === 'function' ? getLastUserOrder() : null;
    const targetPrice = lastOrder
      ? '₦' + Math.abs(Number(lastOrder.amount || 0)).toLocaleString()
      : 'Tap to buy';
    const phoneMatch = lastOrder ? (lastOrder.sub || '').match(/0\d{10}/) : null;
    const targetPhone = lastOrder
      ? (phoneMatch ? phoneMatch[0] : (profile?.phone || ''))
      : 'No recent order yet';

    applying = true;
    if (priceEl.textContent !== targetPrice) priceEl.textContent = targetPrice;
    if (phoneEl.textContent !== targetPhone) phoneEl.textContent = targetPhone;
    applying = false;
  }

  const attachObserver = setInterval(() => {
    const priceEl = document.getElementById('rebuyPriceText');
    if (!priceEl) return;
    clearInterval(attachObserver);
    syncRebuyOnce();

    const obs = new MutationObserver(() => syncRebuyOnce());
    obs.observe(priceEl, { childList: true, characterData: true, subtree: true });
  }, 300);
})();
    // === TEMPORARY HELPER: GENERATE & DOWNLOAD icon-192.png & icon-512.png ===
window.downloadPulseIcons = () => {
  [192, 512].forEach((size) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    // Dark background
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, size, size);

    // Emerald green rounded border
    const pad = size * 0.06;
    const rad = size * 0.18;
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = size * 0.04;
    ctx.beginPath();
    ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, rad);
    ctx.stroke();

    // Green lightning bolt
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(size * 0.55, size * 0.18);
    ctx.lineTo(size * 0.28, size * 0.55);
    ctx.lineTo(size * 0.48, size * 0.55);
    ctx.lineTo(size * 0.44, size * 0.82);
    ctx.lineTo(size * 0.72, size * 0.45);
    ctx.lineTo(size * 0.52, size * 0.45);
    ctx.closePath();
    ctx.fill();

    // Trigger PNG download
    const a = document.createElement('a');
    a.download = `icon-${size}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  });
};
// === PHASE 24: ELIMINATE LOGIN FLASH ON REFRESH + LOGIN SCREEN .APK DOWNLOAD BUTTON ===

// 1. Smooth Splash Cover while Supabase checks active session (prevents 1-sec login screen flash)
(function preventLoginFlash() {
  const authScreen = document.getElementById('authScreen') || document.querySelector('#authBox')?.parentElement;
  const mainApp = document.getElementById('mainApp');
  if (!authScreen || !mainApp) return;

  // Hide authScreen briefly while checking saved session
  authScreen.style.opacity = '0';
  authScreen.style.transition = 'opacity 0.2s ease';

  const revealTimer = setInterval(() => {
    const isLoggedIn = !mainApp.classList.contains('hidden');
    if (isLoggedIn) {
      authScreen.style.opacity = '1';
      clearInterval(revealTimer);
    }
  }, 100);

  // If user is genuinely logged out after 900ms, fade in the Login screen cleanly
  setTimeout(() => {
    clearInterval(revealTimer);
    authScreen.style.opacity = '1';
  }, 900);
})();

// 2. Add '📲 Download Android App (.apk)' button right below the Log In button
function injectApkDownloadButton() {
  const loginBtn = Array.from(document.querySelectorAll('button')).find(
    b => b.textContent && b.textContent.trim() === 'Log In' && b.type !== 'button'
  ) || document.getElementById('authSubmitBtn');

  if (!loginBtn || document.getElementById('downloadApkLoginBtn')) return;

  // Hide download button if user is ALREADY running the installed full-screen app
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) return;

  const wrap = document.createElement('div');
  wrap.id = 'downloadApkLoginBtn';
  wrap.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.08);text-align:center;';
  wrap.innerHTML = `
    <a href="/PulsePay.apk" download="PulsePay.apk" style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:11px 14px;border-radius:12px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.4);color:#34d399;font-size:12.5px;font-weight:800;text-decoration:none;">
      📲 Download Android App (.apk)
    </a>
    <p style="font-size:10px;color:#64748b;margin-top:5px;">Direct install (1.8 MB) • No Play Store required</p>
  `;

  const formCard = loginBtn.closest('form') || loginBtn.parentElement;
  if (formCard) {
    formCard.appendChild(wrap);
  }
}

setTimeout(injectApkDownloadButton, 400);
// === PHASE 24B: MOVE .APK DOWNLOAD BELOW SUBMIT BUTTON + FULL-SCREEN SPLASH COVER ===

// 1. Full-screen splash overlay so refreshing while logged in NEVER flashes the login screen
(function showInstantSessionSplash() {
  if (document.getElementById('pulseSessionSplash')) return;
  const splash = document.createElement('div');
  splash.id = 'pulseSessionSplash';
  splash.style.cssText = 'position:fixed;inset:0;background:#090d16;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:9999;transition:opacity 0.25s ease;';
  splash.innerHTML = `
    <div style="width:54px;height:54px;border-radius:16px;background:rgba(16,185,129,0.15);border:1.5px solid #10b981;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:900;color:#10b981;margin-bottom:10px;">⚡</div>
    <p style="font-size:16px;font-weight:800;color:#fff;">PulsePay</p>
  `;
  document.body.appendChild(splash);

  const hideSplash = () => {
    splash.style.opacity = '0';
    setTimeout(() => splash.remove(), 260);
  };

  const checkTimer = setInterval(() => {
    const mainApp = document.getElementById('mainApp');
    if (mainApp && !mainApp.classList.contains('hidden')) {
      clearInterval(checkTimer);
      hideSplash();
    }
  }, 80);

  setTimeout(() => {
    clearInterval(checkTimer);
    hideSplash();
  }, 1200);
})();

// 2. Move '📲 Download Android App (.apk)' cleanly below the bottom green Log In submit button
function placeApkButtonAtBottom() {
  const oldWrap = document.getElementById('downloadApkLoginBtn');
  if (oldWrap) oldWrap.remove();

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) return;

  // Target the LAST 'Log In' button on the screen (the big green submit button)
  const allLoginBtns = Array.from(document.querySelectorAll('button')).filter(
    b => b.textContent && b.textContent.trim() === 'Log In'
  );
  const submitBtn = allLoginBtns[allLoginBtns.length - 1];
  if (!submitBtn) return;

  const wrap = document.createElement('div');
  wrap.id = 'downloadApkLoginBtn';
  wrap.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.08);text-align:center;width:100%;';
  wrap.innerHTML = `
    <a href="/PulsePay.apk" download="PulsePay.apk" style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px 14px;border-radius:12px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.4);color:#34d399;font-size:13px;font-weight:800;text-decoration:none;">
      📲 Download Android App (.apk)
    </a>
    <p style="font-size:10.5px;color:#64748b;margin-top:6px;">Direct install (1.08 MB) • No Play Store required</p>
  `;

  submitBtn.after(wrap);
}

setTimeout(placeApkButtonAtBottom, 450);
// === PHASE 24C: WAIT FOR SUPABASE SESSION BEFORE HIDING SPLASH ===
(function lockSplashUntilSessionChecked() {
  const splash = document.getElementById('pulseSessionSplash');
  if (!splash) return;

  // Keep splash visible until Supabase finishes checking saved login
  supabase.auth.getSession().then(({ data }) => {
    if (data?.session) {
      // User is logged in: wait until mainApp is visible, then fade splash out smoothly
      const waitHome = setInterval(() => {
        const mainApp = document.getElementById('mainApp');
        if (mainApp && !mainApp.classList.contains('hidden')) {
          clearInterval(waitHome);
          splash.style.opacity = '0';
          setTimeout(() => splash.remove(), 250);
        }
      }, 60);
      setTimeout(() => { clearInterval(waitHome); splash.remove(); }, 3500);
    } else {
      // Genuinely logged out: reveal Login screen immediately
      splash.style.opacity = '0';
      setTimeout(() => splash.remove(), 220);
    }
  }).catch(() => {
    splash.remove();
  });
})();
// === PHASE 24D: DISMISS INSTANT BOOT SPLASH AFTER SESSION CHECK ===
(function dismissInstantBootSplash() {
  const boot = document.getElementById('instantBootSplash');
  if (!boot) return;
  const oldSplash = document.getElementById('pulseSessionSplash');
  if (oldSplash) oldSplash.remove();

  const closeBoot = () => {
    boot.style.opacity = '0';
    setTimeout(() => boot.remove(), 220);
  };

  supabase.auth.getSession().then(({ data }) => {
    if (data?.session) {
      const waitHome = setInterval(() => {
        const mainApp = document.getElementById('mainApp');
        if (mainApp && !mainApp.classList.contains('hidden')) {
          clearInterval(waitHome);
          closeBoot();
        }
      }, 50);
      setTimeout(() => { clearInterval(waitHome); closeBoot(); }, 3500);
    } else {
      closeBoot();
    }
  }).catch(closeBoot);
})();
// === PHASE 25: SMART IPHONE (iOS) VS ANDROID INSTALL BUTTON ON LOGIN ===
setTimeout(() => {
  const wrap = document.getElementById('downloadApkLoginBtn');
  if (!wrap) return;

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  if (!isIOS) return;

  wrap.innerHTML = `
    <button type="button" onclick="alert('📲 Install PulsePay on iPhone:\\n\\n1. Open this link in Safari\\n2. Tap the Share icon (⬆️) at the bottom\\n3. Scroll down & tap \"Add to Home Screen\"')" style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px 14px;border-radius:12px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.4);color:#34d399;font-size:13px;font-weight:800;cursor:pointer;">
      🍎 Install PulsePay on iPhone
    </button>
    <p style="font-size:10.5px;color:#64748b;margin-top:6px;">Works full-screen via Safari • No App Store needed</p>
  `;
}, 600);
// === PHASE 26: COMPLETE TWO-TONE CYAN + EMERALD BRAND ALIGNMENT (LOGIN, SIGN UP & ICONS) ===
(function applyTwoToneBrand() {
  const authScreen = document.getElementById('authScreen');
  if (!authScreen) return;

  // 1. Upgrade top 'P' badge to glowing Cyan -> Emerald two-tone
  const logoBox = Array.from(authScreen.querySelectorAll('div')).find(
    d => d.textContent && d.textContent.trim() === 'P' && d.children.length === 0
  );
  if (logoBox) {
    logoBox.style.background = 'linear-gradient(135deg, rgba(6,182,212,0.18), rgba(16,185,129,0.18))';
    logoBox.style.border = '1.5px solid #06b6d4';
    logoBox.style.boxShadow = '0 0 18px rgba(6,182,212,0.28)';
    logoBox.innerHTML = `<span style="background:linear-gradient(135deg,#22d3ee,#10b981);-webkit-background-clip:text;-webkit-text-fill-color:transparent;font-weight:900;">P</span>`;
  }

  // 2. Apply Cyan -> Emerald gradient to BOTH Log In and Sign Up submit buttons
  authScreen.querySelectorAll('button').forEach((btn) => {
    const txt = (btn.textContent || '').trim();
    if ((txt === 'Log In' || txt === 'Create Account' || txt === 'Sign Up') && btn.classList.contains('pro-gradient')) {
      btn.style.background = 'linear-gradient(135deg, #06b6d4, #10b981)';
      btn.style.color = '#042f2e';
      btn.style.fontWeight = '900';
    }
  });
})();
// =========================================================
// PHASE 27: BACKGROUND VAPID WEB PUSH + ADMIN BROADCAST UI
// =========================================================
const VAPID_PUBLIC_KEY = 'BLAGU3PaECC6VQqUXxNRhmtqyNB9UwjXYSegHTle1d0SXgxomKMCm83Jz3qHR0gnjC7lsLhWI2L9O3q6_AAnX5I';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

window.registerPulseWebPush = async (interactive = false) => {
  try {
    if (!currentUser) {
      if (interactive) showToast('Please log in first');
      return false;
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      if (interactive) showToast('Push alerts not supported on this browser');
      return false;
    }

    if (interactive) showToast('⏳ Checking notification permission...');
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
      if (interactive) showToast('⚠️ Blocked: Allow Notifications in Chrome site settings');
      return false;
    }

    if (interactive) showToast('⏳ Connecting Service Worker...');
    // Ensure /sw.js is registered even if index.html didn't register it yet
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      reg = await navigator.serviceWorker.register('/sw.js');
    }
    // Wait up to 4 seconds for active worker so it never hangs silently
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolve) => setTimeout(resolve, 4000))
    ]);

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const subJson = sub.toJSON();
    if (!subJson?.endpoint || !subJson?.keys?.p256dh || !subJson?.keys?.auth) {
      if (interactive) showToast('❌ Browser returned incomplete push keys');
      return false;
    }

    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: currentUser.id,
        endpoint: subJson.endpoint,
        p256dh: subJson.keys.p256dh,
        auth: subJson.keys.auth,
        user_agent: navigator.userAgent.slice(0, 180),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    );

    if (error) {
      if (interactive) showToast('❌ DB Save Error: ' + error.message);
      return false;
    }

    if (interactive) showToast('🔔 Device synced for lock-screen alerts!');
    return true;
  } catch (err) {
    if (interactive) showToast('❌ Push Error: ' + (err?.message || 'Try again'));
    return false;
  }
};

(function initAutoVapidPush() {
  let attempted = false;
  const runOnce = () => {
    if (attempted || !currentUser) return;
    attempted = true;
    window.registerPulseWebPush(false);
  };
  setTimeout(runOnce, 2000);
  document.addEventListener('click', runOnce, { once: true });
})();

window.enablePulseNotifications = () => window.registerPulseWebPush(true);

function injectAdminBroadcastUI() {
  const modalBox = document.querySelector('#adminModal .modal-box');
  if (!modalBox || document.getElementById('admPushBroadcastBox')) return;

  const box = document.createElement('div');
  box.id = 'admPushBroadcastBox';
  box.style.cssText = 'background:#090d16;border:1px solid rgba(6,182,212,0.35);border-radius:14px;padding:12px;margin-bottom:14px;';
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
      <p style="font-size:12px;font-weight:800;color:#22d3ee;">📣 Lock-Screen Push Broadcast</p>
      <span id="admPushSubCount" style="font-size:10px;color:#34d399;font-weight:700;">0 device(s)</span>
    </div>
    <input id="admPushTitle" placeholder="Alert Title (e.g. 🔥 MTN 1GB Awoof Drop!)" style="margin:0 0 6px;padding:8px 10px;font-size:12px;width:100%;" />
    <input id="admPushMsg" placeholder="Message (e.g. Grab 1GB SME at wholesale rate right now!)" style="margin:0 0 8px;padding:8px 10px;font-size:12px;width:100%;" />
    <div style="display:flex;gap:6px;">
      <button type="button" onclick="registerPulseWebPush(true).then(refreshPushDeviceCount)" style="flex:1;padding:8px;border-radius:9px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#cbd5e1;font-size:11px;font-weight:700;">🔔 Sync My Device</button>
      <button type="button" onclick="sendAdminPushBroadcast(false)" style="flex:1;padding:8px;border-radius:9px;background:rgba(16,185,129,0.18);border:1px solid #10b981;color:#34d399;font-size:11px;font-weight:700;">🧪 Test Me</button>
      <button type="button" onclick="sendAdminPushBroadcast(true)" class="pro-gradient" style="flex:1.2;padding:8px;border-radius:9px;border:none;color:#fff;font-size:11px;font-weight:800;">🚀 Send All</button>
    </div>
  `;

  const lookupSection = document.getElementById('admUserLookupSection');
  if (lookupSection) {
    lookupSection.after(box);
  } else {
    modalBox.insertBefore(box, modalBox.children[2] || null);
  }

  window.refreshPushDeviceCount();
}

window.refreshPushDeviceCount = async () => {
  const el = document.getElementById('admPushSubCount');
  if (!el) return;
  const { count, error } = await supabase
    .from('push_subscriptions')
    .select('*', { count: 'exact', head: true });
  el.textContent = error ? 'Ready' : `${count || 0} device(s) subscribed`;
};

window.sendAdminPushBroadcast = async (isBroadcast) => {
  const title = (document.getElementById('admPushTitle')?.value || '').trim();
  const message = (document.getElementById('admPushMsg')?.value || '').trim();
  if (!title || !message) return showToast('Enter both Alert Title and Message');

  if (isBroadcast) {
    const ok = window.confirm(`Send lock-screen notification to ALL subscribed users?\n\nTitle: ${title}\nMessage: ${message}`);
    if (!ok) return;
  }

  showToast(isBroadcast ? '⏳ Broadcasting to all devices...' : '⏳ Sending test push to your phone...');
  const { data, error } = await supabase.functions.invoke('send-push', {
    body: {
      title,
      message,
      url: '/',
      broadcast: isBroadcast,
    },
  });

  if (error || !data?.success) {
    let msg = data?.error || error?.message || 'Push failed';
    try {
      if (error?.context) {
        const errBody = await error.context.json();
        if (errBody?.error) msg = errBody.error;
      }
    } catch (_) {}
    return showToast('❌ ' + msg);
  }

  if (isBroadcast) {
    document.getElementById('admPushTitle').value = '';
    document.getElementById('admPushMsg').value = '';
  }
  showToast(`🎉 Push delivered to ${data.sent || 0} device(s)!`);
  window.refreshPushDeviceCount();
};

setInterval(injectAdminBroadcastUI, 900);
// =========================================================
// PHASE 27B: AUTOMATIC TRANSACTION LOCK-SCREEN PUSH ALERTS
// =========================================================
window.triggerTxPush = async (title, message, targetUserId = null) => {
  try {
    if (!currentUser || !title || !message) return;
    await supabase.functions.invoke('send-push', {
      body: {
        title,
        message,
        url: '/',
        targetUserId: targetUserId || currentUser.id,
        broadcast: false,
      },
    });
  } catch (_) {
    // Silent fail so live transactions are never impacted
  }
};

// Listen to new completed transactions in real time & push lock-screen alerts
(function initRealtimeTxPush() {
  const seenTxIds = new Set();

  const attachWatcher = () => {
    if (!currentUser || window._pulseTxPushChannel) return;

    window._pulseTxPushChannel = supabase
      .channel('pulse-tx-push-' + currentUser.id)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'transactions',
          filter: 'user_id=eq.' + currentUser.id,
        },
        (payload) => {
          const tx = payload.new;
          if (!tx || (tx.id && seenTxIds.has(tx.id))) return;
          if (tx.id) seenTxIds.add(tx.id);

          const amt = '₦' + Number(tx.amount || 0).toLocaleString();
          const type = (tx.type || '').toLowerCase();
          const desc = tx.description || tx.plan_name || tx.network || 'Wallet activity';

          if (type.includes('deposit') || type.includes('fund') || type.includes('credit')) {
            window.triggerTxPush('💰 Wallet Funded!', `${amt} has been added to your PulsePay wallet.`);
          } else if (type.includes('p2p_in') || type.includes('transfer_in') || type.includes('received')) {
            window.triggerTxPush('💸 Money Received!', `You received ${amt} (${desc}).`);
          } else if (type.includes('p2p') || type.includes('transfer')) {
            window.triggerTxPush('✅ Transfer Sent', `You sent ${amt} (${desc}).`);
          } else if (type.includes('data') || type.includes('airtime') || type.includes('vtu')) {
            window.triggerTxPush('⚡ VTU Delivered!', `${desc} (${amt}) completed successfully.`);
          } else if (type.includes('bill') || type.includes('electric') || type.includes('cable')) {
            window.triggerTxPush('🧾 Bill Paid!', `${desc} (${amt}) confirmed.`);
          }
        }
      )
      .subscribe();
  };

  setInterval(attachWatcher, 2000);
})();
// =========================================================
// PHASE 27C: CATCH-ALL TRANSACTION PUSH + RECHARGE CARD SUPPORT
// =========================================================
(function upgradeTxPushCatchAll() {
  const seenIds = new Set();

  const attachCatchAll = () => {
    if (!currentUser || window._pulseCatchAllPush) return;
    window._pulseCatchAllPush = supabase
      .channel('pulse-catchall-push-' + currentUser.id)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'transactions',
          filter: 'user_id=eq.' + currentUser.id,
        },
        (payload) => {
          const tx = payload.new;
          if (!tx || (tx.id && seenIds.has(tx.id))) return;
          if (tx.id) seenIds.add(tx.id);

          const amt = '₦' + Number(tx.amount || 0).toLocaleString();
          const type = (tx.type || '').toLowerCase();
          const desc = tx.description || tx.plan_name || tx.network || 'Transaction';

          // Catch recharge cards, airtime, or any debit not matched earlier
          if (type.includes('card') || type.includes('pin') || type.includes('recharge')) {
            window.triggerTxPush('💳 Recharge Card Ready!', `${desc} (${amt}) is ready in your history.`);
          } else if (
            !type.includes('deposit') &&
            !type.includes('fund') &&
            !type.includes('credit') &&
            !type.includes('p2p') &&
            !type.includes('transfer') &&
            !type.includes('data') &&
            !type.includes('airtime') &&
            !type.includes('vtu') &&
            !type.includes('bill') &&
            !type.includes('electric') &&
            !type.includes('cable')
          ) {
            window.triggerTxPush('🔔 PulsePay Receipt', `${desc} (${amt}) completed.`);
          }
        }
      )
      .subscribe();
  };

  setInterval(attachCatchAll, 2000);
})();
// =========================================================
// PHASE 28: STRICT SIGN-UP VALIDATION & UX UPGRADE (FIXED)
// =========================================================
(function upgradePulseSignUp() {
  function normalizeNgPhone(raw) {
    let digits = (raw || '').replace(/\D/g, '');
    if (digits.startsWith('234') && digits.length === 13) {
      digits = '0' + digits.slice(3);
    }
    return digits;
  }

  function enhanceSignUpFields() {
    const inputs = Array.from(document.querySelectorAll('input')).filter(
      (el) => el.offsetParent !== null
    );
    const nameInput = inputs.find((el) => /full name/i.test(el.placeholder || ''));
    const phoneInput = inputs.find((el) => /phone/i.test(el.placeholder || ''));
    const pinInput = inputs.find((el) => /pin/i.test(el.placeholder || ''));
    const emailInput = inputs.find((el) => /email/i.test(el.placeholder || ''));
    const passInput = inputs.find((el) => /password/i.test(el.placeholder || ''));
    const submitBtn = Array.from(document.querySelectorAll('button')).find(
      (b) => /create free account/i.test(b.textContent || '') && b.offsetParent !== null
    );

    if (!submitBtn || submitBtn.dataset.p28Fixed) return;
    submitBtn.dataset.p28Fixed = '1';

    if (phoneInput) {
      phoneInput.setAttribute('inputmode', 'tel');
      phoneInput.setAttribute('maxlength', '14');
      phoneInput.addEventListener('blur', () => {
        const clean = normalizeNgPhone(phoneInput.value);
        if (clean.length === 11) phoneInput.value = clean;
      });
    }

    if (pinInput) {
      pinInput.setAttribute('inputmode', 'numeric');
      pinInput.setAttribute('maxlength', '4');
      pinInput.addEventListener('input', () => {
        pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 4);
      });
    }

    // Add Show/Hide toggle on the actual Password field
    if (passInput && !passInput.dataset.eyeAdded) {
      passInput.dataset.eyeAdded = '1';
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:relative;width:100%;';
      passInput.parentNode.insertBefore(wrap, passInput);
      wrap.appendChild(passInput);

      const eyeBtn = document.createElement('button');
      eyeBtn.type = 'button';
      eyeBtn.textContent = 'Show';
      eyeBtn.style.cssText =
        'position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;color:#22d3ee;font-size:11px;font-weight:700;cursor:pointer;padding:4px;';
      eyeBtn.onclick = () => {
        const isHidden = passInput.type === 'password';
        passInput.type = isHidden ? 'text' : 'password';
        eyeBtn.textContent = isHidden ? 'Hide' : 'Show';
      };
      wrap.appendChild(eyeBtn);
    }

    submitBtn.addEventListener(
      'click',
      (e) => {
        const fullName = (nameInput?.value || '').trim().replace(/\s+/g, ' ');
        const phone = normalizeNgPhone(phoneInput?.value || '');
        const pin = (pinInput?.value || '').trim();
        const email = (emailInput?.value || '').trim();
        const password = passInput?.value || '';

        const nameParts = fullName.split(' ').filter((p) => p.length >= 2);
        if (nameParts.length < 2) {
          e.stopImmediatePropagation();
          e.preventDefault();
          nameInput?.focus();
          return showToast('⚠️ Enter your Full Name (First & Last name)');
        }

        if (!/^0(70|80|81|90|91)\d{8}$/.test(phone)) {
          e.stopImmediatePropagation();
          e.preventDefault();
          phoneInput?.focus();
          return showToast('⚠️ Enter a valid 11-digit Nigerian phone number');
        }
        if (phoneInput) phoneInput.value = phone;

        if (!/^\d{4}$/.test(pin)) {
          e.stopImmediatePropagation();
          e.preventDefault();
          pinInput?.focus();
          return showToast('⚠️ Create a 4-digit numeric Transaction PIN');
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          e.stopImmediatePropagation();
          e.preventDefault();
          emailInput?.focus();
          return showToast('⚠️ Enter a valid email address');
        }

        if (password.length < 6) {
          e.stopImmediatePropagation();
          e.preventDefault();
          passInput?.focus();
          return showToast('⚠️ Password must be at least 6 characters');
        }
      },
      true
    );
  }

  setInterval(enhanceSignUpFields, 700);
})();
// =========================================================
// PHASE 29A: FRIENDLY OFFLINE TOAST + LOGIN PASSWORD TOGGLE
// =========================================================
(function polishOfflineAndLogin() {
  // 1. Replace raw "Failed to fetch" toast with a user-friendly offline message
  if (typeof window.showToast === 'function' && !window.showToast._p29Wrapped) {
    const origToast = window.showToast;
    window.showToast = function (msg, ...rest) {
      const text = String(msg || '');
      if (/failed to fetch|networkerror|load failed/i.test(text)) {
        return origToast('📡 You are offline — turn on mobile data to connect', ...rest);
      }
      return origToast(msg, ...rest);
    };
    window.showToast._p29Wrapped = true;
  }

  // 2. Add Show/Hide toggle to Log In password field too
  setInterval(() => {
    const passInput = Array.from(document.querySelectorAll('input[type="password"]')).find(
      (el) => el.offsetParent !== null && !el.dataset.eyeAdded
    );
    if (!passInput) return;
    passInput.dataset.eyeAdded = '1';

    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;width:100%;';
    passInput.parentNode.insertBefore(wrap, passInput);
    wrap.appendChild(passInput);

    const eyeBtn = document.createElement('button');
    eyeBtn.type = 'button';
    eyeBtn.textContent = 'Show';
    eyeBtn.style.cssText =
      'position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;color:#22d3ee;font-size:11px;font-weight:700;cursor:pointer;padding:4px;';
    eyeBtn.onclick = () => {
      const isHidden = passInput.type === 'password';
      passInput.type = isHidden ? 'text' : 'password';
      eyeBtn.textContent = isHidden ? 'Hide' : 'Show';
    };
    wrap.appendChild(eyeBtn);
  }, 700);
})();
// =========================================================
// PHASE 29B: OFFLINE DASHBOARD SESSION PERSISTENCE
// =========================================================
(function keepDashboardAliveOffline() {
  const SNAP_KEY = 'pulsepay_offline_snapshot_v1';

  // 1. Continuously snapshot dashboard info while online & logged in
  setInterval(() => {
    if (!navigator.onLine || !currentUser) return;
    const dash = document.getElementById('dashboardSection') || document.getElementById('appSection');
    if (!dash || dash.classList.contains('hidden')) return;

    const balEl = document.getElementById('walletBalance') || document.getElementById('userBalance');
    const nameEl = document.getElementById('userNameDisplay') || document.getElementById('greetingName');
    localStorage.setItem(
      SNAP_KEY,
      JSON.stringify({
        uid: currentUser.id,
        email: currentUser.email,
        balanceText: balEl ? balEl.textContent : null,
        nameText: nameEl ? nameEl.textContent : null,
        savedAt: Date.now()
      })
    );
  }, 2500);

  // 2. If offline on load/refresh, keep user on Dashboard with cached balance instead of Log In
  async function restoreOfflineDashboard() {
    if (navigator.onLine) return;
    const raw = localStorage.getItem(SNAP_KEY);
    if (!raw) return;

    try {
      const snap = JSON.parse(raw);
      const { data } = await supabase.auth.getSession();
      const sessionUser = data?.session?.user || { id: snap.uid, email: snap.email };
      if (!sessionUser?.email) return;

      window.currentUser = sessionUser;

      const authBox = document.getElementById('authSection') || document.getElementById('loginSection');
      const dash = document.getElementById('dashboardSection') || document.getElementById('appSection');
      if (authBox) authBox.classList.add('hidden');
      if (dash) dash.classList.remove('hidden');

      const balEl = document.getElementById('walletBalance') || document.getElementById('userBalance');
      const nameEl = document.getElementById('userNameDisplay') || document.getElementById('greetingName');
      if (balEl && snap.balanceText) balEl.textContent = snap.balanceText;
      if (nameEl && snap.nameText) nameEl.textContent = snap.nameText;

      if (!document.getElementById('pulseOfflineBanner')) {
        const banner = document.createElement('div');
        banner.id = 'pulseOfflineBanner';
        banner.style.cssText =
          'background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.45);color:#fbbf24;font-size:11px;font-weight:700;text-align:center;padding:7px 12px;border-radius:10px;margin:8px 14px;';
        banner.textContent = '📡 Offline Mode — Showing last synced balance';
        (dash || document.body).prepend(banner);
      }
    } catch (_) {}
  }

  setTimeout(restoreOfflineDashboard, 400);
  setTimeout(restoreOfflineDashboard, 1300);

  // 3. Auto-sync live balance the moment mobile data/Wi-Fi returns
  window.addEventListener('online', () => {
    const banner = document.getElementById('pulseOfflineBanner');
    if (banner) banner.remove();
    showToast('🟢 Back online — syncing wallet...');
    if (typeof loadDashboard === 'function') loadDashboard();
    else window.location.reload();
  });
})();
// =========================================================
// PHASE 30A: CLEAN USER ERRORS & OFFLINE DASHBOARD GUARD
// =========================================================
(function initPhase30PartA() {
  function sanitizeUserMessage(rawMsg) {
    const text = String(rawMsg || '');
    if (!navigator.onLine || /edge function|failed to fetch|networkerror|load failed/i.test(text)) {
      return '📡 No internet connection. Turn on mobile data to complete this transaction.';
    }
    if (/clubk|clubkonnect|insufficient.*(api|vendor|merchant|pool|reseller)|low.*api/i.test(text)) {
      return '⚠️ Service temporarily unavailable due to high demand. Your wallet was not charged.';
    }
    if (/non-2xx|internal server error/i.test(text)) {
      return '⚠️ Unable to process right now. Please try again shortly.';
    }
    return text;
  }

  if (typeof window.showToast === 'function' && !window.showToast._p30Clean) {
    const prevToast = window.showToast;
    window.showToast = function (msg) {
      const rest = Array.prototype.slice.call(arguments, 1);
      return prevToast.apply(this, [sanitizeUserMessage(msg)].concat(rest));
    };
    window.showToast._p30Clean = true;
  }

  // Keep user on Dashboard when offline instead of kicking to Log In
  setInterval(function () {
    const dash = document.getElementById('dashboardSection') || document.getElementById('appSection');
    const auth = document.getElementById('authSection') || document.getElementById('loginSection');
    if (navigator.onLine && dash && !dash.classList.contains('hidden')) {
      localStorage.setItem('pulsepay_was_logged_in', '1');
    } else if (!navigator.onLine && localStorage.getItem('pulsepay_was_logged_in') === '1') {
      if (auth) auth.classList.add('hidden');
      if (dash) dash.classList.remove('hidden');
    }
  }, 500);
})();
// =========================================================
// PHASE 30E: LIVE PROFILE BALANCE SYNC + CLEAN TX RECEIPT
// =========================================================
(function initPhase30CleanLiveSync() {
  window.showPulseInstantReceipt = function (info) {
    const old = document.getElementById('p30ReceiptModal');
    if (old) old.remove();

    const title = info.title || 'PulsePay Transaction';
    const amount = info.amount || 'Confirmed';
    const recipient = info.recipient || '';
    const nowStr = new Date().toLocaleString('en-NG', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    const shareText = 'PULSEPAY RECEIPT\nStatus: Successful\nDetails: ' + title + '\nAmount: ' + amount +
      (recipient ? '\nRecipient: ' + recipient : '') + '\nDate: ' + nowStr;

    const modal = document.createElement('div');
    modal.id = 'p30ReceiptModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(4,8,16,0.88);backdrop-filter:blur(6px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:18px;';
    modal.innerHTML =
      '<div style="width:100%;max-width:350px;background:#0f172a;border:1px solid rgba(16,185,129,0.4);border-radius:22px;padding:22px 18px;color:#f8fafc;text-align:center;">' +
        '<div style="width:52px;height:52px;margin:0 auto 10px;border-radius:50%;background:rgba(16,185,129,0.16);border:2px solid #10b981;display:flex;align-items:center;justify-content:center;font-size:24px;color:#34d399;">✓</div>' +
        '<p style="margin:0;font-size:11px;font-weight:800;color:#34d399;letter-spacing:1px;">TRANSACTION SUCCESSFUL</p>' +
        '<h2 style="margin:6px 0 14px;font-size:24px;font-weight:900;">' + amount + '</h2>' +
        '<div style="background:#090d16;border-radius:14px;padding:12px;text-align:left;font-size:12px;margin-bottom:16px;">' +
          '<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0;"><span style="color:#94a3b8;">Details</span><span style="font-weight:700;text-align:right;">' + title + '</span></div>' +
          (recipient ? '<div style="display:flex;justify-content:space-between;padding:5px 0;"><span style="color:#94a3b8;">Recipient</span><span style="font-weight:700;color:#22d3ee;">' + recipient + '</span></div>' : '') +
          '<div style="display:flex;justify-content:space-between;padding:5px 0;"><span style="color:#94a3b8;">Date</span><span>' + nowStr + '</span></div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;">' +
          '<button type="button" id="p30ShareBtn" style="flex:1;padding:11px;border-radius:12px;background:rgba(6,182,212,0.16);border:1px solid #06b6d4;color:#22d3ee;font-size:12px;font-weight:800;">📤 Share</button>' +
          '<button type="button" id="p30DoneBtn" style="flex:1.3;padding:11px;border-radius:12px;background:linear-gradient(135deg,#06b6d4,#10b981);border:none;color:#041017;font-size:13px;font-weight:900;">Done</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);
    document.getElementById('p30DoneBtn').onclick = function () { modal.remove(); };
    document.getElementById('p30ShareBtn').onclick = function () {
      if (navigator.share) navigator.share({ title: 'PulsePay Receipt', text: shareText }).catch(function () {});
      else if (navigator.clipboard) { navigator.clipboard.writeText(shareText); showToast('📋 Receipt copied!'); }
    };
  };

  async function syncProfileBalance() {
    try {
      if (!navigator.onLine || document.hidden) return;
      if (typeof currentUser === 'undefined' || !currentUser || typeof supabase === 'undefined') return;

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentUser.id)
        .maybeSingle();

      if (error || !data) return;
      const rawBal = data.balance ?? data.wallet_balance ?? data.wallet ?? null;
      if (rawBal === null) return;

      const formatted = '₦' + Number(rawBal).toLocaleString('en-NG', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });

      const balEl =
        document.getElementById('walletBalance') ||
        document.getElementById('userBalance') ||
        Array.from(document.querySelectorAll('h1,h2,h3,div,span')).find(function (el) {
          return el.children.length === 0 && /^₦[\d,]+(\.\d{2})?$/.test((el.textContent || '').trim());
        });

      if (balEl && balEl.textContent.trim() !== formatted) {
        balEl.textContent = formatted;
        if (typeof loadRecentActivity === 'function') loadRecentActivity();
        else if (typeof loadTransactions === 'function') loadTransactions();
      }
    } catch (_) {}
  }

  setInterval(syncProfileBalance, 5000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) syncProfileBalance();
  });

  let lastToastMsg = '';
  let lastToastAt = 0;

  const toastObserver = new MutationObserver(function (mutations) {
    if (document.body.innerText.indexOf('Transaction Receipt') !== -1) return;

    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      for (let j = 0; j < m.addedNodes.length; j++) {
        const node = m.addedNodes[j];
        if (!node || node.nodeType !== 1 || node.id === 'p30ReceiptModal') continue;
        const text = (node.textContent || '').trim();
        if (!text || text.length > 140) continue;
        if (text === lastToastMsg && Date.now() - lastToastAt < 4000) continue;

        const isRealTxToast =
          /(delivered|transfer.*sent|p2p.*sent|bill.*paid|airtime.*sent|data.*sent|purchased|funded)/i.test(text) &&
          !/(receipt|tap for receipt|admin credit|push|device|sync|copied|logged|welcome|offline|failed|error|insufficient)/i.test(text);

        if (isRealTxToast) {
          lastToastMsg = text;
          lastToastAt = Date.now();
          const amtMatch = text.match(/₦[\d,]+(\.\d{1,2})?/);
          const phoneMatch = text.match(/\b0(70|80|81|90|91)\d{8}\b/);
          window.showPulseInstantReceipt({
            title: text.replace(/^[✅🎉⚡💸💰🧾💳\s]+/, ''),
            amount: amtMatch ? amtMatch[0] : 'Confirmed',
            recipient: phoneMatch ? phoneMatch[0] : ''
          });
          setTimeout(syncProfileBalance, 1000);
        }
      }
    }
  });

  toastObserver.observe(document.body, { childList: true, subtree: true });
})();
// =========================================================
// PHASE 31: DATASTATION STUDENT TABS (HOT DEALS / DAILY / WEEKLY / MONTHLY)
// =========================================================
selectedCategory = 'Hot Deals';

window.selectNetwork = (net) => {
  selectedNetwork = net;
  selectedPlanIndex = 0;
  document.querySelectorAll('.net-btn').forEach((btn) => {
    btn.style.borderColor = btn.dataset.net === net ? '#10b981' : 'rgba(255,255,255,0.12)';
    btn.style.color = btn.dataset.net === net ? '#34d399' : '#cbd5e1';
  });
  window.selectCategory('Hot Deals');
};

const _origOpenData_P31 = window.openDataModal;
window.openDataModal = async () => {
  selectedCategory = 'Hot Deals';
  if (_origOpenData_P31) await _origOpenData_P31();

  const row = document.getElementById('catTabsRow');
  if (row) {
    const tabs = [
      { key: 'Hot Deals', label: '🔥 Hot Deals' },
      { key: 'Daily', label: 'Daily' },
      { key: 'Weekly', label: 'Weekly' },
      { key: 'Monthly', label: 'Monthly' },
    ];
    row.innerHTML = tabs
      .map(
        (t) =>
          `<button onclick="selectCategory('${t.key}')" class="cat-btn" data-cat="${t.key}" style="padding:8px 2px;border-radius:10px;font-size:10px;font-weight:700;border:1px solid ${
            t.key === 'Hot Deals' ? '#10b981' : 'rgba(255,255,255,0.12)'
          };background:rgba(255,255,255,0.05);color:${
            t.key === 'Hot Deals' ? '#34d399' : '#cbd5e1'
          };">${t.label}</button>`
      )
      .join('');
  }
  window.selectCategory('Hot Deals');
};
// =========================================================
// PHASE 32: CLEAN ADMIN PLAN MANAGER (FILTER TABS + REAL DELETE) & SAFE PWA INSTALL
// =========================================================
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

// 1. Replace scary ".apk" download with clean 1-Tap Native App Install (zero Chrome warning)
setTimeout(() => {
  const wrap = document.getElementById('downloadApkLoginBtn');
  if (!wrap) return;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  if (isIOS) return;

  wrap.innerHTML = `
    <button type="button" id="safePwaInstallBtn" style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px 14px;border-radius:12px;background:linear-gradient(135deg,rgba(6,182,212,0.18),rgba(16,185,129,0.18));border:1px solid #10b981;color:#34d399;font-size:13px;font-weight:800;cursor:pointer;">
      📲 Install PulsePay App (Instant • Safe)
    </button>
    <p style="font-size:10.5px;color:#94a3b8;margin-top:6px;">
      1-Tap Home Screen Install • No warning • <a href="/PulsePay.apk" download="PulsePay.apk" style="color:#22d3ee;text-decoration:underline;">Direct .apk</a>
    </p>
  `;

  document.getElementById('safePwaInstallBtn').onclick = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        deferredInstallPrompt = null;
        showToast('🎉 PulsePay installed to your Home Screen!');
      }
    } else {
      alert(
        '📲 How to Install PulsePay Safely:\n\n' +
        '1. Tap the 3 dots (⋮) at the top-right of Chrome\n' +
        '2. Tap "Add to Home screen" or "Install app"\n' +
        '3. Tap "Install" — zero security warning!'
      );
    }
  };
}, 750);

// 2. Clean, Organized Founder Admin Panel (DataStation labels + Network Filter + Real ID Delete)
let admPlanFilterNet = 'MTN';
let admAllPlansCache = [];

window.deletePlanById = async (id, label) => {
  if (!window.confirm(`Permanently delete "${label}"?`)) return;
  const { error } = await supabase.from('data_plans').delete().eq('id', id);
  if (error) return showToast('❌ Delete failed: ' + error.message);
  admAllPlansCache = admAllPlansCache.filter((p) => p.id !== id);
  renderFilteredAdminPlans();
  if (typeof fetchLivePlans === 'function') fetchLivePlans();
  showToast('🗑️ Deleted: ' + label);
};

window.setAdmPlanFilter = (net) => {
  admPlanFilterNet = net;
  document.querySelectorAll('.adm-net-tab').forEach((b) => {
    const active = b.dataset.net === net;
    b.style.background = active ? '#10b981' : 'rgba(255,255,255,0.06)';
    b.style.color = active ? '#041017' : '#cbd5e1';
    b.style.borderColor = active ? '#10b981' : 'rgba(255,255,255,0.12)';
  });
  renderFilteredAdminPlans();
};

function renderFilteredAdminPlans() {
  const listEl = document.getElementById('admPlansList');
  if (!listEl) return;

  const filtered =
    admPlanFilterNet === 'ALL'
      ? admAllPlansCache
      : admAllPlansCache.filter((p) => p.network === admPlanFilterNet);

  if (!filtered.length) {
    listEl.innerHTML = `<p style="font-size:12px;color:#94a3b8;text-align:center;padding:14px;">No active plans under ${admPlanFilterNet}.</p>`;
    return;
  }

  listEl.innerHTML = filtered
    .map(
      (p) => `
      <div style="background:#090d16;border:1px solid rgba(255,255,255,0.07);padding:10px;border-radius:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;">
          <div style="font-size:11.5px;color:#fff;">
            <b>${p.network} ${p.name}</b>
            <span style="color:#34d399;font-size:10px;"> • ${p.category}</span>
            <span style="color:#94a3b8;font-size:10px;"> (ID: ${p.vendor_code})</span>
          </div>
          <button type="button" onclick="deletePlanById('${p.id}', '${p.network} ${p.name}')" style="padding:4px 8px;border-radius:7px;background:rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.5);color:#f87171;font-size:10px;font-weight:800;">✕ Delete</button>
        </div>
        <div style="display:flex;align-items:center;gap:5px;">
          <input id="val_${p.id}" type="text" value="${p.validity || '30 Days'}" placeholder="Validity" style="flex:1;min-width:65px;margin:0;padding:6px 8px;font-size:11px;" />
          <input id="reg_${p.id}" type="number" value="${p.regular_price}" placeholder="Reg ₦" style="width:62px;margin:0;padding:6px;font-size:11px;" />
          <input id="pro_${p.id}" type="number" value="${p.pro_price}" placeholder="Pro ₦" style="width:62px;margin:0;padding:6px;font-size:11px;" />
          <button type="button" onclick="savePlanPrice('${p.id}')" style="padding:6px 10px;border-radius:8px;background:#10b981;border:none;color:#041017;font-size:11px;font-weight:800;">Save</button>
        </div>
      </div>`
    )
    .join('');
}

// Polish Admin labels (DataStation instead of CK) & inject Network Filter bar
setInterval(() => {
  const modal = document.getElementById('adminModal');
  if (!modal || modal.classList.contains('hidden')) return;

  // Replace old "Keep in CK" text with "Keep in DataStation"
  modal.querySelectorAll('span, p').forEach((el) => {
    if (el.children.length === 0 && el.textContent.includes('Keep in CK')) {
      el.textContent = 'User Wallets + Vaults (Keep in DataStation):';
    }
  });

  // Update Add Plan placeholders to match DataStation
  const npCat = document.getElementById('npCat');
  const npCode = document.getElementById('npCode');
  if (npCat && npCat.placeholder.includes('SME')) {
    npCat.placeholder = 'Tab (Hot Deals / Daily / Weekly / Monthly)';
  }
  if (npCode && npCode.placeholder.includes('CK')) {
    npCode.placeholder = 'DataStation Plan ID (e.g. 423)';
  }

  // Inject Network Filter Tabs above #admPlansList
  const listEl = document.getElementById('admPlansList');
  if (listEl && !document.getElementById('admPlanFilterBar')) {
    const bar = document.createElement('div');
    bar.id = 'admPlanFilterBar';
    bar.style.cssText = 'display:flex;gap:5px;margin:10px 0 8px;';
    bar.innerHTML = ['MTN', 'Airtel', 'Glo', '9mobile', 'ALL']
      .map(
        (n) =>
          `<button type="button" onclick="setAdmPlanFilter('${n}')" class="adm-net-tab" data-net="${n}" style="flex:1;padding:7px 2px;border-radius:9px;font-size:10.5px;font-weight:800;border:1px solid ${
            n === admPlanFilterNet ? '#10b981' : 'rgba(255,255,255,0.12)'
          };background:${
            n === admPlanFilterNet ? '#10b981' : 'rgba(255,255,255,0.06)'
          };color:${n === admPlanFilterNet ? '#041017' : '#cbd5e1'};">${n}</button>`
      )
      .join('');
    listEl.before(bar);
  }
}, 600);

const _origOpenAdmin_P32 = window.openAdminModal;
window.openAdminModal = async () => {
  if (_origOpenAdmin_P32) await _origOpenAdmin_P32();
  const { data: activePlans } = await supabase
    .from('data_plans')
    .select('*')
    .eq('active', true)
    .order('regular_price', { ascending: true });
  admAllPlansCache = activePlans || [];
  renderFilteredAdminPlans();
};
// Remove duplicate Phase 12 '✕' button next to Save in Admin Plan cards
setInterval(() => {
  document.querySelectorAll('#admPlansList button').forEach((b) => {
    if (b.textContent.trim() === '✕') b.remove();
  });
}, 400);
// =========================================================
// PHASE 33: SAFE LOGOUT CLEANUP & INSTALL SUBTEXT POLISH
// =========================================================
setInterval(() => {
  // 1. Remove duplicate Phase 12 '✕' button next to Save in Admin Plan cards
  document.querySelectorAll('#admPlansList button').forEach((b) => {
    if (b.textContent.trim() === '✕') b.remove();
  });

  // 2. Clean up install subtext safely (edit ONLY the text node, never innerHTML!)
  const wrap = document.getElementById('downloadApkLoginBtn');
  if (wrap) {
    const p = wrap.querySelector('p');
    if (p && p.firstChild && p.firstChild.nodeType === 3 && p.firstChild.nodeValue.includes('No warning')) {
      p.firstChild.nodeValue = p.firstChild.nodeValue.replace(' • No warning', '');
    }
  }

  // 3. Remove ONLY the specific #proAuthBanner card when on Login/Signup (never touch #authScreen!)
  const authScreen = document.getElementById('authScreen');
  if (authScreen && !authScreen.classList.contains('hidden')) {
    const proCard = document.getElementById('proAuthBanner');
    if (proCard) proCard.remove();
  }
}, 400);
// =========================================================
// PHASE 33: SAFE LOGOUT CLEANUP & INSTALL SUBTEXT POLISH
// =========================================================
setInterval(() => {
  // 1. Remove duplicate Phase 12 '✕' button next to Save in Admin Plan cards
  document.querySelectorAll('#admPlansList button').forEach((b) => {
    if (b.textContent.trim() === '✕') b.remove();
  });

  // 2. Clean up install subtext safely (edit ONLY the text node, never innerHTML!)
  const wrap = document.getElementById('downloadApkLoginBtn');
  if (wrap) {
    const p = wrap.querySelector('p');
    if (p && p.firstChild && p.firstChild.nodeType === 3 && p.firstChild.nodeValue.includes('No warning')) {
      p.firstChild.nodeValue = p.firstChild.nodeValue.replace(' • No warning', '');
    }
  }

  // 3. Remove ONLY the specific #proAuthBanner card when on Login/Signup (never touch #authScreen!)
  const authScreen = document.getElementById('authScreen');
  if (authScreen && !authScreen.classList.contains('hidden')) {
    const proCard = document.getElementById('proAuthBanner');
    if (proCard) proCard.remove();
  }
}, 400);
// =========================================================
// PHASE 34: RESTORE LOGIN/SIGNUP SUBMIT BUTTON ON LOGOUT
// =========================================================
setInterval(() => {
  const authScreen = document.getElementById('authScreen');
  if (!authScreen || authScreen.classList.contains('hidden')) return;

  authScreen.querySelectorAll('div').forEach((div) => {
    if (
      div.textContent.includes('Wholesale rates unlocked') &&
      !div.querySelector('input')
    ) {
      const btn = document.createElement('button');
      btn.id = 'authSubmitBtn';
      btn.type = 'submit';
      btn.className = 'primary-btn';
      btn.style.cssText =
        'width:100%;padding:14px;border-radius:14px;border:none;background:linear-gradient(135deg,#06b6d4,#10b981);color:#041017;font-weight:800;font-size:15px;margin-top:8px;cursor:pointer;';
      const isSignup =
        document.getElementById('tabSignup')?.classList.contains('active') ||
        !document.getElementById('signupFields')?.classList.contains('hidden');
      btn.textContent = isSignup ? 'Create Account' : 'Log In';
      btn.onclick = (e) => {
        if (typeof handleAuthSubmit === 'function') handleAuthSubmit(e);
      };
      div.replaceWith(btn);
    }
  });
}, 300);




